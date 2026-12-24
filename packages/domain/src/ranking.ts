import { netReceive } from "./economics";

export interface RevealCandidate {
  commitId: string;
  commitSequence: number;
  makerId: string;
  receiveAmount: bigint;
  valid: boolean;
  invalidReason?: string;
}

export interface RankedReveal extends RevealCandidate {
  netReceive: bigint;
  rank: number;
}

export interface RankingResult {
  ranked: RankedReveal[];
  winner: RankedReveal | null;
  rejected: RevealCandidate[];
}

/**
 * Deterministic winner selection.
 *  - Filter to valid reveals meeting the RFQ minimum receive.
 *  - Rank by maximum net receive (after disclosed fee).
 *  - Tie break: earliest commit sequence, then lexicographic maker id.
 *  - Reveal order is never an input.
 */
export function rankReveals(
  reveals: RevealCandidate[],
  opts: { minReceive: bigint; feeBps: number },
): RankingResult {
  const rejected: RevealCandidate[] = [];
  const eligible: RevealCandidate[] = [];

  for (const r of reveals) {
    if (!r.valid) {
      rejected.push(r);
    } else if (r.receiveAmount < opts.minReceive) {
      rejected.push({ ...r, valid: false, invalidReason: "BELOW_MIN_RECEIVE" });
    } else {
      eligible.push(r);
    }
  }

  eligible.sort((a, b) => {
    const netA = netReceive(a.receiveAmount, opts.feeBps);
    const netB = netReceive(b.receiveAmount, opts.feeBps);
    if (netA !== netB) return netA > netB ? -1 : 1;
    if (a.commitSequence !== b.commitSequence) return a.commitSequence - b.commitSequence;
    return a.makerId < b.makerId ? -1 : a.makerId > b.makerId ? 1 : 0;
  });

  const ranked: RankedReveal[] = eligible.map((r, i) => ({
    ...r,
    netReceive: netReceive(r.receiveAmount, opts.feeBps),
    rank: i + 1,
  }));

  return { ranked, winner: ranked[0] ?? null, rejected };
}
