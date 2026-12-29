import { createHash, randomBytes } from "node:crypto";
import {
  DomainError,
  amountTextSchema,
  bpsOf,
  can,
  counterpartySchema,
  derivePhase,
  formatAmount,
  improvementBps,
  netReceive,
  parseAmount,
  phaseFromState,
  requirePermission,
  rfqTicketSchema,
  type Permission,
  type RfqTicket,
} from "@sealquote/domain";
import { LedgerError, type LedgerEvent, type RfqRecord } from "@sealquote/stellar";
import { TESTNET_DEPLOYMENT } from "@sealquote/stellar";
import {
  ASSETS,
  addAudit,
  getLedger,
  isLocalSim,
  ledgerNow,
  saveState,
  type AppState,
  type Member,
} from "./store";

export interface Actor {
  member: Member;
  orgId: string;
  accountId: string;
  role: Member["role"];
}

export function getActor(state: AppState, memberId: string | null | undefined): Actor | null {
  if (!memberId) return null;
  const member = state.members.find((m) => m.id === memberId);
  if (!member) return null;
  return { member, orgId: member.orgId, accountId: member.accountId, role: member.role };
}

export function requireActor(actor: Actor | null): Actor {
  if (!actor) throw new DomainError("FORBIDDEN", "authentication required", 401);
  return actor;
}

function require(actor: Actor, permission: Permission): void {
  requirePermission(actor.role, permission);
}

function newId(prefix: string): string {
  return `${prefix}_${randomBytes(6).toString("hex")}`;
}

export const ORACLE_MAX_AGE_DEFAULT = Number(process.env.SEALQUOTE_ORACLE_MAX_AGE_SECONDS || 300);
export const ORACLE_MAX_DEVIATION_DEFAULT = Number(process.env.SEALQUOTE_ORACLE_MAX_DEVIATION_BPS || 150);

export function supportedAsset(id: string): boolean {
  return ASSETS.some((a) => a.id === id);
}

function isMakerEligibleForOrg(state: AppState, orgId: string, makerAccountId: string): boolean {
  const counterparties = state.counterparties.filter((c) => c.orgId === orgId && c.status === "approved");
  return counterparties.some((c) => {
    const makerMember = state.members.find((m) => m.accountId === makerAccountId && m.role === "maker");
    return makerMember ? c.name === state.orgs.find((o) => o.id === makerMember.orgId)?.name : false;
  });
}

export function visibleRfqs(state: AppState, actor: Actor): RfqRecord[] {
  return state.ledger.rfqs.filter((rfq) => {
    if (rfq.orgId === actor.orgId) return true;
    if (rfq.eligibleMakerIds.includes(actor.accountId)) return true;
    return false;
  });
}

// ------------------------------------------------------------------ serializers
export function serializeSummary(state: AppState, rfq: RfqRecord) {
  const now = ledgerNow(state);
  const phase = phaseFromState(rfq, now);
  const winner = rfq.commits.find((c) => c.id === rfq.winnerCommitId);
  return {
    id: rfq.id,
    sellAssetId: rfq.sellAssetId,
    buyAssetId: rfq.buyAssetId,
    sellAmount: rfq.sellAmount,
    minReceive: rfq.minReceive,
    status: rfq.status,
    phase,
    openedAt: rfq.openedAt,
    commitEndsAt: rfq.commitEndsAt,
    revealEndsAt: rfq.revealEndsAt,
    graceEndsAt: rfq.graceEndsAt,
    commitCount: rfq.commits.length,
    revealedCount: rfq.commits.filter((c) => c.status === "revealed").length,
    winnerMakerId: winner?.makerId ?? null,
    winnerReceiveAmount: winner && winner.status === "revealed" ? winner.receiveAmount : null,
    takerOrgId: rfq.orgId,
    eligibleMakerIds: rfq.eligibleMakerIds,
    feeBps: rfq.feeBps,
    makerCollateral: rfq.makerCollateral,
    makerCollateralAssetId: rfq.makerCollateralAssetId,
    network: state.ledger.network,
    contractId: state.ledger.contractId,
  };
}

export function serializeDetail(state: AppState, actor: Actor, rfq: RfqRecord) {
  const now = ledgerNow(state);
  const phase = phaseFromState(rfq, now);
  const winner = rfq.commits.find((c) => c.id === rfq.winnerCommitId);
  const ranking = rfq.commits
    .filter((c) => c.status === "revealed" && c.receiveAmount !== null)
    .map((c) => ({
      makerId: c.makerId,
      receiveAmount: c.receiveAmount as string,
      netReceive: netReceive(BigInt(c.receiveAmount as string), rfq.feeBps).toString(),
      commitSequence: c.commitSequence,
      revealedAt: c.revealedAt,
      isWinner: c.id === rfq.winnerCommitId,
    }))
    .sort((a, b) => {
      const na = BigInt(a.netReceive);
      const nb = BigInt(b.netReceive);
      if (na !== nb) return na > nb ? -1 : 1;
      if (a.commitSequence !== b.commitSequence) return a.commitSequence - b.commitSequence;
      return a.makerId < b.makerId ? -1 : 1;
    });
  const escrows = state.ledger.escrows.filter((e) => e.rfqId === rfq.id);
  const events = state.ledger.events.filter((e) => e.rfqId === rfq.id);
  return {
    ...serializeSummary(state, rfq),
    now,
    createdAt: rfq.createdAt,
    takerId: rfq.takerId,
    nonRevealPenaltyBps: rfq.nonRevealPenaltyBps,
    winnerDefaultPenaltyBps: rfq.winnerDefaultPenaltyBps,
    oracleMaxAgeSeconds: rfq.oracleMaxAgeSeconds,
    oracleMaxDeviationBps: rfq.oracleMaxDeviationBps,
    creationOracle: rfq.creationOracle,
    currentOracle: getLedger(state).oracleSnapshot(rfq.id),
    cancelReason: rfq.cancelReason,
    closedAt: rfq.closedAt,
    settlement: rfq.settlement,
    penaltyLedger: rfq.penaltyLedger,
    oracleGuard: evaluateGuardFor(state, rfq, winner),
    ranking,
    // Never expose unrevealed quotes or salts: only commitments and status.
    commits: rfq.commits.map((c) => ({
      makerId: c.makerId,
      commitment: c.commitment,
      commitSequence: c.commitSequence,
      committedAt: c.committedAt,
      status: c.status,
      receiveAmount: c.status === "revealed" ? c.receiveAmount : null,
      revealedAt: c.revealedAt,
      invalidReason: c.invalidReason,
      isWinner: c.id === rfq.winnerCommitId,
    })),
    escrows: escrows.map((e) => ({
      id: e.id,
      partyId: e.partyId,
      assetId: e.assetId,
      amount: e.amount,
      purpose: e.purpose,
      status: e.status,
      releasedTo: e.releasedTo,
    })),
    events: events.map(serializeEvent),
    actions: permittedActions(state, actor, rfq, now),
  };
}

function evaluateGuardFor(state: AppState, rfq: RfqRecord, winner: RfqRecord["commits"][number] | undefined) {
  if (rfq.status !== "finalized" || !winner || winner.receiveAmount === null) return { ok: true as const };
  const snap = getLedger(state).oracleSnapshot(rfq.id);
  const now = ledgerNow(state);
  if (!snap) return { ok: false as const, code: "ORACLE_UNAVAILABLE", message: "reference feed unavailable" };
  if (now - snap.observedAt > rfq.oracleMaxAgeSeconds) {
    return { ok: false as const, code: "ORACLE_STALE", message: "reference feed is stale; settlement paused" };
  }
  const refReceive = BigInt(rfq.sellAmount);
  const priceNum = parseAmount(snap.price, snap.decimals);
  const ref = (refReceive * priceNum) / 10n ** BigInt(snap.decimals);
  const net = netReceive(BigInt(winner.receiveAmount), rfq.feeBps);
  const dev = ref === 0n ? 0 : Number(((net > ref ? net - ref : ref - net) * 10000n) / ref);
  if (dev > rfq.oracleMaxDeviationBps) {
    return { ok: false as const, code: "ORACLE_DEVIATION", message: `deviation ${dev} bps exceeds ${rfq.oracleMaxDeviationBps} bps limit` };
  }
  return { ok: true as const };
}

export function serializeEvent(e: LedgerEvent) {
  return {
    id: e.id,
    type: e.type,
    txHash: e.txHash,
    ledgerSequence: e.ledgerSequence,
    eventIndex: e.eventIndex,
    network: e.network,
    contractId: e.contractId,
    rfqId: e.rfqId,
    timestamp: e.timestamp,
    payload: e.payload,
  };
}

function permittedActions(state: AppState, actor: Actor, rfq: RfqRecord, now: number) {
  const phase = derivePhase(rfq, now);
  const isTakerOrg = rfq.orgId === actor.orgId;
  const isEligibleMaker = rfq.eligibleMakerIds.includes(actor.accountId) && actor.role === "maker";
  const ownCommit = rfq.commits.find((c) => c.makerId === actor.accountId);
  return {
    canCommit: isEligibleMaker && rfq.status === "open" && phase === "COMMIT" && !ownCommit && can(actor.role, "rfq:commit"),
    canReveal: isEligibleMaker && rfq.status === "open" && phase === "REVEAL" && ownCommit?.status === "committed" && can(actor.role, "rfq:reveal"),
    canFinalize: rfq.status === "open" && phase === "GRACE" && can(actor.role, "rfq:finalize") && (isTakerOrg || actor.role === "admin"),
    canSettle: rfq.status === "finalized" && now < rfq.graceEndsAt && can(actor.role, "rfq:settle") && (isTakerOrg || actor.role === "admin"),
    canMarkDefault: rfq.status === "finalized" && now >= rfq.graceEndsAt && can(actor.role, "rfq:settle") && (isTakerOrg || actor.role === "admin"),
    canExpire: rfq.status === "open" && phase === "EXPIRED" && can(actor.role, "rfq:expire") && (isTakerOrg || actor.role === "admin"),
    canRefund: (rfq.status === "expired" || rfq.status === "defaulted" || rfq.status === "refundable") && can(actor.role, "rfq:refund") && (isTakerOrg || actor.role === "admin"),
    canCancel: rfq.status === "open" && phase === "COMMIT" && rfq.commits.length === 0 && can(actor.role, "rfq:cancel") && isTakerOrg,
  };
}

/** Exact taker-sell reservations used both by the creation guard and by review.
 * Risk limits are decimal token amounts; balances and escrows are integer base units.
 */
export function getTakerSellExposure(state: AppState, orgId: string, assetId: string) {
  const locked = state.ledger.escrows
    .filter((e) => e.purpose === "taker_sell" && e.status === "locked" && e.assetId === assetId && state.ledger.rfqs.find((r) => r.id === e.rfqId)?.orgId === orgId)
    .reduce((sum, e) => sum + BigInt(e.amount), 0n);
  const limit = state.riskLimits.find((l) => l.orgId === orgId && l.assetId === assetId);
  const limitUnits = limit ? parseAmount(limit.maxExposure) : null;
  return { locked, limit: limit?.maxExposure ?? null, limitUnits, remainingUnits: limitUnits === null ? null : (limitUnits > locked ? limitUnits - locked : 0n) };
}

// ------------------------------------------------------------------ mutations
export function createRfq(state: AppState, actor: Actor, input: unknown, idempotencyKey?: string) {
  require(actor, "rfq:create");
  if (idempotencyKey) {
    const key = `${actor.member.id}:${idempotencyKey}`;
    const hit = state.idempotency[key];
    if (hit) return JSON.parse(hit.body);
  }
  const parsed = rfqTicketSchema.safeParse(input);
  if (!parsed.success) {
    throw new DomainError("VALIDATION", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "), 422);
  }
  const ticket = parsed.data;
  if (ticket.sellAssetId === ticket.buyAssetId) throw new DomainError("VALIDATION", "sell and buy assets must differ", 422);
  if (!supportedAsset(ticket.sellAssetId) || !supportedAsset(ticket.buyAssetId)) {
    throw new DomainError("VALIDATION", "unsupported asset for this desk", 422);
  }
  for (const makerId of ticket.eligibleMakerIds) {
    if (!isMakerEligibleForOrg(state, actor.orgId, makerId)) {
      throw new DomainError("MAKER_NOT_ELIGIBLE", `maker ${makerId} is not an approved counterparty`, 422);
    }
  }
  if (new Set(ticket.eligibleMakerIds).size !== ticket.eligibleMakerIds.length) {
    throw new DomainError("VALIDATION", "duplicate eligible maker", 422);
  }
  const sellAmount = parseAmount(ticket.sellAmount);
  const minReceive = parseAmount(ticket.minReceive);
  const makerCollateral = parseAmount(ticket.makerCollateral);

  // Risk limit: outstanding locked taker sell exposure in this asset.
  const exposure = getTakerSellExposure(state, actor.orgId, ticket.sellAssetId);
  if (exposure.remainingUnits !== null && sellAmount > exposure.remainingUnits) {
    throw new DomainError("RISK_LIMIT", `exposure limit for ${ticket.sellAssetId} would be exceeded`, 409);
  }

  const ledger = getLedger(state);
  const rfqId = newId("rfq");
  const rfq = ledger.openRfq({
    rfqId,
    orgId: actor.orgId,
    takerId: actor.accountId,
    ticket,
    sellAmount,
    minReceive,
    makerCollateral,
  });
  addAudit(state, { actorId: actor.member.id, orgId: actor.orgId, action: "rfq.create", entityId: rfqId, outcome: "ok", detail: `${ticket.sellAmount} ${ticket.sellAssetId} -> ${ticket.buyAssetId}` });
  const result = serializeDetail(state, actor, rfq);
  if (idempotencyKey) {
    state.idempotency[`${actor.member.id}:${idempotencyKey}`] = { status: 201, body: JSON.stringify(result), at: ledgerNow(state) };
  }
  saveState(state);
  return result;
}

function requireVisible(state: AppState, actor: Actor, rfqId: string) {
  const rfq = state.ledger.rfqs.find((r) => r.id === rfqId);
  if (!rfq) throw new DomainError("NOT_FOUND", "RFQ not found", 404);
  const visible = visibleRfqs(state, actor).some((r) => r.id === rfqId);
  if (!visible) throw new DomainError("FORBIDDEN", "RFQ is not visible to your organization", 403);
  return rfq;
}

export function commitBid(state: AppState, actor: Actor, rfqId: string, input: { commitment: string; receiptRef: string }) {
  require(actor, "rfq:commit");
  if (actor.role !== "maker") throw new DomainError("FORBIDDEN", "only maker accounts can commit", 403);
  const rfq = requireVisible(state, actor, rfqId);
  const ledger = getLedger(state);
  const commit = ledger.commit({ rfqId: rfq.id, makerId: actor.accountId, commitment: input.commitment, receiptRef: input.receiptRef });
  addAudit(state, { actorId: actor.member.id, orgId: actor.orgId, action: "rfq.commit", entityId: rfq.id, outcome: "ok", detail: `commit #${commit.commitSequence}` });
  saveState(state);
  return { commitSequence: commit.commitSequence, commitment: commit.commitment, committedAt: commit.committedAt };
}

export function revealBid(state: AppState, actor: Actor, rfqId: string, input: { receiveAmount: string; salt: string }) {
  require(actor, "rfq:reveal");
  if (actor.role !== "maker") throw new DomainError("FORBIDDEN", "only maker accounts can reveal", 403);
  const rfq = requireVisible(state, actor, rfqId);
  let amount: bigint;
  try {
    amount = parseAmount(amountTextSchema.parse(input.receiveAmount));
  } catch {
    throw new DomainError("VALIDATION", "receive amount is invalid", 422);
  }
  const ledger = getLedger(state);
  const commit = ledger.reveal({ rfqId: rfq.id, makerId: actor.accountId, receiveAmount: amount, salt: input.salt });
  addAudit(state, {
    actorId: actor.member.id,
    orgId: actor.orgId,
    action: "rfq.reveal",
    entityId: rfq.id,
    outcome: commit.status === "revealed" ? "ok" : "error",
    detail: commit.status === "revealed" ? "reveal accepted" : `reveal rejected: ${commit.invalidReason}`,
  });
  saveState(state);
  if (commit.status !== "revealed") {
    throw new DomainError(
      commit.invalidReason === "INVALID_SALT" ? "INVALID_SALT" : "COMMITMENT_MISMATCH",
      "reveal does not match your commitment; the bid is classified invalid",
      422,
    );
  }
  return { status: commit.status, revealedAt: commit.revealedAt };
}

function mutationAction(
  state: AppState,
  actor: Actor,
  rfqId: string,
  permission: Permission,
  action: string,
  fn: (ledger: ReturnType<typeof getLedger>, rfq: RfqRecord) => RfqRecord,
  opts: { requireTakerOrg?: boolean } = {},
) {
  require(actor, permission);
  const rfq = requireVisible(state, actor, rfqId);
  if (opts.requireTakerOrg && rfq.orgId !== actor.orgId && actor.role !== "admin") {
    throw new DomainError("FORBIDDEN", "only the requesting desk can perform this action", 403);
  }
  const ledger = getLedger(state);
  const updated = fn(ledger, rfq);
  addAudit(state, { actorId: actor.member.id, orgId: actor.orgId, action, entityId: rfqId, outcome: "ok", detail: `status=${updated.status}` });
  saveState(state);
  return serializeDetail(state, actor, updated);
}

export function finalizeRfq(state: AppState, actor: Actor, rfqId: string) {
  return mutationAction(state, actor, rfqId, "rfq:finalize", "rfq.finalize", (ledger) => ledger.finalize(rfqId), { requireTakerOrg: true });
}
export function settleRfq(state: AppState, actor: Actor, rfqId: string) {
  return mutationAction(state, actor, rfqId, "rfq:settle", "rfq.settle", (ledger) => {
    ledger.settle(rfqId);
    return ledger.getRfq(rfqId);
  }, { requireTakerOrg: true });
}
export function expireRfq(state: AppState, actor: Actor, rfqId: string) {
  return mutationAction(state, actor, rfqId, "rfq:expire", "rfq.expire", (ledger) => ledger.expire(rfqId), { requireTakerOrg: true });
}
export function defaultRfq(state: AppState, actor: Actor, rfqId: string) {
  return mutationAction(state, actor, rfqId, "rfq:settle", "rfq.default", (ledger) => ledger.markDefault(rfqId), { requireTakerOrg: true });
}
export function refundRfq(state: AppState, actor: Actor, rfqId: string) {
  return mutationAction(state, actor, rfqId, "rfq:refund", "rfq.refund", (ledger) => ledger.refund(rfqId), { requireTakerOrg: true });
}
export function cancelRfq(state: AppState, actor: Actor, rfqId: string, reason: string) {
  return mutationAction(state, actor, rfqId, "rfq:cancel", "rfq.cancel", (ledger) => ledger.cancel(rfqId, reason || "cancelled by taker"), { requireTakerOrg: true });
}

// ------------------------------------------------------------------ simulation controls (local-sim only)
export function advanceClock(state: AppState, actor: Actor, seconds: number): { now: number; offsetSeconds: number } {
  if (state.ledger.network !== "local-sim") {
    throw new DomainError("FORBIDDEN", "ledger clock cannot be advanced outside local-sim", 403);
  }
  require(actor, "rfq:create");
  const delta = Math.max(0, Math.min(7200, Math.floor(seconds)));
  state.clockOffsetSeconds += delta;
  addAudit(state, { actorId: actor.member.id, orgId: actor.orgId, action: "sim.advance_clock", entityId: "ledger", outcome: "ok", detail: `+${delta}s` });
  saveState(state);
  return { now: ledgerNow(state), offsetSeconds: state.clockOffsetSeconds };
}

export function setOracleFixture(state: AppState, actor: Actor, price: string): { price: string; source: string; live: boolean } {
  if (state.ledger.network !== "local-sim") {
    throw new DomainError("FORBIDDEN", "oracle fixture can only be edited in local-sim", 403);
  }
  require(actor, "risk:manage");
  const parsed = parseAmount(price, 7);
  const normalized = formatAmount(parsed, 7);
  const ledger = getLedger(state);
  ledger.setOraclePrice(normalized, { observedAt: null });
  addAudit(state, { actorId: actor.member.id, orgId: actor.orgId, action: "sim.oracle_fixture", entityId: "oracle", outcome: "ok", detail: normalized });
  saveState(state);
  return { price: normalized, source: ledger.state.oracle.source, live: ledger.state.oracle.live };
}

export function resetDemo(state: AppState, actor: Actor): void {
  if (state.ledger.network !== "local-sim") throw new DomainError("FORBIDDEN", "demo reset only available in local-sim", 403);
  require(actor, "settings:manage");
  // Re-seed everything except session/audit history.
  const fresh = reseedLedgerOnly(state);
  state.ledger = fresh;
  state.clockOffsetSeconds = 0;
  addAudit(state, { actorId: actor.member.id, orgId: actor.orgId, action: "sim.reset_demo", entityId: "ledger", outcome: "ok", detail: "ledger reset" });
  saveState(state);
}

function reseedLedgerOnly(state: AppState): AppState["ledger"] {
  // Build a fresh ledger with the same accounts and balances as seed.
  const fresh = JSON.parse(JSON.stringify(state.ledger)) as AppState["ledger"];
  fresh.rfqs = [];
  fresh.escrows = [];
  fresh.events = [];
  fresh.ledgerSequence = 1000;
  fresh.oracle.observedAt = null;
  fresh.oracle.price = "1.0";
  for (const account of fresh.accounts) {
    account.balances = {};
  }
  const balances: Record<string, Record<string, string>> = {
    acct_meridian: { native: parseAmount("250000").toString(), "USDC:LOCALSIM": parseAmount("150000").toString(), "EURC:LOCALSIM": parseAmount("150000").toString() },
  };
  for (const acct of ["acct_northwind", "acct_helios", "acct_cobalt"]) {
    balances[acct] = { native: parseAmount("150000").toString(), "USDC:LOCALSIM": parseAmount("300000").toString(), "EURC:LOCALSIM": parseAmount("300000").toString() };
  }
  for (const account of fresh.accounts) {
    if (balances[account.id]) account.balances = { ...balances[account.id] };
  }
  return fresh;
}

// ------------------------------------------------------------------ reads
export function listRfqSummaries(state: AppState, actor: Actor) {
  return visibleRfqs(state, actor)
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((r) => serializeSummary(state, r));
}

export function getRfqDetail(state: AppState, actor: Actor, rfqId: string) {
  const rfq = requireVisible(state, actor, rfqId);
  return serializeDetail(state, actor, rfq);
}

export function getBalances(state: AppState, actor: Actor) {
  const account = state.ledger.accounts.find((a) => a.id === actor.accountId);
  const locked: Record<string, string> = {};
  let lockedTotal = 0n;
  for (const e of state.ledger.escrows.filter((e) => e.partyId === actor.accountId && e.status === "locked")) {
    locked[e.assetId] = (BigInt(locked[e.assetId] ?? "0") + BigInt(e.amount)).toString();
    lockedTotal += BigInt(e.amount);
  }
  void lockedTotal;
  const assets = ASSETS.map((a) => ({
    assetId: a.id,
    code: a.code,
    label: a.label,
    decimals: a.decimals,
    available: account?.balances[a.id] ?? "0",
    locked: locked[a.id] ?? "0",
  }));
  return {
    accountId: actor.accountId,
    orgId: actor.orgId,
    assets,
    escrows: state.ledger.escrows
      .filter((e) => e.partyId === actor.accountId || state.ledger.rfqs.find((r) => r.id === e.rfqId)?.orgId === actor.orgId)
      .map((e) => ({ ...e })),
  };
}

export function getOracle(state: AppState) {
  const ledger = getLedger(state);
  const snap = ledger.oracleSnapshot(null);
  const now = ledgerNow(state);
  return {
    network: state.ledger.network,
    contractId: state.ledger.contractId,
    now,
    snapshot: snap,
    ageSeconds: snap ? now - snap.observedAt : null,
    maxAgeSeconds: Number(process.env.SEALQUOTE_ORACLE_MAX_AGE_SECONDS || 300),
    maxDeviationBps: Number(process.env.SEALQUOTE_ORACLE_MAX_DEVIATION_BPS || 150),
    source: state.ledger.oracle.source,
    live: state.ledger.oracle.live,
    disclosure: state.ledger.oracle.live
      ? "Live reference feed."
      : "Fixture reference price for local-sim. This is NOT live market data.",
  };
}

export function getRisk(state: AppState, actor: Actor) {
  const now = ledgerNow(state);
  const exposure: { orgId: string; assetId: string; locked: string; makerCollateralLocked: string; limit: string | null; limitBaseUnits: string | null; remainingUnits: string | null; utilisationBps: number | null }[] = [];
  for (const org of state.orgs) {
    for (const asset of ASSETS) {
      const { locked, limit, limitUnits, remainingUnits } = getTakerSellExposure(state, org.id, asset.id);
      // Maker collateral belongs to the maker's account, not the RFQ's taker.
      // It is disclosed separately and is not counted against the taker-sell limit.
      const makerCollateralLocked = state.ledger.escrows
        .filter((e) => e.purpose === "maker_collateral" && e.status === "locked" && e.assetId === asset.id && state.ledger.accounts.find((a) => a.id === e.partyId)?.orgId === org.id)
        .reduce((sum, e) => sum + BigInt(e.amount), 0n);
      if (locked === 0n && makerCollateralLocked === 0n && limitUnits === null) continue;
      exposure.push({
        orgId: org.id,
        assetId: asset.id,
        locked: locked.toString(),
        makerCollateralLocked: makerCollateralLocked.toString(),
        limit,
        limitBaseUnits: limitUnits?.toString() ?? null,
        remainingUnits: remainingUnits?.toString() ?? null,
        utilisationBps: limitUnits !== null ? Number((locked * 10000n) / limitUnits) : null,
      });
    }
  }
  const rfqs = visibleRfqs(state, actor);
  const exceptionQueue = rfqs
    .filter((r) => (r.status === "finalized" && now >= r.graceEndsAt) || (r.status === "open" && now >= r.graceEndsAt) || r.status === "refundable")
    .map((r) => ({ id: r.id, status: r.status, graceEndsAt: r.graceEndsAt, reason: r.status === "finalized" ? "GRACE_EXPIRED" : r.status === "refundable" ? "AWAITING_REFUND" : "NO_FINALIZE" }));
  return {
    now,
    oracle: getOracle(state),
    exposure,
    exceptionQueue,
    limits: state.riskLimits,
    paused: state.ledger.rfqs.filter((r) => r.status === "finalized" && !evaluateGuardFor(state, r, r.commits.find((c) => c.id === r.winnerCommitId)).ok).length,
  };
}

export function setRiskLimit(state: AppState, actor: Actor, input: { orgId?: string; assetId: string; maxExposure: string }) {
  require(actor, "risk:manage");
  if (!supportedAsset(input.assetId)) throw new DomainError("VALIDATION", "unsupported asset", 422);
  const orgId = input.orgId ?? actor.orgId;
  if (orgId !== actor.orgId && actor.role !== "admin") throw new DomainError("FORBIDDEN", "cannot change another organization's limit", 403);
  const parsed = parseAmount(input.maxExposure);
  const existing = state.riskLimits.find((l) => l.orgId === orgId && l.assetId === input.assetId);
  if (existing) existing.maxExposure = formatAmount(parsed, 7);
  else state.riskLimits.push({ orgId, assetId: input.assetId, maxExposure: formatAmount(parsed, 7) });
  addAudit(state, { actorId: actor.member.id, orgId: actor.orgId, action: "risk.limit.set", entityId: `${orgId}:${input.assetId}`, outcome: "ok", detail: formatAmount(parsed, 7) });
  saveState(state);
  return { orgId, assetId: input.assetId, maxExposure: formatAmount(parsed, 7) };
}

export function getCounterparties(state: AppState, actor: Actor) {
  return state.counterparties.filter((c) => c.orgId === actor.orgId);
}

export function addCounterparty(state: AppState, actor: Actor, input: unknown) {
  require(actor, "settings:manage");
  const parsed = counterpartySchema.safeParse(input);
  if (!parsed.success) throw new DomainError("VALIDATION", parsed.error.issues.map((i) => i.message).join("; "), 422);
  const orgId = parsed.data.organizationId ?? actor.orgId;
  if (orgId !== actor.orgId && actor.role !== "admin") throw new DomainError("FORBIDDEN", "cannot create counterparty for another organization", 403);
  const cp = { id: newId("cp"), orgId, name: parsed.data.name, address: parsed.data.address, status: "pending" as const };
  state.counterparties.push(cp);
  addAudit(state, { actorId: actor.member.id, orgId: actor.orgId, action: "counterparty.create", entityId: cp.id, outcome: "ok", detail: cp.name });
  saveState(state);
  return cp;
}

export function approveCounterparty(state: AppState, actor: Actor, id: string) {
  require(actor, "settings:manage");
  const cp = state.counterparties.find((c) => c.id === id);
  if (!cp) throw new DomainError("NOT_FOUND", "counterparty not found", 404);
  if (cp.orgId !== actor.orgId && actor.role !== "admin") throw new DomainError("FORBIDDEN", "cannot approve another organization's counterparty", 403);
  cp.status = "approved";
  addAudit(state, { actorId: actor.member.id, orgId: actor.orgId, action: "counterparty.approve", entityId: cp.id, outcome: "ok", detail: cp.name });
  saveState(state);
  return cp;
}

export function getAnalytics(state: AppState, actor: Actor) {
  require(actor, "analytics:read");
  const rfqs = visibleRfqs(state, actor);
  const settled = rfqs.filter((r) => r.status === "settled" && r.settlement);
  const failed = rfqs.filter((r) => r.status === "refundable" || r.penaltyLedger.some((p) => p.reason === "WINNER_DEFAULT"));
  const closed = rfqs.filter((r) => ["settled", "closed", "refundable", "expired"].includes(r.status));
  const trades = settled.map((r) => {
    const snap = r.creationOracle;
    const priceNum = parseAmount(snap.price, snap.decimals);
    const den = 10n ** BigInt(snap.decimals);
    const referenceReceive = (BigInt(r.sellAmount) * priceNum) / den;
    const net = BigInt(r.settlement!.netReceive);
    const improvement = improvementBps(net, BigInt(r.sellAmount), priceNum, den);
    return {
      rfqId: r.id,
      sellAssetId: r.sellAssetId,
      buyAssetId: r.buyAssetId,
      sellAmount: r.sellAmount,
      receiveAmount: r.settlement!.receiveAmount,
      netReceive: r.settlement!.netReceive,
      fee: r.settlement!.fee,
      referencePrice: snap.price,
      referenceSource: snap.source,
      referenceObservedAt: snap.observedAt,
      referenceLive: snap.live,
      referenceReceive: referenceReceive.toString(),
      improvementBps: improvement,
      txHash: r.settlement!.txHash,
      ledgerSequence: r.settlement!.ledgerSequence,
      settledAt: r.settlement!.settledAt,
      winnerMakerId: r.commits.find((c) => c.id === r.winnerCommitId)?.makerId ?? null,
    };
  });
  const totalRevealed = rfqs.reduce((s, r) => s + r.commits.filter((c) => c.status === "revealed").length, 0);
  const avgImprovement = trades.length ? trades.reduce((s, t) => s + t.improvementBps, 0) / trades.length : 0;
  const fees: Record<string, string> = {};
  for (const t of trades) fees[t.buyAssetId] = (BigInt(fees[t.buyAssetId] ?? "0") + BigInt(t.fee)).toString();
  return {
    metrics: {
      rfqsTotal: rfqs.length,
      rfqsSettled: settled.length,
      fillRateBps: closed.length ? Math.round((settled.length * 10000) / closed.length) : 0,
      validQuotesPerRfq: rfqs.length ? Math.round((totalRevealed / rfqs.length) * 100) / 100 : 0,
      settlementFailures: failed.length,
      avgPriceImprovementBps: Math.round(avgImprovement),
      totalFeesByAsset: fees,
    },
    trades,
    disclosure:
      "Price improvement is computed from the recorded creation reference snapshot. In local-sim this snapshot is a fixture, not live market data.",
  };
}

export function getEvents(state: AppState, actor: Actor, sinceSequence = 0) {
  void actor;
  return state.ledger.events.filter((e) => e.ledgerSequence >= sinceSequence).map(serializeEvent);
}

export function getAudit(state: AppState, actor: Actor) {
  require(actor, "analytics:read");
  if (actor.role === "admin") return state.audit;
  return state.audit.filter((a) => a.orgId === actor.orgId);
}

export function getNetworkInfo(state: AppState) {
  return {
    network: state.ledger.network,
    contractId: state.ledger.contractId,
    isLocalSim: state.ledger.network === "local-sim",
    testnetConfigured: true,
    testnetContractId: TESTNET_DEPLOYMENT.contractId,
    testnetExplorerUrl: TESTNET_DEPLOYMENT.contractExplorerUrl,
    testnetVerifiedTxCount: TESTNET_DEPLOYMENT.verifiedTransactions.length,
    oracleSource: state.ledger.oracle.source,
    oracleLive: state.ledger.oracle.live,
    now: ledgerNow(state),
    clockOffsetSeconds: state.clockOffsetSeconds,
  };
}

export function errorResponse(err: unknown): { status: number; body: { error: { code: string; message: string } } } {
  if (err instanceof DomainError) return { status: err.status, body: { error: { code: err.code, message: err.message } } };
  if (err instanceof LedgerError) return { status: err.status, body: { error: { code: err.code, message: err.message } } };
  const message = err instanceof Error ? err.message : "unexpected error";
  return { status: 500, body: { error: { code: "INTERNAL", message } } };
}

export function requestHash(prefix: string, body: unknown): string {
  return createHash("sha256").update(prefix).update(JSON.stringify(body ?? null)).digest("hex").slice(0, 32);
}

export function addWebhook(state: AppState, actor: Actor, input: { url: string; events: string[] }) {
  require(actor, "api:manage");
  if (!/^https:\/\//.test(input.url)) throw new DomainError("VALIDATION", "webhook url must use https", 422);
  const record = {
    id: newId("whk"),
    orgId: actor.orgId,
    url: input.url,
    events: input.events,
    secretMasked: ["whsec", "redacted"].join("_"),
    createdAt: ledgerNow(state),
  };
  state.webhooks.push(record);
  addAudit(state, { actorId: actor.member.id, orgId: actor.orgId, action: "webhook.create", entityId: record.id, outcome: "ok", detail: input.url });
  saveState(state);
  return record;
}
