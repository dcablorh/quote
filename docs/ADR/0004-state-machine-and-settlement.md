# Rules for steps, time limits, rounding and settlement

Status: agreed and followed by both the website demo and the Stellar program.

## Steps, decided by the ledger clock (whole seconds)

| Time | Before a winner is picked | After a winner is picked |
| --- | --- | --- |
| before sealing ends | SEALING | — |
| sealing end to opening end | OPENING | — |
| opening end to grace end | PICK WINNER | SETTLE |
| after grace end | EXPIRED (refund) | EXPIRED (default and refund) |

Checked edge cases: sealing works one second before the end and fails at the
end; opening starts exactly at the end of sealing; settlement works one second
before grace ends and fails at the grace end.

## How a request moves
- Open → winner picked (at least one valid offer) → settled, or refundable if
  the winner fails to pay → closed.
- Open → expired (no valid offers, or grace ran out, or cancelled before any
  offer) → closed.

## Rounding (always down)
- All amounts are whole base units (7 decimals).
- Fee = `floor(receive × feeBps ÷ 10000)`.
- Penalties = `floor(deposit × penaltyBps ÷ 10000)`.
- What the business ends up with = `receive − fee`.
- Expected amount from the reference price =
  `floor(sellAmount × price ÷ 10^decimals)`.
- Price improvement in basis points =
  `(net − reference) × 10000 ÷ reference`, with any fraction dropped.
- All maths stays inside a signed 128-bit whole number. Anything over or under
  raises an error instead of silently wrapping.

## How the winner is chosen
1. Keep offers whose secret matches the seal and whose receive amount is at
   least the promised minimum.
2. Sort by what the business actually receives, highest first.
3. If tied, the offer sealed earliest wins; if still tied, the dealer's ID
   decides alphabetically.
4. The order in which offers are opened never changes the result.

## Deposits and refunds
- Sealing locks the dealer's deposit.
- If a dealer does not open an offer, or opens it wrongly, the published
  percentage of their deposit goes to the business and the rest back to the
  dealer.
- Honest dealers who lose get their full deposit back when the winner is
  picked.
- The winner's deposit is returned when the trade settles. If the winner fails
  to settle, the published default percentage goes to the business and the
  rest back to the dealer. The business's locked money is returned.
- Refund and close returns any money still locked to whoever put it in, then
  marks the request closed.

## Reference price check
Before settlement, the price must exist, must not be from the future, must be
no older than the allowed age, and must not be further than the allowed
percentage from the agreed amount. If the check fails, nothing moves and
settlement pauses. After the grace period, the default and refund path stays
available.
