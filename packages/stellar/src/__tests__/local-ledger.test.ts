import { beforeEach, describe, expect, it } from "vitest";
import { computeCommitment, generateSaltHex, parseAmount, parseSalt, type RfqTicket } from "@sealquote/domain";
import { LocalLedger, emptyLocalState, type LocalState } from "../local-ledger";

const XLM = "native";
const USDC = "USDC:test";
const NETWORK = "local-sim";
const CONTRACT = "local-sim:sealquote-core";

let now = 1000;
const clock = () => now;

function ticket(over: Partial<RfqTicket> = {}): RfqTicket {
  return {
    sellAssetId: XLM,
    buyAssetId: USDC,
    sellAmount: "100",
    minReceive: "95",
    eligibleMakerIds: ["m1", "m2", "m3"],
    commitWindowSeconds: 60,
    revealWindowSeconds: 60,
    graceWindowSeconds: 60,
    makerCollateral: "10",
    makerCollateralAssetId: USDC,
    nonRevealPenaltyBps: 500,
    winnerDefaultPenaltyBps: 1000,
    feeBps: 10,
    oracleMaxAgeSeconds: 300,
    oracleMaxDeviationBps: 150,
    ...over,
  };
}

function setup(): LocalLedger {
  now = 1000;
  const state: LocalState = emptyLocalState();
  const ledger = new LocalLedger(state, clock);
  ledger.ensureAccount({ id: "taker", orgId: "org_taker", name: "Treasury", role: "trader", address: "GTAKER" });
  ledger.ensureAccount({ id: "protocol:fees", orgId: "protocol", name: "Protocol fees", role: "admin", address: "GFEES" });
  for (const m of ["m1", "m2", "m3", "m4"]) {
    ledger.ensureAccount({ id: m, orgId: `org_${m}`, name: `Maker ${m}`, role: "maker", address: `G${m.toUpperCase()}` });
    ledger.fund(m, USDC, "500");
  }
  ledger.fund("taker", XLM, "1000");
  return ledger;
}

function reserve(ledger: LocalLedger, over: Partial<RfqTicket> = {}) {
  const t = ticket(over);
  return ledger.openRfq({
    rfqId: "rfq_1",
    orgId: "org_taker",
    takerId: "taker",
    ticket: t,
    sellAmount: parseAmount(t.sellAmount),
    minReceive: parseAmount(t.minReceive),
    makerCollateral: parseAmount(t.makerCollateral),
  });
}

function makeCommit(ledger: LocalLedger, makerId: string, receive: string, salt: string) {
  const rfq = ledger.getRfq("rfq_1");
  return computeCommitment({
    networkId: NETWORK,
    contractId: CONTRACT,
    rfqId: rfq.id,
    maker: makerId,
    sellAssetId: rfq.sellAssetId,
    buyAssetId: rfq.buyAssetId,
    sellAmount: BigInt(rfq.sellAmount),
    receiveAmount: parseAmount(receive),
    salt: parseSalt(salt),
  });
}

function commit(ledger: LocalLedger, makerId: string, receive: string, salt: string) {
  const value = makeCommit(ledger, makerId, receive, salt);
  return ledger.commit({ rfqId: "rfq_1", makerId, commitment: "0x" + value.toString(16).padStart(64, "0"), receiptRef: `ref_${makerId}` });
}

function reveal(ledger: LocalLedger, makerId: string, receive: string, salt: string) {
  return ledger.reveal({ rfqId: "rfq_1", makerId, receiveAmount: parseAmount(receive), salt });
}

function totalOfAll(ledger: LocalLedger, assetId: string): bigint {
  let total = 0n;
  for (const a of ledger.state.accounts) total += BigInt(a.balances[assetId] ?? "0");
  for (const e of ledger.state.escrows) {
    if (e.assetId === assetId && e.status === "locked") total += BigInt(e.amount);
  }
  return total;
}

describe("local ledger: sealed-bid RFQ lifecycle", () => {
  let ledger: LocalLedger;
  const salts = { m1: "0x11111111111111111111111111111111", m2: "0x22222222222222222222222222222222", m3: "0x33333333333333333333333333333333" };

  beforeEach(() => {
    ledger = setup();
    reserve(ledger);
  });

  it("locks taker sell asset on open", () => {
    expect(ledger.balanceOf("taker", XLM)).toBe(parseAmount("900"));
    const escrow = ledger.state.escrows.find((e) => e.id === "esc_rfq_1_taker")!;
    expect(escrow.status).toBe("locked");
    expect(escrow.amount).toBe(parseAmount("100").toString());
  });

  it("completes three-maker auction, picks best net receive and settles atomically", () => {
    const xlmBefore = totalOfAll(ledger, XLM);
    const usdcBefore = totalOfAll(ledger, USDC);

    commit(ledger, "m1", "98", salts.m1);
    now = 1010;
    commit(ledger, "m2", "100", salts.m2);
    now = 1020;
    commit(ledger, "m3", "99", salts.m3);
    // taker: 900 XLM; makers: 490 USDC each (10 collateral locked)
    expect(ledger.balanceOf("m1", USDC)).toBe(parseAmount("490"));

    now = 1060; // reveal window opens exactly at commit end
    reveal(ledger, "m3", "99", salts.m3);
    reveal(ledger, "m1", "98", salts.m1);
    reveal(ledger, "m2", "100", salts.m2);

    now = 1120; // reveal closed, grace opens
    const finalized = ledger.finalize("rfq_1");
    expect(finalized.status).toBe("finalized");
    expect(finalized.commits.find((c) => c.id === finalized.winnerCommitId)?.makerId).toBe("m2");

    // losers' collateral returned
    expect(ledger.balanceOf("m1", USDC)).toBe(parseAmount("500"));
    expect(ledger.balanceOf("m3", USDC)).toBe(parseAmount("500"));

    const res = ledger.settle("rfq_1");
    expect(res.txHash).toMatch(/^0x[0-9a-f]{64}$/);
    const rfq = ledger.getRfq("rfq_1");
    expect(rfq.status).toBe("settled");
    expect(rfq.settlement?.netReceive).toBe(parseAmount("99.9").toString());
    expect(rfq.settlement?.fee).toBe(parseAmount("0.1").toString());

    // winner paid 100 USDC, got 100 XLM + collateral back
    expect(ledger.balanceOf("m2", USDC)).toBe(parseAmount("400"));
    expect(ledger.balanceOf("m2", XLM)).toBe(parseAmount("100"));
    // taker paid 100 XLM, got 99.9 USDC
    expect(ledger.balanceOf("taker", XLM)).toBe(parseAmount("900"));
    expect(ledger.balanceOf("taker", USDC)).toBe(parseAmount("99.9"));
    // fee account
    expect(ledger.balanceOf("protocol:fees", USDC)).toBe(parseAmount("0.1"));

    // no locked escrows remain
    expect(ledger.state.escrows.filter((e) => e.status === "locked")).toHaveLength(0);
    // conservation
    expect(totalOfAll(ledger, XLM)).toBe(xlmBefore);
    expect(totalOfAll(ledger, USDC)).toBe(usdcBefore);
  });

  it("rejects duplicate commit, ineligible maker and late commit", () => {
    commit(ledger, "m1", "98", salts.m1);
    expect(() => commit(ledger, "m1", "99", salts.m1)).toThrow(/already committed/);
    expect(() => commit(ledger, "m4", "99", salts.m1)).toThrow(/not on the eligible/);
    now = 1060;
    expect(() => commit(ledger, "m2", "99", salts.m2)).toThrow(/not permitted/);
  });

  it("rejects insufficient collateral without side effects", () => {
    ledger.state.accounts.find((a) => a.id === "m1")!.balances[USDC] = "0";
    expect(() => commit(ledger, "m1", "98", salts.m1)).toThrow(/insufficient/);
    expect(ledger.getRfq("rfq_1").commits).toHaveLength(0);
  });

  it("rejects wrong-network commitment, altered quote and invalid salt", () => {
    const wrongNet = computeCommitment({
      networkId: "testnet",
      contractId: CONTRACT,
      rfqId: "rfq_1",
      maker: "m1",
      sellAssetId: XLM,
      buyAssetId: USDC,
      sellAmount: parseAmount("100"),
      receiveAmount: parseAmount("99"),
      salt: parseSalt(salts.m1),
    });
    ledger.commit({ rfqId: "rfq_1", makerId: "m1", commitment: "0x" + wrongNet.toString(16).padStart(64, "0"), receiptRef: "r" });
    commit(ledger, "m2", "98", salts.m2);
    commit(ledger, "m3", "97", salts.m3);

    // reveal before window rejected
    now = 1059;
    expect(() => reveal(ledger, "m3", "97", salts.m3)).toThrow(/not permitted/);
    now = 1060;
    expect(reveal(ledger, "m1", "99", salts.m1).status).toBe("invalid_reveal");
    expect(reveal(ledger, "m2", "98.5", salts.m2).status).toBe("invalid_reveal");
    expect(reveal(ledger, "m3", "97", salts.m3).status).toBe("revealed");
    // second reveal attempt is rejected
    expect(() => reveal(ledger, "m1", "99", salts.m1)).toThrow(/already attempted/);

    now = 1120;
    const rfq = ledger.finalize("rfq_1");
    expect(rfq.commits.find((c) => c.makerId === "m3")?.id).toBe(rfq.winnerCommitId);
    // invalid reveals are penalized, m1/m2 lose 5% of 10 USDC = 0.5 USDC to taker
    expect(ledger.balanceOf("taker", USDC)).toBe(parseAmount("1"));
    expect(ledger.balanceOf("m1", USDC)).toBe(parseAmount("499.5"));
  });

  it("rejects early reveal", () => {
    commit(ledger, "m1", "98", salts.m1);
    now = 1059;
    expect(() => reveal(ledger, "m1", "98", salts.m1)).toThrow(/not permitted/);
  });

  it("does not allow a reveal to change the maker or RFQ binding", () => {
    commit(ledger, "m1", "98", salts.m1);
    now = 1060;
    expect(() => reveal(ledger, "m2", "98", salts.m1)).toThrow(/no commitment for this maker/);
  });

  it("tie breaks deterministically regardless of reveal order", () => {
    commit(ledger, "m1", "99", salts.m1);
    commit(ledger, "m2", "99", salts.m2);
    commit(ledger, "m3", "99", salts.m3);
    now = 1060;
    reveal(ledger, "m3", "99", salts.m3);
    reveal(ledger, "m2", "99", salts.m2);
    reveal(ledger, "m1", "99", salts.m1);
    now = 1120;
    const rfq = ledger.finalize("rfq_1");
    // earliest commit sequence (m1) wins
    expect(rfq.commits.find((c) => c.id === rfq.winnerCommitId)?.makerId).toBe("m1");
  });

  it("enforces minimum receive", () => {
    commit(ledger, "m1", "94", salts.m1);
    commit(ledger, "m2", "95", salts.m2);
    now = 1060;
    reveal(ledger, "m1", "94", salts.m1);
    reveal(ledger, "m2", "95", salts.m2);
    now = 1120;
    const rfq = ledger.finalize("rfq_1");
    expect(rfq.commits.find((c) => c.id === rfq.winnerCommitId)?.makerId).toBe("m2");
  });

  it("fails settlement atomically when winner lacks buy asset, then recovers", () => {
    commit(ledger, "m1", "98", salts.m1);
    now = 1060;
    reveal(ledger, "m1", "98", salts.m1);
    now = 1120;
    ledger.finalize("rfq_1");
    ledger.state.accounts.find((a) => a.id === "m1")!.balances[USDC] = parseAmount("50").toString();

    ledger.setOraclePrice("0.98", { observedAt: null });
    const xlmBefore = ledger.balanceOf("taker", XLM);
    const usdcBefore = ledger.balanceOf("m1", USDC);
    expect(() => ledger.settle("rfq_1")).toThrow(/lacks buy asset/);
    // nothing moved
    expect(ledger.balanceOf("taker", XLM)).toBe(xlmBefore);
    expect(ledger.balanceOf("m1", USDC)).toBe(usdcBefore);
    expect(ledger.getRfq("rfq_1").status).toBe("finalized");

    // top up and retry within grace
    ledger.fund("m1", USDC, "50");
    ledger.settle("rfq_1");
    expect(ledger.getRfq("rfq_1").status).toBe("settled");
    expect(() => ledger.settle("rfq_1")).toThrow(/not permitted/);
  });

  it("pauses settlement on stale oracle and allows recovery before grace ends", () => {
    commit(ledger, "m1", "98", salts.m1);
    now = 1060;
    reveal(ledger, "m1", "98", salts.m1);
    now = 1120;
    ledger.finalize("rfq_1");

    ledger.setOraclePrice("0.98", { observedAt: 500 });
    expect(() => ledger.settle("rfq_1")).toThrow(/stale/);
    expect(ledger.getRfq("rfq_1").status).toBe("finalized");

    ledger.setOraclePrice("0.98", { observedAt: null });
    ledger.settle("rfq_1");
    expect(ledger.getRfq("rfq_1").status).toBe("settled");
    expect(ledger.state.events.some((e) => e.type === "oracle_paused")).toBe(true);
  });

  it("pauses settlement on oracle deviation", () => {
    commit(ledger, "m1", "120", salts.m1);
    now = 1060;
    reveal(ledger, "m1", "120", salts.m1);
    now = 1120;
    ledger.finalize("rfq_1");
    expect(() => ledger.settle("rfq_1")).toThrow(/deviates/);
  });

  it("refunds and penalizes when nobody reveals", () => {
    commit(ledger, "m1", "98", salts.m1);
    commit(ledger, "m2", "99", salts.m2);
    now = 1120;
    const rfq = ledger.finalize("rfq_1");
    expect(rfq.status).toBe("expired");
    // taker got sell asset back + penalties (2 x 0.5 USDC)
    expect(ledger.balanceOf("taker", XLM)).toBe(parseAmount("1000"));
    expect(ledger.balanceOf("taker", USDC)).toBe(parseAmount("1"));
    expect(ledger.balanceOf("m1", USDC)).toBe(parseAmount("499.5"));
    ledger.refund("rfq_1");
    expect(ledger.getRfq("rfq_1").status).toBe("closed");
    expect(ledger.state.escrows.filter((e) => e.status === "locked")).toHaveLength(0);
  });

  it("expires an open RFQ after grace with no reveals and refunds everything", () => {
    const xlmBefore = totalOfAll(ledger, XLM);
    const usdcBefore = totalOfAll(ledger, USDC);
    commit(ledger, "m1", "98", salts.m1);
    now = 1180; // past grace end (1000+180)
    const rfq = ledger.expire("rfq_1");
    expect(rfq.status).toBe("expired");
    ledger.refund("rfq_1");
    expect(ledger.balanceOf("taker", XLM)).toBe(parseAmount("1000"));
    expect(ledger.state.escrows.filter((e) => e.status === "locked")).toHaveLength(0);
    expect(totalOfAll(ledger, XLM)).toBe(xlmBefore);
    expect(totalOfAll(ledger, USDC)).toBe(usdcBefore);
  });

  it("slashes winner default after grace and refunds taker", () => {
    commit(ledger, "m1", "98", salts.m1);
    now = 1060;
    reveal(ledger, "m1", "98", salts.m1);
    now = 1120;
    ledger.finalize("rfq_1");
    now = 1180; // grace ended
    expect(() => ledger.settle("rfq_1")).toThrow(/not permitted/);
    const rfq = ledger.markDefault("rfq_1");
    expect(rfq.status).toBe("refundable");
    // taker gets sell asset back + 10% of 10 USDC = 1 USDC default penalty
    expect(ledger.balanceOf("taker", XLM)).toBe(parseAmount("1000"));
    expect(ledger.balanceOf("taker", USDC)).toBe(parseAmount("1"));
    expect(ledger.balanceOf("m1", USDC)).toBe(parseAmount("499"));
    ledger.refund("rfq_1");
    expect(ledger.getRfq("rfq_1").status).toBe("closed");
    expect(ledger.state.escrows.filter((e) => e.status === "locked")).toHaveLength(0);
  });

  it("refunds cancels only before any commitment", () => {
    commit(ledger, "m1", "98", salts.m1);
    expect(() => ledger.cancel("rfq_1", "test")).toThrow(/after commitments/);

    ledger.state = emptyLocalState();
    const fresh = new LocalLedger(ledger.state, clock);
    fresh.ensureAccount({ id: "taker", orgId: "org_taker", name: "Treasury", role: "trader", address: "GTAKER" });
    fresh.ensureAccount({ id: "m1", orgId: "org_m1", name: "m1", role: "maker", address: "GM1" });
    fresh.fund("taker", XLM, "1000");
    fresh.state.rfqs = [];
    fresh.state.escrows = [];
    const t = ticket({ eligibleMakerIds: ["m1"] });
    fresh.openRfq({ rfqId: "rfq_1", orgId: "org_taker", takerId: "taker", ticket: t, sellAmount: parseAmount("100"), minReceive: parseAmount("95"), makerCollateral: parseAmount("10") });
    fresh.cancel("rfq_1", "ticket error");
    expect(fresh.balanceOf("taker", XLM)).toBe(parseAmount("1000"));
    fresh.refund("rfq_1");
    expect(fresh.getRfq("rfq_1").status).toBe("closed");
  });

  it("emits unique monotonic ledger events with tx hashes", () => {
    commit(ledger, "m1", "98", salts.m1);
    const events = ledger.listEvents();
    expect(events.length).toBeGreaterThanOrEqual(3);
    const seqs = events.map((e) => e.ledgerSequence);
    expect(new Set(seqs).size).toBe(seqs.length);
    for (const e of events) {
      expect(e.txHash).toMatch(/^0x[0-9a-f]{64}$/);
      expect(e.network).toBe(NETWORK);
      expect(e.contractId).toBe(CONTRACT);
    }
  });

  it("generated random salts work end to end", () => {
    const s = generateSaltHex();
    commit(ledger, "m1", "97.5", s);
    now = 1060;
    expect(reveal(ledger, "m1", "97.5", s).status).toBe("revealed");
  });
});
