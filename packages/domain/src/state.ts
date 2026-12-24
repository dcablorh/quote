/**
 * State machine for a SealQuote RFQ.
 *
 *   draft -> open (commit window) -> reveal -> finalized -> settled -> closed
 *                                              \-> defaulted -> refundable -> closed
 *   open (no commits) / reveal (no valid reveals) -> expired -> refundable -> closed
 *
 * Phase derivation is authoritative from ledger close time:
 *   now < commitEndsAt            => COMMIT
 *   now < revealEndsAt            => REVEAL
 *   now < graceEndsAt             => GRACE (settlement window)
 *   otherwise                     => EXPIRED (refund path)
 */

export type RfqStatus =
  | "draft"
  | "open"
  | "finalized" // winner selected, waiting for settlement or default
  | "settled"
  | "defaulted"
  | "expired"
  | "refundable"
  | "closed";

export type Phase = "COMMIT" | "REVEAL" | "GRACE" | "EXPIRED" | "CLOSED";

export interface RfqTiming {
  openedAt: number;
  commitEndsAt: number;
  revealEndsAt: number;
  graceEndsAt: number;
}

export interface RfqStateShape extends RfqTiming {
  status: RfqStatus;
  winnerCommitId: string | null;
}

export function derivePhase(rfq: RfqTiming, now: number): Phase {
  if (now < rfq.commitEndsAt) return "COMMIT";
  if (now < rfq.revealEndsAt) return "REVEAL";
  if (now < rfq.graceEndsAt) return "GRACE";
  return "EXPIRED";
}

export function phaseFromState(rfq: RfqStateShape, now: number): Phase | "CLOSED" {
  if (rfq.status === "closed" || rfq.status === "settled" || rfq.status === "refundable") return "CLOSED";
  if (rfq.status === "finalized") {
    return now < rfq.graceEndsAt ? "GRACE" : "EXPIRED";
  }
  return derivePhase(rfq, now);
}

export type Action =
  | "cancel"
  | "commit"
  | "reveal"
  | "finalize"
  | "settle"
  | "mark_default"
  | "expire"
  | "refund";

export function canPerform(rfq: RfqStateShape, action: Action, now: number): boolean {
  const phase = derivePhase(rfq, now);
  switch (action) {
    case "cancel":
      return rfq.status === "open" && phase === "COMMIT";
    case "commit":
      return rfq.status === "open" && phase === "COMMIT";
    case "reveal":
      return rfq.status === "open" && phase === "REVEAL";
    case "finalize":
      return rfq.status === "open" && phase === "GRACE";
    case "settle":
      return rfq.status === "finalized" && now < rfq.graceEndsAt;
    case "mark_default":
      return rfq.status === "finalized" && now >= rfq.graceEndsAt;
    case "expire":
      return rfq.status === "open" && phase === "EXPIRED";
    case "refund":
      return rfq.status === "expired" || rfq.status === "defaulted" || rfq.status === "refundable";
    default:
      return false;
  }
}

export const STATUS_LABELS: Record<RfqStatus, string> = {
  draft: "Draft",
  open: "Open",
  finalized: "Finalized",
  settled: "Settled",
  defaulted: "Defaulted",
  expired: "Expired",
  refundable: "Refundable",
  closed: "Closed",
};

export const PHASE_LABELS: Record<Phase, string> = {
  COMMIT: "Commit window",
  REVEAL: "Reveal window",
  GRACE: "Settlement window",
  EXPIRED: "Expired",
  CLOSED: "Closed",
};
