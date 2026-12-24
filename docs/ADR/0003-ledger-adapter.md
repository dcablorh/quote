# ADR 0003 — Ledger adapter and local-sim mode

Status: accepted

## Context
The authoring environment has no Rust toolchain, Stellar CLI, funded testnet keys or Docker. The vertical slice must still be runnable, testable and honest about what is simulated.

## Decision
- `packages/stellar` defines the ledger types and a `LocalLedger` that enforces the same state machine, escrow accounting, penalties, oracle guard and atomic settlement as the planned contract.
- Every surface labels the network. The header shows `LOCAL-SIM · simulated` and the developers page states that no Stellar transaction has been submitted.
- Ledger time is injectable. In local-sim the UI exposes simulation controls (+60s, +3m, reset) that offset only the local ledger clock.
- Transaction hashes are SHA-256 of canonical event data and ledger sequences are monotonic counters starting at 1000. They are ledger evidence inside local-sim, not Stellar hashes.
- Settlement transfer semantics are atomic in-process: validation precedes every mutation.

## Consequences
- Testnet evidence is absent and recorded as blocked.
- Swapping in a Soroban adapter requires implementing the same method signatures plus an RPC indexer cursor.
