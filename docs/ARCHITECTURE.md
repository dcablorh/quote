# Architecture

```
 Browser (Next.js App Router pages + client components)
   │  session cookie (demo directory), JSON fetch
   ▼
 apps/web  ── route handlers (/api/*) ── service layer (authz, validation, audit, idempotency)
   │                                          │
   │                                          ├─ packages/domain  (schemas, money, commitment, ranking, oracle, permissions, state)
   │                                          ├─ packages/stellar (LocalLedger: state machine, escrow, events, oracle snapshot)
   │                                          └─ file-backed store (.data/store.json)
   ▼
 apps/worker  (reconciliation job: invariants, duplicates, exception queue)
 packages/ui  (tokens-driven components, no business logic)
 contracts/sealquote (Soroban Rust reference implementation — uncompiled)
 docs/        (ADRs, status ledger, compatibility, trust model, runbook)
 tests/e2e    (API end-to-end against a running server)
```

## Request path
1. `currentActor()` reads the `sq_session` cookie and resolves a seeded member. API routes require a member (401 otherwise).
2. The service layer checks the role permission (`packages/domain/src/permissions.ts`), tenant visibility and input schemas before calling the ledger.
3. `LocalLedger` enforces status, ledger-time windows, escrow, commitment verification and atomic settlement. It appends signed-by-hash ledger events with monotonic sequences.
4. State is written atomically via temp file rename. The worker reconciles the store against invariants.

## Data model

| Entity | Where | Notes |
| --- | --- | --- |
| organization, member | store | seeded; admin/trader/risk/approver/maker roles |
| counterparty | store | per organization, approved/pending |
| riskLimit | store | per org + asset, checked at RFQ creation |
| rfq | ledger.rfqs | immutable terms after open, deadlines, status, winner, settlement |
| commitment | rfq.commits | commitment hex, commit sequence, status, revealed amount (never before reveal) |
| collateral escrow | ledger.escrows | purpose, party, asset, amount, status |
| settlement | rfq.settlement | tx hash, ledger sequence, fee, net receive |
| oracle snapshot | ledger.oracle + rfq.creationOracle | fixture source labelled not live |
| ledger event | ledger.events | network, contract, tx hash, sequence, index, type, payload |
| audit event | store.audit | actor, org, action, entity, outcome, detail, timestamp |
| idempotency | store.idempotency | actor + key → stored response |

PostgreSQL DDL mirroring these entities is in `apps/web/db/migrations/0001_init.sql` (not executed in this environment).

## Trust boundaries
- Browser is untrusted; the salt never reaches the server until reveal.
- API authorization is independent of any future contract authorization.
- The local-sim ledger is trusted as the single source of phase, escrow and balances in this build.
- The worker is read-only.

See `docs/TRUST_MODEL.md` for threats and recovery.
