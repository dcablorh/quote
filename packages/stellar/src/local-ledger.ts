/**
 * LocalLedger — deterministic in-process ledger that enforces the SealQuote
 * contract state machine. It is the development/test adapter for the Soroban
 * contract in contracts/ and is always labelled "local-sim" in the product:
 * it does not touch Stellar and must never be presented as testnet evidence.
 */
import { createHash } from "node:crypto";
import {
  DomainError,
  bpsOf,
  canPerform,
  derivePhase,
  evaluateOracleGuard,
  netReceive,
  parseCommitment,
  parseSalt,
  parseAmount,
  rankReveals,
  verifyReveal,
  type OracleSnapshot,
  type RfqStatus,
  type RfqTicket,
} from "@sealquote/domain";
import type { LedgerAdapter, LedgerEvent, NetworkId } from "./types";
import { LedgerError } from "./types";

export interface Account {
  id: string;
  orgId: string;
  name: string;
  role: string;
  address: string;
  balances: Record<string, string>;
}

export interface CommitRecord {
  id: string;
  makerId: string;
  commitment: string;
  commitSequence: number;
  committedAt: number;
  receiptRef: string;
  status: "committed" | "revealed" | "invalid_reveal" | "not_revealed";
  receiveAmount: string | null;
  revealedAt: number | null;
  invalidReason: string | null;
  escrowId: string;
}

export interface EscrowRecord {
  id: string;
  rfqId: string;
  partyId: string;
  assetId: string;
  amount: string;
  purpose: "taker_sell" | "maker_collateral";
  status: "locked" | "released" | "settled" | "slashed";
  releasedTo: string | null;
}

export interface RfqRecord {
  id: string;
  orgId: string;
  takerId: string;
  sellAssetId: string;
  buyAssetId: string;
  sellAmount: string;
  minReceive: string;
  eligibleMakerIds: string[];
  makerCollateral: string;
  makerCollateralAssetId: string;
  nonRevealPenaltyBps: number;
  winnerDefaultPenaltyBps: number;
  feeBps: number;
  oracleMaxAgeSeconds: number;
  oracleMaxDeviationBps: number;
  status: RfqStatus;
  createdAt: number;
  openedAt: number;
  commitEndsAt: number;
  revealEndsAt: number;
  graceEndsAt: number;
  creationOracle: OracleSnapshot;
  commits: CommitRecord[];
  winnerCommitId: string | null;
  settlement: {
    txHash: string;
    ledgerSequence: number;
    settledAt: number;
    receiveAmount: string;
    fee: string;
    netReceive: string;
    referencePrice: string;
  } | null;
  penaltyLedger: { makerId: string; amount: string; reason: string; recipientId: string }[];
  closedAt: number | null;
  cancelReason: string | null;
}

export interface LocalOracleConfig {
  price: string;
  decimals: number;
  source: string;
  live: boolean;
  /** Optional fixed observation time (used to exercise stale-feed tests). */
  observedAt: number | null;
}

export interface LocalState {
  network: NetworkId;
  contractId: string;
  ledgerSequence: number;
  accounts: Account[];
  rfqs: RfqRecord[];
  escrows: EscrowRecord[];
  events: LedgerEvent[];
  oracle: LocalOracleConfig;
}

export function emptyLocalState(network: NetworkId = "local-sim", contractId = "local-sim:sealquote-core"): LocalState {
  return {
    network,
    contractId,
    ledgerSequence: 1000,
    accounts: [],
    rfqs: [],
    escrows: [],
    events: [],
    oracle: {
      price: "1.0",
      decimals: 7,
      source: "fixture-reference-v1",
      live: false,
      observedAt: null,
    },
  };
}

export class LocalLedger implements LedgerAdapter {
  readonly network: NetworkId;
  readonly contractId: string;
  private seq = 0;

  constructor(
    public state: LocalState,
    private clock: () => number = () => Math.floor(Date.now() / 1000),
  ) {
    this.network = state.network;
    this.contractId = state.contractId;
  }

  // ---------------------------------------------------------------- ledger util
  ledgerTime(): number {
    return this.clock();
  }

  listEvents(sinceSequence = 0): LedgerEvent[] {
    return this.state.events.filter((e) => e.ledgerSequence >= sinceSequence);
  }

  oracleSnapshot(rfqId: string | null): OracleSnapshot | null {
    const o = this.state.oracle;
    if (!o.price) return null;
    const observedAt = o.observedAt ?? this.ledgerTime();
    void rfqId;
    return { price: o.price, decimals: o.decimals, source: o.source, observedAt, live: o.live };
  }

  setOraclePrice(price: string, opts: { observedAt?: number | null } = {}): void {
    this.state.oracle.price = price;
    if (opts.observedAt !== undefined) this.state.oracle.observedAt = opts.observedAt;
  }

  private appendEvent(
    type: LedgerEvent["type"],
    rfqId: string | null,
    payload: LedgerEvent["payload"],
    timestamp: number,
  ): LedgerEvent {
    this.state.ledgerSequence += 1;
    this.seq += 1;
    const txHash =
      "0x" +
      createHash("sha256")
        .update(
          JSON.stringify({
            network: this.state.network,
            contractId: this.state.contractId,
            sequence: this.state.ledgerSequence,
            type,
            rfqId,
            payload,
            timestamp,
          }),
        )
        .digest("hex");
    const event: LedgerEvent = {
      id: `evt_${this.state.ledgerSequence}_${this.seq}`,
      network: this.state.network,
      contractId: this.state.contractId,
      txHash,
      ledgerSequence: this.state.ledgerSequence,
      eventIndex: this.seq,
      type,
      rfqId,
      timestamp,
      payload,
    };
    this.state.events.push(event);
    return event;
  }

  // ---------------------------------------------------------------- accounts
  ensureAccount(account: Omit<Account, "balances"> & { balances?: Record<string, string> }): Account {
    let existing = this.state.accounts.find((a) => a.id === account.id);
    if (!existing) {
      existing = { ...account, balances: account.balances ?? {} };
      this.state.accounts.push(existing);
    }
    return existing;
  }

  getAccount(accountId: string): Account {
    const account = this.state.accounts.find((a) => a.id === accountId);
    if (!account) throw new LedgerError("NOT_FOUND", `account ${accountId} not found`, 404);
    return account;
  }

  balanceOf(accountId: string, assetId: string): bigint {
    const account = this.getAccount(accountId);
    return BigInt(account.balances[assetId] ?? "0");
  }

  /** Local-sim treasury faucet. Never available for testnet. */
  fund(accountId: string, assetId: string, amount: string | bigint): void {
    if (this.network !== "local-sim") throw new LedgerError("FORBIDDEN", "faucet only available on local-sim", 403);
    const account = this.getAccount(accountId);
    const units = typeof amount === "bigint" ? amount : parseAmount(amount);
    account.balances[assetId] = (BigInt(account.balances[assetId] ?? "0") + units).toString();
  }

  private credit(accountId: string, assetId: string, units: bigint): void {
    const account = this.getAccount(accountId);
    account.balances[assetId] = (BigInt(account.balances[assetId] ?? "0") + units).toString();
  }

  private debit(accountId: string, assetId: string, units: bigint): void {
    const account = this.getAccount(accountId);
    const current = BigInt(account.balances[assetId] ?? "0");
    if (current < units) {
      throw new LedgerError("INSUFFICIENT_BALANCE", `insufficient ${assetId} balance for ${accountId}`, 409);
    }
    account.balances[assetId] = (current - units).toString();
  }

  getRfq(rfqId: string): RfqRecord {
    const rfq = this.state.rfqs.find((r) => r.id === rfqId);
    if (!rfq) throw new LedgerError("NOT_FOUND", `rfq ${rfqId} not found`, 404);
    return rfq;
  }

  // ---------------------------------------------------------------- RFQ lifecycle
  openRfq(args: {
    rfqId: string;
    orgId: string;
    takerId: string;
    ticket: RfqTicket;
    sellAmount: bigint;
    minReceive: bigint;
    makerCollateral: bigint;
  }): RfqRecord {
    const now = this.ledgerTime();
    if (this.state.rfqs.some((r) => r.id === args.rfqId)) throw new LedgerError("DUPLICATE", "rfq already exists", 409);
    const { ticket, sellAmount, minReceive, makerCollateral, takerId } = args;
    if (ticket.sellAssetId === ticket.buyAssetId) throw new LedgerError("VALIDATION", "sell and buy assets must differ");
    if (minReceive > 0n && sellAmount <= 0n) throw new LedgerError("VALIDATION", "sell amount must be positive");
    if (makerCollateral <= 0n) throw new LedgerError("VALIDATION", "maker collateral must be positive");
    if (ticket.eligibleMakerIds.length > 10) throw new LedgerError("MAKER_CAP_REACHED", "maker cap is 10", 409);
    for (const makerId of ticket.eligibleMakerIds) {
      const maker = this.state.accounts.find((a) => a.id === makerId);
      if (!maker) throw new LedgerError("MAKER_NOT_ELIGIBLE", `unknown maker ${makerId}`, 422);
    }
    const creationOracle = this.oracleSnapshot(null);
    if (!creationOracle) throw new LedgerError("ORACLE_UNAVAILABLE", "reference feed unavailable", 409);

    // Lock taker sell asset (escrow).
    this.debit(takerId, ticket.sellAssetId, sellAmount);
    const escrow: EscrowRecord = {
      id: `esc_${args.rfqId}_taker`,
      rfqId: args.rfqId,
      partyId: takerId,
      assetId: ticket.sellAssetId,
      amount: sellAmount.toString(),
      purpose: "taker_sell",
      status: "locked",
      releasedTo: null,
    };
    this.state.escrows.push(escrow);

    const rfq: RfqRecord = {
      id: args.rfqId,
      orgId: args.orgId,
      takerId,
      sellAssetId: ticket.sellAssetId,
      buyAssetId: ticket.buyAssetId,
      sellAmount: sellAmount.toString(),
      minReceive: minReceive.toString(),
      eligibleMakerIds: [...ticket.eligibleMakerIds],
      makerCollateral: makerCollateral.toString(),
      makerCollateralAssetId: ticket.makerCollateralAssetId,
      nonRevealPenaltyBps: ticket.nonRevealPenaltyBps,
      winnerDefaultPenaltyBps: ticket.winnerDefaultPenaltyBps,
      feeBps: ticket.feeBps,
      oracleMaxAgeSeconds: ticket.oracleMaxAgeSeconds,
      oracleMaxDeviationBps: ticket.oracleMaxDeviationBps,
      status: "open",
      createdAt: now,
      openedAt: now,
      commitEndsAt: now + ticket.commitWindowSeconds,
      revealEndsAt: now + ticket.commitWindowSeconds + ticket.revealWindowSeconds,
      graceEndsAt: now + ticket.commitWindowSeconds + ticket.revealWindowSeconds + ticket.graceWindowSeconds,
      creationOracle,
      commits: [],
      winnerCommitId: null,
      settlement: null,
      penaltyLedger: [],
      closedAt: null,
      cancelReason: null,
    };
    this.state.rfqs.push(rfq);
    this.appendEvent("rfq_opened", rfq.id, { takerId, sellAmount: sellAmount.toString(), minReceive: minReceive.toString() }, now);
    this.appendEvent("collateral_locked", rfq.id, { partyId: takerId, assetId: ticket.sellAssetId, amount: sellAmount.toString(), purpose: "taker_sell" }, now);
    return rfq;
  }

  commit(args: { rfqId: string; makerId: string; commitment: string; receiptRef: string }): CommitRecord {
    const now = this.ledgerTime();
    const rfq = this.getRfq(args.rfqId);
    this.assertState(rfq, "commit", now);
    if (!rfq.eligibleMakerIds.includes(args.makerId)) {
      throw new LedgerError("MAKER_NOT_ELIGIBLE", "maker is not on the eligible maker list", 403);
    }
    if (rfq.commits.some((c) => c.makerId === args.makerId)) {
      throw new LedgerError("DUPLICATE", "maker already committed to this RFQ; replacement is not permitted", 409);
    }
    let commitment: bigint;
    try {
      commitment = parseCommitment(args.commitment);
    } catch {
      throw new LedgerError("VALIDATION", "malformed commitment");
    }
    // Check reservation: lock maker collateral.
    const collateral = BigInt(rfq.makerCollateral);
    this.debit(args.makerId, rfq.makerCollateralAssetId, collateral);
    const escrow: EscrowRecord = {
      id: `esc_${rfq.id}_${args.makerId}`,
      rfqId: rfq.id,
      partyId: args.makerId,
      assetId: rfq.makerCollateralAssetId,
      amount: collateral.toString(),
      purpose: "maker_collateral",
      status: "locked",
      releasedTo: null,
    };
    this.state.escrows.push(escrow);
    const record: CommitRecord = {
      id: `cmt_${rfq.id}_${args.makerId}`,
      makerId: args.makerId,
      commitment: "0x" + commitment.toString(16).padStart(64, "0"),
      commitSequence: rfq.commits.length + 1,
      committedAt: now,
      receiptRef: args.receiptRef.slice(0, 128),
      status: "committed",
      receiveAmount: null,
      revealedAt: null,
      invalidReason: null,
      escrowId: escrow.id,
    };
    rfq.commits.push(record);
    this.appendEvent("bid_committed", rfq.id, { makerId: args.makerId, commitSequence: record.commitSequence }, now);
    this.appendEvent("collateral_locked", rfq.id, { partyId: args.makerId, assetId: rfq.makerCollateralAssetId, amount: collateral.toString(), purpose: "maker_collateral" }, now);
    return record;
  }

  reveal(args: { rfqId: string; makerId: string; receiveAmount: bigint; salt: string }): CommitRecord {
    const now = this.ledgerTime();
    const rfq = this.getRfq(args.rfqId);
    this.assertState(rfq, "reveal", now);
    const commit = rfq.commits.find((c) => c.makerId === args.makerId);
    if (!commit) throw new LedgerError("NOT_FOUND", "no commitment for this maker", 404);
    if (commit.status !== "committed") throw new LedgerError("CONFLICT", "reveal already attempted", 409);

    let salt: bigint;
    try {
      salt = parseSalt(args.salt);
    } catch {
      commit.status = "invalid_reveal";
      commit.invalidReason = "INVALID_SALT";
      this.appendEvent("bid_reveal_rejected", rfq.id, { makerId: args.makerId, reason: "INVALID_SALT" }, now);
      return commit;
    }

    const ok = verifyReveal(
      {
        networkId: this.state.network,
        contractId: this.state.contractId,
        rfqId: rfq.id,
        maker: args.makerId,
        sellAssetId: rfq.sellAssetId,
        buyAssetId: rfq.buyAssetId,
        sellAmount: BigInt(rfq.sellAmount),
        receiveAmount: args.receiveAmount,
        salt,
      },
      BigInt(commit.commitment),
    );

    if (!ok) {
      commit.status = "invalid_reveal";
      commit.invalidReason = "COMMITMENT_MISMATCH";
      this.appendEvent("bid_reveal_rejected", rfq.id, { makerId: args.makerId, reason: "COMMITMENT_MISMATCH" }, now);
      return commit;
    }

    commit.status = "revealed";
    commit.receiveAmount = args.receiveAmount.toString();
    commit.revealedAt = now;
    this.appendEvent("bid_revealed", rfq.id, { makerId: args.makerId, commitSequence: commit.commitSequence }, now);
    return commit;
  }

  finalize(rfqId: string): RfqRecord {
    const now = this.ledgerTime();
    const rfq = this.getRfq(rfqId);
    this.assertState(rfq, "finalize", now);

    const candidates = rfq.commits
      .filter((c) => c.status === "revealed" && c.receiveAmount !== null)
      .map((c) => ({
        commitId: c.id,
        commitSequence: c.commitSequence,
        makerId: c.makerId,
        receiveAmount: BigInt(c.receiveAmount as string),
        valid: true,
      }));
    const ranking = rankReveals(candidates, { minReceive: BigInt(rfq.minReceive), feeBps: rfq.feeBps });

    // Non-reveal and invalid-reveal penalties: applied before winner selection payout.
    for (const commit of rfq.commits) {
      if (commit.status === "committed" || commit.status === "invalid_reveal") {
        const reason = commit.status === "committed" ? "NON_REVEAL" : `INVALID_REVEAL:${commit.invalidReason ?? "UNKNOWN"}`;
        this.slashCollateral(rfq, commit, rfq.nonRevealPenaltyBps, reason, rfq.takerId, now);
        commit.status = "not_revealed";
        commit.invalidReason = reason;
      }
    }

    if (ranking.winner) {
      rfq.winnerCommitId = ranking.winner.commitId;
      rfq.status = "finalized";
      // Honest losers get their collateral back immediately.
      for (const commit of rfq.commits) {
        if (commit.status === "revealed" && commit.id !== ranking.winner.commitId) {
          this.releaseEscrow(commit.escrowId, commit.makerId, "released");
        }
      }
      this.appendEvent("rfq_finalized", rfq.id, { winnerCommitId: ranking.winner.commitId, validReveals: ranking.ranked.length }, now);
    } else {
      // No valid quote: expire and release taker escrow + all maker collateral.
      rfq.status = "expired";
      this.releaseEscrow(`esc_${rfq.id}_taker`, rfq.takerId, "released");
      for (const commit of rfq.commits) {
        if (commit.status === "revealed") this.releaseEscrow(commit.escrowId, commit.makerId, "released");
        else if (this.state.escrows.find((e) => e.id === commit.escrowId)?.status === "locked") {
          // Penalty was zero-bps or already applied above.
          const esc = this.state.escrows.find((e) => e.id === commit.escrowId)!;
          if (esc.status === "locked") this.releaseEscrow(commit.escrowId, commit.makerId, "released");
        }
      }
      this.appendEvent("rfq_expired", rfq.id, { reason: "NO_VALID_REVEAL" }, now);
    }
    return rfq;
  }

  private slashCollateral(rfq: RfqRecord, commit: CommitRecord, penaltyBps: number, reason: string, recipientId: string, now: number): void {
    const escrow = this.state.escrows.find((e) => e.id === commit.escrowId);
    if (!escrow || escrow.status !== "locked") return;
    const amount = BigInt(escrow.amount);
    const penalty = bpsOf(amount, penaltyBps);
    const refund = amount - penalty;
    if (penalty > 0n) {
      this.credit(recipientId, escrow.assetId, penalty);
      rfq.penaltyLedger.push({ makerId: commit.makerId, amount: penalty.toString(), reason, recipientId });
    }
    if (refund > 0n) this.credit(commit.makerId, escrow.assetId, refund);
    escrow.status = penalty > 0n ? "slashed" : "released";
    escrow.releasedTo = recipientId;
    void now;
  }

  private releaseEscrow(escrowId: string, toAccountId: string, status: EscrowRecord["status"]): void {
    const escrow = this.state.escrows.find((e) => e.id === escrowId);
    if (!escrow || escrow.status !== "locked") return;
    this.credit(toAccountId, escrow.assetId, BigInt(escrow.amount));
    escrow.status = status;
    escrow.releasedTo = toAccountId;
  }

  settle(rfqId: string): { txHash: string; ledgerSequence: number } {
    const now = this.ledgerTime();
    const rfq = this.getRfq(rfqId);
    this.assertState(rfq, "settle", now);
    const commit = rfq.commits.find((c) => c.id === rfq.winnerCommitId);
    if (!commit || commit.status !== "revealed" || commit.receiveAmount === null) {
      throw new LedgerError("INVALID_STATE", "no revealed winner to settle", 409);
    }
    const receiveAmount = BigInt(commit.receiveAmount);
    const fee = bpsOf(receiveAmount, rfq.feeBps);
    const takerNet = netReceive(receiveAmount, rfq.feeBps);

    // Oracle guard: pause settlement on stale/unavailable/deviating feed.
    const current = this.oracleSnapshot(rfq.id);
    const guard = evaluateOracleGuard({
      now,
      policy: {
        maxAgeSeconds: rfq.oracleMaxAgeSeconds,
        maxDeviationBps: rfq.oracleMaxDeviationBps,
        sellDecimals: 7,
        buyDecimals: 7,
      },
      creationSnapshot: rfq.creationOracle,
      currentSnapshot: current,
      sellAmount: BigInt(rfq.sellAmount),
      winnerNetReceive: takerNet,
    });
    if (!guard.ok) {
      this.appendEvent("oracle_paused", rfq.id, { reason: guard.code }, now);
      throw new LedgerError(guard.code, guard.message, 409);
    }

    // ---- ATOMIC VALIDATION (no state mutated before all checks pass) ----
    const winnerBuy = this.balanceOf(commit.makerId, rfq.buyAssetId);
    if (winnerBuy < receiveAmount) {
      throw new LedgerError("INSUFFICIENT_BALANCE", "winning maker lacks buy asset to settle", 409);
    }
    const takerEscrow = this.state.escrows.find((e) => e.id === `esc_${rfq.id}_taker`);
    if (!takerEscrow || takerEscrow.status !== "locked") {
      throw new LedgerError("CONFLICT", "taker sell escrow is not locked", 409);
    }
    const winnerCollateral = this.state.escrows.find((e) => e.id === commit.escrowId);
    if (!winnerCollateral || winnerCollateral.status !== "locked") {
      throw new LedgerError("CONFLICT", "winner collateral is not locked", 409);
    }

    // ---- ATOMIC MUTATION ----
    this.debit(commit.makerId, rfq.buyAssetId, receiveAmount);
    this.credit(rfq.takerId, rfq.buyAssetId, takerNet);
    if (fee > 0n) this.credit("protocol:fees", rfq.buyAssetId, fee);
    // Sell leg: escrowed taker sell asset goes to the winner maker.
    this.releaseEscrow(takerEscrow.id, commit.makerId, "settled");
    // Winner collateral returned.
    this.releaseEscrow(winnerCollateral.id, commit.makerId, "released");

    const event = this.appendEvent(
      "rfq_settled",
      rfq.id,
      {
        winnerId: commit.makerId,
        receiveAmount: receiveAmount.toString(),
        fee: fee.toString(),
        netReceive: takerNet.toString(),
      },
      now,
    );
    rfq.status = "settled";
    rfq.settlement = {
      txHash: event.txHash,
      ledgerSequence: event.ledgerSequence,
      settledAt: now,
      receiveAmount: receiveAmount.toString(),
      fee: fee.toString(),
      netReceive: takerNet.toString(),
      referencePrice: current ? current.price : rfq.creationOracle.price,
    };
    rfq.closedAt = now;
    return { txHash: event.txHash, ledgerSequence: event.ledgerSequence };
  }

  /** Winner failed to settle inside the grace window. */
  markDefault(rfqId: string): RfqRecord {
    const now = this.ledgerTime();
    const rfq = this.getRfq(rfqId);
    this.assertState(rfq, "mark_default", now);
    const commit = rfq.commits.find((c) => c.id === rfq.winnerCommitId);
    if (!commit) throw new LedgerError("INVALID_STATE", "no winner", 409);
    this.slashCollateral(rfq, commit, rfq.winnerDefaultPenaltyBps, "WINNER_DEFAULT", rfq.takerId, now);
    this.releaseEscrow(`esc_${rfq.id}_taker`, rfq.takerId, "released");
    this.appendEvent("rfq_defaulted", rfq.id, { winnerId: commit.makerId }, now);
    rfq.status = "refundable";
    return rfq;
  }

  expire(rfqId: string): RfqRecord {
    const now = this.ledgerTime();
    const rfq = this.getRfq(rfqId);
    this.assertState(rfq, "expire", now);
    // Return taker sell and all locked maker collateral (with non-reveal penalties).
    for (const commit of rfq.commits) {
      if (commit.status === "committed" || commit.status === "invalid_reveal") {
        const reason = commit.status === "committed" ? "NON_REVEAL" : `INVALID_REVEAL:${commit.invalidReason ?? "UNKNOWN"}`;
        this.slashCollateral(rfq, commit, rfq.nonRevealPenaltyBps, reason, rfq.takerId, now);
        commit.status = "not_revealed";
      } else if (commit.status === "revealed") {
        this.releaseEscrow(commit.escrowId, commit.makerId, "released");
      }
    }
    this.releaseEscrow(`esc_${rfq.id}_taker`, rfq.takerId, "released");
    rfq.status = "expired";
    this.appendEvent("rfq_expired", rfq.id, { reason: "DEADLINE" }, now);
    return rfq;
  }

  cancel(rfqId: string, reason: string): RfqRecord {
    const now = this.ledgerTime();
    const rfq = this.getRfq(rfqId);
    this.assertState(rfq, "cancel", now);
    if (rfq.commits.length > 0) throw new LedgerError("CONFLICT", "cannot cancel after commitments exist", 409);
    this.releaseEscrow(`esc_${rfq.id}_taker`, rfq.takerId, "released");
    rfq.status = "expired";
    rfq.cancelReason = reason;
    this.appendEvent("rfq_expired", rfq.id, { reason: `CANCELLED:${reason}` }, now);
    return rfq;
  }

  refund(rfqId: string): RfqRecord {
    const now = this.ledgerTime();
    const rfq = this.getRfq(rfqId);
    this.assertState(rfq, "refund", now);
    // Defensive: release any still-locked escrows to the party who funded them.
    for (const escrow of this.state.escrows.filter((e) => e.rfqId === rfq.id && e.status === "locked")) {
      this.releaseEscrow(escrow.id, escrow.partyId, "released");
    }
    rfq.status = "closed";
    rfq.closedAt = now;
    this.appendEvent("rfq_refunded", rfq.id, { status: "closed" }, now);
    return rfq;
  }

  private assertState(rfq: RfqRecord, action: Parameters<typeof canPerform>[1], now: number): void {
    if (!canPerform(rfq as unknown as Parameters<typeof canPerform>[0], action, now)) {
      const phase = derivePhase(rfq, now);
      throw new LedgerError(
        "INVALID_STATE",
        `action ${action} not permitted (status=${rfq.status}, phase=${phase})`,
        409,
      );
    }
  }
}

export function domainToLedgerError(err: unknown): LedgerError {
  if (err instanceof LedgerError) return err;
  if (err instanceof DomainError) return new LedgerError(err.code, err.message, err.status);
  return new LedgerError("INTERNAL", err instanceof Error ? err.message : "unexpected error", 500);
}
