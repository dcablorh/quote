# Why there is a pretend ledger

Status: agreed. The real test network deployment is described in
[`../STELLAR_2026.md`](../STELLAR_2026.md).

## The situation
You cannot try a five-person auction in a browser without five wallets and
funded test accounts. We still want judges and new users to see the whole
flow in a minute.

## The choice
- `packages/stellar` has a pretend ledger (`LocalLedger`) that follows the
  same rules as the Stellar program: steps, locked money, penalties, price
  check and all-or-nothing settlement.
- Every screen shows a `LOCAL-SIM · simulated` badge when it is used, plus
  simple clock buttons (+60 seconds, +3 minutes, reset) so you can move a
  request through its stages.
- In the pretend ledger, "hashes" are made locally and ledger numbers start at
  1000. They are demo receipts, not Stellar transactions, and are labelled so.
- All money checks happen before anything changes, so a failed trade leaves
  balances exactly as they were.

## What this means
- The real Stellar program and its test network run are recorded separately,
  with real transaction hashes, in [`../STELLAR_2026.md`](../STELLAR_2026.md).
- The website can later use the real chain by swapping the ledger part; the
  screens do not need to change.
