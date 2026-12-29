import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { parseAmount } from "@sealquote/domain";
import { displayRisk, formatRiskAmount, maxSellUnits, riskAmountInput } from "../../lib/risk-format";
import { initialRfqDraft, validateRfqDraft } from "../../lib/rfq-draft";
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "sealquote-risk-test-"));
const previous = process.env.SEALQUOTE_DATA_DIR;
let store: typeof import("../store");
let service: typeof import("../service");
beforeAll(async () => {
  process.env.SEALQUOTE_DATA_DIR = folder;
  vi.resetModules();
  store = await import("../store");
  service = await import("../service");
});
afterAll(() => {
  if (previous === undefined) delete process.env.SEALQUOTE_DATA_DIR;
  else process.env.SEALQUOTE_DATA_DIR = previous;
  fs.rmSync(folder, { recursive: true, force: true });
});
describe("Risk view and creation guard share taker exposure units", () => {
  it("formats limit in base units and attributes collateral to its actual owner", () => {
    const state = structuredClone(store.loadState());
    const actor = service.getActor(state, "mem_ravi")!;
    const trader = service.getActor(state, "mem_dana")!;
    const rfq = service.createRfq(state, trader, {
      sellAssetId: "native", buyAssetId: "USDC:LOCALSIM", sellAmount: "150000", minReceive: "149000",
      eligibleMakerIds: ["acct_northwind"], commitWindowSeconds: 60, revealWindowSeconds: 60, graceWindowSeconds: 120,
      makerCollateral: "100", makerCollateralAssetId: "USDC:LOCALSIM",
      nonRevealPenaltyBps: 500, winnerDefaultPenaltyBps: 1000, feeBps: 10,
      oracleMaxAgeSeconds: 300, oracleMaxDeviationBps: 150,
    });
    state.ledger.escrows.push(
      { id: "qa-maker", rfqId: rfq.id, partyId: "acct_northwind", assetId: "USDC:LOCALSIM", amount: parseAmount("100").toString(), purpose: "maker_collateral", status: "locked", releasedTo: null },
      { id: "qa-released", rfqId: rfq.id, partyId: actor.accountId, assetId: "native", amount: parseAmount("30000").toString(), purpose: "taker_sell", status: "released", releasedTo: actor.accountId },
    );
    const headroom = service.getTakerSellExposure(state, actor.orgId, "native");
    expect(headroom.remainingUnits).toBe(parseAmount("50000"));
    const exposure = service.getRisk(state, actor).exposure;
    const taker = exposure.find((row) => row.orgId === actor.orgId && row.assetId === "native");
    expect(taker).toMatchObject({ locked: parseAmount("150000").toString(), limit: "200000", limitBaseUnits: parseAmount("200000").toString(), utilisationBps: 7500 });
    const maker = exposure.find((row) => row.orgId === "org_northwind" && row.assetId === "USDC:LOCALSIM");
    expect(maker).toMatchObject({ locked: "0", makerCollateralLocked: parseAmount("100").toString(), utilisationBps: 0 });
    expect(exposure.find((row) => row.orgId === actor.orgId && row.assetId === "USDC:LOCALSIM")?.makerCollateralLocked).toBe("0");
  });
});


describe("consistent risk limit display and enforcement", () => {
  const ticket = (sellAmount: string, sellAssetId = "native") => ({
    sellAssetId, buyAssetId: sellAssetId === "native" ? "USDC:LOCALSIM" : "native",
    sellAmount, minReceive: "0.0000001",
    eligibleMakerIds: ["acct_northwind"], commitWindowSeconds: 300, revealWindowSeconds: 300, graceWindowSeconds: 300,
    makerCollateral: "100", makerCollateralAssetId: "USDC:LOCALSIM",
    nonRevealPenaltyBps: 500, winnerDefaultPenaltyBps: 1000, feeBps: 10,
    oracleMaxAgeSeconds: 300, oracleMaxDeviationBps: 150,
  });

  it("shows every saved starting limit as normal token amounts for every demo person", () => {
    const state = store.seed();
    for (const member of state.members) {
      const actor = service.getActor(state, member.id)!;
      const risk = service.getRisk(state, actor);
      for (const saved of state.riskLimits) {
        const row = risk.exposure.find((e) => e.orgId === saved.orgId && e.assetId === saved.assetId)!;
        const expected = saved.maxExposure === "200000" ? "200,000" : "250,000";
        expect(displayRisk(row)).toMatchObject({ limit: expected, remaining: expected, locked: "0" });
        expect(riskAmountInput(row.limitBaseUnits)).toBe(saved.maxExposure);
      }
    }
  });

  it("allows exactly the displayed remaining amount and refuses one smallest unit more", () => {
    const state = store.seed();
    const trader = service.getActor(state, "mem_dana")!;
    const riskActor = service.getActor(state, "mem_ravi")!;
    service.setRiskLimit(state, riskActor, { assetId: "native", maxExposure: "1234.5678901" });
    service.createRfq(state, trader, ticket("1000.5"));
    let row = service.getRisk(state, trader).exposure.find((e) => e.orgId === trader.orgId && e.assetId === "native")!;
    expect(displayRisk(row, "native")).toMatchObject({
      limit: "1,234.5678901 XLM", locked: "1,000.5 XLM", remaining: "234.0678901 XLM",
    });

    expect(() => service.createRfq(state, trader, ticket("234.0678902"))).toThrow(/exposure limit/);
    const makers = [{ accountId: "acct_northwind", name: "Northwind", orgName: "Northwind" }];
    const draft = initialRfqDraft(makers);
    const asset = {
      id: "native", label: "native",
      balance: state.ledger.accounts.find((a) => a.id === trader.accountId)!.balances.native,
      riskRemaining: row.remainingUnits,
      risk: row,
    };
    const assets = [asset, { id: "USDC:LOCALSIM", label: "USDC:LOCALSIM", balance: "0" }];
    expect(validateRfqDraft({ ...draft, sellAmount: "234.0678902" }, assets, makers).errors.sellAmount)
      .toContain("234.0678901 XLM");
    expect(validateRfqDraft({ ...draft, sellAmount: "234.0678901" }, assets, makers).errors).toEqual({});

    const exact = service.createRfq(state, trader, ticket("234.0678901"));
    row = service.getRisk(state, trader).exposure.find((e) => e.orgId === trader.orgId && e.assetId === "native")!;
    expect(displayRisk(row)).toMatchObject({ locked: "1,234.5678901", remaining: "0" });

    service.setRiskLimit(state, riskActor, { assetId: "native", maxExposure: "0.02" });
    row = service.getRisk(state, trader).exposure.find((e) => e.orgId === trader.orgId && e.assetId === "native")!;
    expect(displayRisk(row)).toMatchObject({ limit: "0.02", remaining: "0" });

    service.cancelRfq(state, trader, exact.id, "test");
    expect(formatRiskAmount(null, "native", "No configured limit")).toBe("No configured limit");
    expect(maxSellUnits("100", "40")).toBe(40n);
    expect(maxSellUnits("20", "40")).toBe(20n);
    expect(maxSellUnits("20", null)).toBe(20n);
  });
});
