import { describe, expect, it } from "vitest";
import { reconcile } from "../reconcile";

const baseState = {
  accounts: [{ id: "a", balances: { native: "100", "USDC:LOCALSIM": "500" } }],
  escrows: [{ id: "e1", rfqId: "r1", partyId: "a", assetId: "native", amount: "50", status: "locked" }],
  rfqs: [{ id: "r1", status: "open", graceEndsAt: 2000, commits: [] }],
  events: [
    { id: "evt_1", network: "local-sim", contractId: "c", txHash: "0x1", ledgerSequence: 1, eventIndex: 1, type: "rfq_opened", rfqId: "r1", timestamp: 1, payload: {} },
    { id: "evt_2", network: "local-sim", contractId: "c", txHash: "0x2", ledgerSequence: 2, eventIndex: 2, type: "collateral_locked", rfqId: "r1", timestamp: 2, payload: {} },
  ],
} as never;

describe("worker reconciliation", () => {
  it("reports ok for a consistent store", () => {
    const report = reconcile(baseState, 1000);
    expect(report.ok).toBe(true);
    expect(report.eventCursor).toBe(2);
    expect(report.lockedByAsset.native).toBe("50");
  });

  it("detects duplicate events and non-monotonic sequences", () => {
    const state = structuredClone(baseState) as any;
    state.events.push({ ...state.events[1] });
    state.events[0].ledgerSequence = 5;
    const report = reconcile(state, 1000);
    expect(report.ok).toBe(false);
    expect(report.duplicateEvents.length).toBe(1);
    expect(report.issues.some((i) => i.includes("strictly increasing"))).toBe(true);
  });

  it("flags settled RFQs with locked escrow and stale exceptions", () => {
    const state = structuredClone(baseState) as any;
    state.rfqs[0].status = "settled";
    const report = reconcile(state, 3000);
    expect(report.ok).toBe(false);
    expect(report.issues.some((i) => i.includes("still has locked escrow"))).toBe(true);
  });

  it("builds the exception queue after grace", () => {
    const state = structuredClone(baseState) as any;
    state.rfqs[0].graceEndsAt = 500;
    const report = reconcile(state, 1000);
    expect(report.exceptions[0]).toEqual({ rfqId: "r1", reason: "OPEN_PAST_GRACE_NEEDS_EXPIRE" });
  });
});
