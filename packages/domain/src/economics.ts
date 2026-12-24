import { bpsOf, checkedSub, mulDivFloor } from "./money";

/** Execution fee charged to the taker on the buy leg (disclosed before opening). */
export function executionFee(receiveAmount: bigint, feeBps: number): bigint {
  return bpsOf(receiveAmount, feeBps);
}

export function netReceive(receiveAmount: bigint, feeBps: number): bigint {
  return checkedSub(receiveAmount, executionFee(receiveAmount, feeBps));
}

/** Price improvement in bps versus reference. Direction-aware: taker sells sell, buys buy. */
export function improvementBps(netReceiveAmount: bigint, sellAmount: bigint, referencePriceNum: bigint, referencePriceDen: bigint): number {
  // reference receive = sellAmount * referencePrice
  if (referencePriceDen === 0n || referencePriceNum === 0n) return 0;
  const refReceive = mulDivFloor(sellAmount, referencePriceNum, referencePriceDen);
  if (refReceive === 0n) return 0;
  // improvement = (net - ref) / ref * 10000, floored to integer bps using bigint math
  const diff = (netReceiveAmount - refReceive) * 10000n;
  return Number(diff / refReceive);
}

export interface PenaltyPolicy {
  nonRevealPenaltyBps: number;
  winnerDefaultPenaltyBps: number;
}

/** Penalty for a maker who committed but never revealed (taken from maker collateral). */
export function nonRevealPenalty(collateral: bigint, policy: PenaltyPolicy): bigint {
  return bpsOf(collateral, policy.nonRevealPenaltyBps);
}

/** Penalty for the winning maker who fails to settle within the grace window. */
export function winnerDefaultPenalty(collateral: bigint, policy: PenaltyPolicy): bigint {
  return bpsOf(collateral, policy.winnerDefaultPenaltyBps);
}

export const MAX_MAKERS = 10;
