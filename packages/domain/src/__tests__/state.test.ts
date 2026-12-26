import { describe, expect, it } from "vitest";
import { canPerform, derivePhase, phaseFromState, type RfqStateShape } from "../state";

const rfq: RfqStateShape = {
  status: "open",
  winnerCommitId: null,
  openedAt: 1000,
  commitEndsAt: 2000,
  revealEndsAt: 3000,
  graceEndsAt: 4000,
};

describe("state machine", () => {
  it("derives phases from ledger time with exact boundaries", () => {
    expect(derivePhase(rfq, 1999)).toBe("COMMIT");
    expect(derivePhase(rfq, 2000)).toBe("REVEAL");
    expect(derivePhase(rfq, 2999)).toBe("REVEAL");
    expect(derivePhase(rfq, 3000)).toBe("GRACE");
    expect(derivePhase(rfq, 3999)).toBe("GRACE");
    expect(derivePhase(rfq, 4000)).toBe("EXPIRED");
  });

  it("permits commit only inside commit window", () => {
    expect(canPerform(rfq, "commit", 1999)).toBe(true);
    expect(canPerform(rfq, "commit", 2000)).toBe(false);
    expect(canPerform(rfq, "reveal", 2000)).toBe(true);
    expect(canPerform(rfq, "reveal", 1999)).toBe(false);
    expect(canPerform(rfq, "reveal", 3000)).toBe(false);
  });

  it("permits finalize only after reveal close, expire after grace", () => {
    expect(canPerform(rfq, "finalize", 2999)).toBe(false);
    expect(canPerform(rfq, "finalize", 3000)).toBe(true);
    expect(canPerform(rfq, "expire", 3999)).toBe(false);
    expect(canPerform(rfq, "expire", 4000)).toBe(true);
  });

  it("settle only for finalized within grace, default after grace", () => {
    const finalized = { ...rfq, status: "finalized" as const, winnerCommitId: "c1" };
    expect(phaseFromState(finalized, 3500)).toBe("GRACE");
    expect(canPerform(finalized, "settle", 3999)).toBe(true);
    expect(canPerform(finalized, "settle", 4000)).toBe(false);
    expect(canPerform(finalized, "mark_default", 4000)).toBe(true);
    expect(canPerform(finalized, "settle", 4000)).toBe(false);
  });

  it("settled and closed states reject all mutating actions", () => {
    for (const status of ["settled", "closed"] as const) {
      const s = { ...rfq, status };
      for (const action of ["commit", "reveal", "finalize", "settle", "mark_default", "expire", "refund", "cancel"] as const) {
        expect(canPerform(s, action, 1500)).toBe(false);
      }
    }
    const refundable = { ...rfq, status: "refundable" as const };
    expect(canPerform(refundable, "refund", 1500)).toBe(true);
    for (const action of ["commit", "reveal", "finalize", "settle", "expire", "cancel"] as const) {
      expect(canPerform(refundable, action, 1500)).toBe(false);
    }
  });

  it("allows refunds from expired, defaulted, and refundable states", () => {
    expect(canPerform({ ...rfq, status: "refundable" }, "refund", 5000)).toBe(true);
    expect(canPerform({ ...rfq, status: "expired" }, "refund", 5000)).toBe(true);
    expect(canPerform({ ...rfq, status: "defaulted" }, "refund", 5000)).toBe(true);
    expect(canPerform({ ...rfq, status: "open" }, "refund", 5000)).toBe(false);
  });
});
