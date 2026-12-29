import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { parseAmount } from "@sealquote/domain";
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
