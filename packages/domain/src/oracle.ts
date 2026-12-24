import { DomainError } from "./errors";
import { mulDivFloor, parseAmount, STELLAR_DECIMALS } from "./money";

export interface OracleSnapshot {
  /** Decimal string price of 1 sell unit in buy units, normalized to buy asset decimals. */
  price: string;
  decimals: number;
  source: string;
  observedAt: number;
  /** True only when the snapshot comes from a configured live feed. Fixtures are never live. */
  live: boolean;
}

export interface OraclePolicy {
  maxAgeSeconds: number;
  maxDeviationBps: number;
  sellDecimals: number;
  buyDecimals: number;
}

/** Convert a price expressed as buy-units-per-sell-unit into a rational over base units. */
export function priceToRational(price: OracleSnapshot, sellDecimals: number, buyDecimals: number): { num: bigint; den: bigint } {
  const num = parseAmount(price.price, price.decimals);
  const scale = 10n ** BigInt(sellDecimals);
  const buyScale = 10n ** BigInt(buyDecimals);
  // receiveUnits = sellUnits * price * buyScale / (10^priceDecimals * sellScale)
  return { num: num * buyScale, den: 10n ** BigInt(price.decimals) * scale };
}

export function referenceReceive(sellUnits: bigint, price: OracleSnapshot, sellDecimals: number, buyDecimals: number): bigint {
  const { num, den } = priceToRational(price, sellDecimals, buyDecimals);
  return mulDivFloor(sellUnits, num, den);
}

export function assertFresh(snapshot: OracleSnapshot, now: number, maxAgeSeconds: number): void {
  if (snapshot.observedAt > now) {
    throw new DomainError("ORACLE_STALE", "reference feed timestamp is in the future", 409);
  }
  if (now - snapshot.observedAt > maxAgeSeconds) {
    throw new DomainError("ORACLE_STALE", "reference feed is stale; settlement paused", 409);
  }
}

export function deviationBps(a: bigint, b: bigint): number {
  if (b === 0n) return 0;
  const diff = a > b ? a - b : b - a;
  return Number((diff * 10000n) / b);
}

/**
 * Guard evaluated before settlement.
 * Pauses settlement when the feed is unavailable/stale, or when the winner's
 * net receive deviates from the reference beyond the configured tolerance.
 */
export function evaluateOracleGuard(args: {
  now: number;
  policy: OraclePolicy;
  creationSnapshot: OracleSnapshot | null;
  currentSnapshot: OracleSnapshot | null;
  sellAmount: bigint;
  winnerNetReceive: bigint;
}): { ok: true } | { ok: false; code: "ORACLE_STALE" | "ORACLE_UNAVAILABLE" | "ORACLE_DEVIATION"; message: string } {
  const { now, policy, creationSnapshot, currentSnapshot, sellAmount, winnerNetReceive } = args;
  if (!currentSnapshot) {
    return { ok: false, code: "ORACLE_UNAVAILABLE", message: "no reference feed snapshot available" };
  }
  if (currentSnapshot.observedAt > now) {
    return { ok: false, code: "ORACLE_STALE", message: "reference feed timestamp is in the future" };
  }
  if (now - currentSnapshot.observedAt > policy.maxAgeSeconds) {
    return { ok: false, code: "ORACLE_STALE", message: "reference feed is stale; settlement paused" };
  }
  if (!creationSnapshot) {
    return { ok: false, code: "ORACLE_UNAVAILABLE", message: "no creation snapshot recorded" };
  }
  const refNow = referenceReceive(sellAmount, currentSnapshot, policy.sellDecimals, policy.buyDecimals);
  const dev = deviationBps(winnerNetReceive, refNow);
  if (dev > policy.maxDeviationBps) {
    return {
      ok: false,
      code: "ORACLE_DEVIATION",
      message: `winner quote deviates ${dev} bps from reference (limit ${policy.maxDeviationBps} bps)`,
    };
  }
  return { ok: true };
}

export const DEFAULT_DECIMALS = STELLAR_DECIMALS;
