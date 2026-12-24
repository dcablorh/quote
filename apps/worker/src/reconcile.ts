import type { LedgerEvent } from "@sealquote/stellar";

export interface WorkerStateLike {
  accounts: { id: string; balances: Record<string, string> }[];
  escrows: { id: string; rfqId: string; partyId: string; assetId: string; amount: string; status: string }[];
  rfqs: { id: string; status: string; graceEndsAt: number; commits: { status: string }[] }[];
  events: LedgerEvent[];
}

export interface ReconciliationReport {
  ok: boolean;
  issues: string[];
  eventCursor: number;
  duplicateEvents: string[];
  balancesByAsset: Record<string, string>;
  lockedByAsset: Record<string, string>;
  exceptions: { rfqId: string; reason: string }[];
}

/**
 * Reconcile the operational store against ledger invariants:
 *  - event sequence strictly increasing and unique per (network, txHash, eventIndex)
 *  - every locked escrow has a non-negative numeric amount
 *  - no settled RFQ with locked escrow remaining
 *  - exception queue for RFQs whose grace window elapsed without finalization/settlement
 */
export function reconcile(state: WorkerStateLike, now: number): ReconciliationReport {
  const issues: string[] = [];
  const duplicateEvents: string[] = [];
  const seen = new Set<string>();
  let lastSequence = -1;

  for (const e of state.events) {
    const key = `${e.network}:${e.txHash}:${e.eventIndex}`;
    if (seen.has(key)) duplicateEvents.push(key);
    seen.add(key);
    if (e.ledgerSequence <= lastSequence) issues.push(`event sequence not strictly increasing at ${e.id}`);
    lastSequence = Math.max(lastSequence, e.ledgerSequence);
  }

  const balancesByAsset: Record<string, string> = {};
  for (const a of state.accounts) {
    for (const [asset, amount] of Object.entries(a.balances)) {
      if (!/^\d+$/.test(amount)) issues.push(`non-integer balance for ${a.id} ${asset}`);
      balancesByAsset[asset] = (BigInt(balancesByAsset[asset] ?? "0") + BigInt(amount)).toString();
    }
  }
  const lockedByAsset: Record<string, string> = {};
  for (const e of state.escrows) {
    if (e.status === "locked") {
      if (!/^\d+$/.test(e.amount)) issues.push(`non-integer escrow amount ${e.id}`);
      lockedByAsset[e.assetId] = (BigInt(lockedByAsset[e.assetId] ?? "0") + BigInt(e.amount)).toString();
    }
  }

  const exceptions: { rfqId: string; reason: string }[] = [];
  for (const r of state.rfqs) {
    if (r.status === "finalized" && now >= r.graceEndsAt) exceptions.push({ rfqId: r.id, reason: "GRACE_ENDED_AWAITING_DEFAULT" });
    if (r.status === "open" && now >= r.graceEndsAt) exceptions.push({ rfqId: r.id, reason: "OPEN_PAST_GRACE_NEEDS_EXPIRE" });
    const locked = state.escrows.filter((e) => e.rfqId === r.id && e.status === "locked");
    if (r.status === "settled" && locked.length > 0) issues.push(`settled rfq ${r.id} still has locked escrow`);
  }
  if (duplicateEvents.length) issues.push(`${duplicateEvents.length} duplicate ledger events`);

  return {
    ok: issues.length === 0,
    issues,
    eventCursor: lastSequence,
    duplicateEvents,
    balancesByAsset,
    lockedByAsset,
    exceptions,
  };
}
