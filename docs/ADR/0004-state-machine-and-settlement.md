# ADR 0004 — State machine, deadlines, rounding and settlement

Status: accepted

## Phases (derived from ledger close time in seconds)
| Ledger time | Open RFQ | Finalized RFQ |
| --- | --- | --- |
| `t < commit_end` | COMMIT | — |
| `commit_end ≤ t < reveal_end` | REVEAL | — |
| `reveal_end ≤ t < grace_end` | GRACE (finalize) | GRACE (settle) |
| `t ≥ grace_end` | EXPIRED (expire) | EXPIRED (mark default) |

Boundary tests: commit permitted at `commit_end - 1`, rejected at `commit_end`; reveal opens exactly at `commit_end`; settle permitted until `grace_end - 1`, rejected at `grace_end`.

## Status transitions
`open` → `finalized` (valid reveals) → `settled` | `refundable` (winner default) → `closed`
`open` → `expired` (no valid reveals at finalize, or expire after grace, or cancel before first commit) → `closed`

## Rounding
- All amounts are integer base units (7 decimals).
- Execution fee = `floor(receive * feeBps / 10000)`.
- Penalties = `floor(collateral * penaltyBps / 10000)`.
- Taker net receive = `receive - fee`.
- Reference receive = `floor(sellAmount * price / 10^decimals)`.
- Improvement bps = truncating integer division of `(net - reference) * 10000 / reference`.
- Arithmetic is bounded to signed i128; overflow/underflow throws `MoneyError`.

## Winner selection
1. Filter reveals that verified against the commitment and are `>= minReceive`.
2. Sort by net receive descending.
3. Tie break: lowest commit sequence, then lexicographic maker ID.
4. Reveal order is never an input.

## Penalties and refunds
- Commit → collateral locked in escrow.
- Invalid or missing reveal: `nonRevealPenaltyBps` of collateral goes to the taker; the remainder returns to the maker.
- Honest non-winning reveals: collateral returned at finalize.
- Winner collateral is returned at settlement; on default after grace `winnerDefaultPenaltyBps` is paid to the taker and the remainder is returned to the maker. Taker sell escrow is refunded.
- Refund/close releases any still-locked escrow to the party that funded it, then marks the RFQ closed.

## Oracle guard
Before settlement the current snapshot is checked: must exist, `observedAt <= now`, `now - observedAt <= oracleMaxAgeSeconds`, and `|net - reference| / reference <= oracleMaxDeviationBps`. Failing the guard pauses settlement with no state change; after the grace window the default path and refunds remain available.
