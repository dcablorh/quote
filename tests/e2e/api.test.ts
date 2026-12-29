/**
 * End-to-end API tests against a running SealQuote web server (local-sim).
 * Run: pnpm --filter @sealquote/web build && pnpm --filter @sealquote/web start
 *      BASE_URL=http://localhost:3100 pnpm --filter @sealquote/e2e test
 */
import { describe, expect, it, beforeAll } from "vitest";
import { computeCommitment, parseSalt, parseAmount, generateSaltHex } from "@sealquote/domain";

const BASE = process.env.SEALQUOTE_BASE_URL || "http://localhost:3100";

class Client {
  cookie = "";
  async login(memberId: string) {
    const res = await fetch(`${BASE}/api/session`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ memberId }),
    });
    expect(res.status).toBe(200);
    const setCookie = res.headers.get("set-cookie");
    this.cookie = setCookie ? setCookie.split(";")[0] : "";
    return this;
  }
  async get(path: string) {
    const res = await fetch(`${BASE}${path}`, { headers: { cookie: this.cookie } });
    return { status: res.status, body: await res.json() };
  }
  async post(path: string, body: unknown = {}, headers: Record<string, string> = {}) {
    const res = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: this.cookie, ...headers },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  }
}

const NETWORK = "local-sim";
const CONTRACT = "local-sim:sealquote-core";

async function advance(client: Client, seconds: number) {
  const res = await client.post("/api/sim/advance-clock", { seconds });
  expect(res.status).toBe(200);
}

function commitmentFor(rfq: any, maker: string, receive: string, salt: string) {
  const c = computeCommitment({
    networkId: NETWORK,
    contractId: CONTRACT,
    rfqId: rfq.id,
    maker,
    sellAssetId: rfq.sellAssetId,
    buyAssetId: rfq.buyAssetId,
    sellAmount: BigInt(rfq.sellAmount),
    receiveAmount: parseAmount(receive),
    salt: parseSalt(salt),
  });
  return "0x" + c.toString(16).padStart(64, "0");
}

describe("SealQuote API end-to-end (local-sim)", () => {
  const admin = new Client();
  const trader = new Client();
  const risk = new Client();
  const alex = new Client();
  const hana = new Client();
  const cole = new Client();

  beforeAll(async () => {
    await admin.login("mem_ada");
    await trader.login("mem_dana");
    await risk.login("mem_ravi");
    await alex.login("mem_alex");
    await hana.login("mem_hana");
    await cole.login("mem_cole");
    const reset = await admin.post("/api/sim/reset");
    expect(reset.status).toBe(200);
  });

  let rfq: any;
  const salts = { alex: generateSaltHex(), hana: generateSaltHex(), cole: generateSaltHex() };
  const quotes = { alex: "1001", hana: "1000.5", cole: "999" };

  it("rejects unauthenticated access", async () => {
    const res = await fetch(`${BASE}/api/rfqs`);
    expect(res.status).toBe(401);
  });

  it("rejects an RFQ mutation if the reviewed demo actor has changed", async () => {
    const before = await trader.get("/api/rfqs");
    const conflict = await trader.post("/api/rfqs", {}, { "x-sealquote-actor": "mem_ada" });
    expect(conflict.status).toBe(403);
    expect(conflict.body.error.message).toMatch(/active demo member changed/);
    const after = await trader.get("/api/rfqs");
    expect(after.body).toEqual(before.body);
  });

  it("creates an RFQ with idempotency and locks the taker reserve", async () => {
    const ticket = {
      sellAssetId: "native",
      buyAssetId: "USDC:LOCALSIM",
      sellAmount: "1000",
      minReceive: "990",
      eligibleMakerIds: ["acct_northwind", "acct_helios", "acct_cobalt"],
      commitWindowSeconds: 600,
      revealWindowSeconds: 600,
      graceWindowSeconds: 600,
      makerCollateral: "100",
      makerCollateralAssetId: "USDC:LOCALSIM",
      nonRevealPenaltyBps: 500,
      winnerDefaultPenaltyBps: 1000,
      feeBps: 10,
      oracleMaxAgeSeconds: 300,
      oracleMaxDeviationBps: 150,
    };
    const first = await trader.post("/api/rfqs", ticket, { "idempotency-key": `e2e-${Date.now()}` });
    expect(first.status).toBe(201);
    rfq = first.body;
    expect(rfq.status).toBe("open");
    expect(rfq.phase).toBe("COMMIT");
    // duplicate key returns the same RFQ
    const key = `idem-${Date.now()}`;
    const a = await trader.post("/api/rfqs", ticket, { "idempotency-key": key });
    const b = await trader.post("/api/rfqs", ticket, { "idempotency-key": key });
    expect(a.status).toBe(201);
    expect(b.body.id).toBe(a.body.id);

    const balances = await trader.get("/api/balances");
    const xlm = balances.body.assets.find((x: any) => x.assetId === "native");
    // 250000 - 1000 (rfq) - 1000 (idem rfq)
    expect(BigInt(xlm.available)).toBe(parseAmount("248000"));
    expect(BigInt(xlm.locked)).toBe(parseAmount("2000"));
  });

  it("enforces role boundaries on RFQ creation and commits", async () => {
    const bad = await alex.post("/api/rfqs", {
      sellAssetId: "native",
      buyAssetId: "USDC:LOCALSIM",
      sellAmount: "10",
      minReceive: "9",
      eligibleMakerIds: ["acct_northwind"],
      commitWindowSeconds: 60,
      revealWindowSeconds: 60,
      graceWindowSeconds: 60,
      makerCollateral: "1",
      makerCollateralAssetId: "USDC:LOCALSIM",
      nonRevealPenaltyBps: 100,
      winnerDefaultPenaltyBps: 100,
      feeBps: 10,
      oracleMaxAgeSeconds: 300,
      oracleMaxDeviationBps: 150,
    });
    expect(bad.status).toBe(403);

    const riskCommit = await risk.post(`/api/rfqs/${rfq.id}/commit`, { commitment: "0x1", receiptRef: "x" });
    expect(riskCommit.status).toBe(403);
  });

  it("rejects malformed tickets", async () => {
    const bad = await trader.post("/api/rfqs", { sellAssetId: "native", buyAssetId: "native", sellAmount: "1" });
    expect(bad.status).toBe(422);
  });

  it("rejects a reviewed commitment after switching to a different maker account", async () => {
    const commitment = commitmentFor(rfq, "acct_northwind", quotes.alex, salts.alex);
    const wrong = await hana.post(`/api/rfqs/${rfq.id}/commit`, { commitment, receiptRef: "stale-maker" }, {"x-sealquote-account":"acct_northwind"});
    expect(wrong.status).toBe(403);
    expect(wrong.body.error.message).toMatch(/active maker changed/);
    expect((await trader.get(`/api/rfqs/${rfq.id}`)).body.commits).toHaveLength(0);
  });

  it("commits sealed bids without leaking quotes and rejects duplicates", async () => {
    for (const [client, maker, salt] of [
      [alex, "acct_northwind", salts.alex],
      [hana, "acct_helios", salts.hana],
      [cole, "acct_cobalt", salts.cole],
    ] as const) {
      const commitment = commitmentFor(rfq, maker, quotes[maker === "acct_northwind" ? "alex" : maker === "acct_helios" ? "hana" : "cole"], salt);
      const res = await client.post(`/api/rfqs/${rfq.id}/commit`, { commitment, receiptRef: `ref-${maker}` });
      expect(res.status).toBe(200);
    }
    const dup = await alex.post(`/api/rfqs/${rfq.id}/commit`, { commitment: commitmentFor(rfq, "acct_northwind", "1050", salts.alex), receiptRef: "dup" });
    expect(dup.status).toBe(409);

    const detail = await trader.get(`/api/rfqs/${rfq.id}`);
    expect(detail.body.commits).toHaveLength(3);
    for (const c of detail.body.commits) {
      expect(c.receiveAmount).toBeNull();
      expect(c.status).toBe("committed");
    }
    expect(JSON.stringify(detail.body)).not.toContain(salts.alex);
  });

  it("enforces the commit window from the ledger clock", async () => {
    await advance(trader, 600);
    const late = await cole.post(`/api/rfqs/${rfq.id}/commit`, { commitment: commitmentFor(rfq, "acct_cobalt", "999", salts.cole), receiptRef: "late" });
    expect(late.status).toBe(409);
    const detail = await trader.get(`/api/rfqs/${rfq.id}`);
    expect(detail.body.phase).toBe("REVEAL");
  });

  it("verifies reveals and rejects an altered quote", async () => {
    const good = await alex.post(`/api/rfqs/${rfq.id}/reveal`, { receiveAmount: quotes.alex, salt: salts.alex });
    expect(good.status).toBe(200);
    const bad = await cole.post(`/api/rfqs/${rfq.id}/reveal`, { receiveAmount: "998", salt: salts.cole });
    expect(bad.status).toBe(422);
    const goodHana = await hana.post(`/api/rfqs/${rfq.id}/reveal`, { receiveAmount: quotes.hana, salt: salts.hana });
    expect(goodHana.status).toBe(200);

    const detail = await trader.get(`/api/rfqs/${rfq.id}`);
    const coleCommit = detail.body.commits.find((c: any) => c.makerId === "acct_cobalt");
    expect(coleCommit.status).toBe("invalid_reveal");
    expect(coleCommit.receiveAmount).toBeNull();
  });

  it("rejects late reveals after reveal close", async () => {
    await advance(trader, 600);
    const late = await hana.post(`/api/rfqs/${rfq.id}/reveal`, { receiveAmount: quotes.hana, salt: salts.hana });
    expect(late.status).toBe(409);
  });

  it("finalizes deterministically and settles both legs atomically", async () => {
    const fin = await trader.post(`/api/rfqs/${rfq.id}/finalize`);
    expect(fin.status).toBe(200);
    expect(fin.body.status).toBe("finalized");
    const winner = fin.body.commits.find((c: any) => c.id === fin.body.winnerCommitId);
    expect(winner.makerId).toBe("acct_northwind");
    expect(winner.receiveAmount).toBe(parseAmount("1001").toString());

    const before = await alex.get("/api/balances");
    const settle = await trader.post(`/api/rfqs/${rfq.id}/settle`);
    expect(settle.status).toBe(200);
    expect(settle.body.status).toBe("settled");
    expect(settle.body.settlement.txHash).toMatch(/^0x[0-9a-f]{64}$/);

    const repeat = await trader.post(`/api/rfqs/${rfq.id}/settle`);
    expect(repeat.status).toBe(409);

    const after = await alex.get("/api/balances");
    const xlmBefore = before.body.assets.find((a: any) => a.assetId === "native");
    const xlmAfter = after.body.assets.find((a: any) => a.assetId === "native");
    expect(BigInt(xlmAfter.available) - BigInt(xlmBefore.available)).toBe(parseAmount("1000"));
    const usdcAfter = after.body.assets.find((a: any) => a.assetId === "USDC:LOCALSIM");
    expect(BigInt(usdcAfter.locked)).toBe(0n);

    const taker = await trader.get("/api/balances");
    const usdc = taker.body.assets.find((a: any) => a.assetId === "USDC:LOCALSIM");
    expect(BigInt(usdc.available)).toBe(parseAmount("150000") + parseAmount("999.999") + parseAmount("5"));
  });

  it("records the settled trade in analytics", async () => {
    const res = await trader.get("/api/analytics");
    expect(res.status).toBe(200);
    const trade = res.body.trades.find((t: any) => t.rfqId === rfq.id);
    expect(trade).toBeTruthy();
    expect(trade.winnerMakerId).toBe("acct_northwind");
    expect(trade.txHash).toBe(settleHash(res.body.trades, rfq.id));
    expect(trade.improvementBps).toBe(0);
  });

  it("handles a no-reveal RFQ through expiry and refund", async () => {
    const ticket = {
      sellAssetId: "USDC:LOCALSIM",
      buyAssetId: "EURC:LOCALSIM",
      sellAmount: "500",
      minReceive: "495",
      eligibleMakerIds: ["acct_northwind", "acct_helios"],
      commitWindowSeconds: 60,
      revealWindowSeconds: 60,
      graceWindowSeconds: 30,
      makerCollateral: "50",
      makerCollateralAssetId: "USDC:LOCALSIM",
      nonRevealPenaltyBps: 500,
      winnerDefaultPenaltyBps: 1000,
      feeBps: 10,
      oracleMaxAgeSeconds: 300,
      oracleMaxDeviationBps: 150,
    };
    const created = await trader.post("/api/rfqs", ticket);
    expect(created.status).toBe(201);
    const id = created.body.id;
    const salt = generateSaltHex();
    const cm = await alex.post(`/api/rfqs/${id}/commit`, { commitment: commitmentFor(created.body, "acct_northwind", "500", salt), receiptRef: "r2" });
    expect(cm.status).toBe(200);
    await advance(trader, 130);
    const fin = await trader.post(`/api/rfqs/${id}/finalize`);
    expect(fin.status).toBe(200);
    expect(fin.body.status).toBe("expired");
    const refund = await trader.post(`/api/rfqs/${id}/refund`);
    expect(refund.status).toBe(200);
    expect(refund.body.status).toBe("closed");
    expect(refund.body.escrows.filter((e: any) => e.status === "locked")).toHaveLength(0);
  });

  it("rejects cross-tenant RFQ reads for unrelated makers not on the eligible list", async () => {
    const ticket = {
      sellAssetId: "native",
      buyAssetId: "USDC:LOCALSIM",
      sellAmount: "10",
      minReceive: "9",
      eligibleMakerIds: ["acct_northwind"],
      commitWindowSeconds: 60,
      revealWindowSeconds: 60,
      graceWindowSeconds: 30,
      makerCollateral: "10",
      makerCollateralAssetId: "USDC:LOCALSIM",
      nonRevealPenaltyBps: 100,
      winnerDefaultPenaltyBps: 100,
      feeBps: 5,
      oracleMaxAgeSeconds: 300,
      oracleMaxDeviationBps: 150,
    };
    const created = await trader.post("/api/rfqs", ticket);
    expect(created.status).toBe(201);
    const forbidden = await hana.get(`/api/rfqs/${created.body.id}`);
    expect(forbidden.status).toBe(403);
  });
});

function settleHash(trades: any[], rfqId: string): string {
  return trades.find((t) => t.rfqId === rfqId)?.txHash;
}
