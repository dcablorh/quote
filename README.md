# SealQuote

Sealed-bid RFQ and atomic two-leg settlement for fixed-size asset exchanges on Stellar. A treasury locks a sell asset, eligible makers commit sealed quotes, reveal after close, the best eligible quote wins deterministically, and both legs settle atomically.

> **Current release status:** working P0 vertical slice on a **local-sim** ledger. The header and pages label every screen `LOCAL-SIM · simulated`. The Soroban contract source is written but **not compiled or tested** (no Rust toolchain in the authoring environment) and **no Stellar testnet deployment or transaction exists**. See `docs/BUILD_STATUS.md` for the requirement ledger.

## What works today

- Fixed-sell RFQ ticket with validation, risk-limit enforcement, reserve/fee preview and frozen terms.
- Poseidon (BN254) commit-reveal with domain separation over network, contract, RFQ, maker, assets, amounts and a 31-byte client-side salt.
- Maker desk: client-side salt generation, poseidon commitment, local receipt with backup download and reveal warning.
- Ledger-time windows (commit / reveal / grace), deterministic winner ranking, minimum receive and tie-break.
- Escrow accounting, non-reveal and winner-default penalties, atomic settlement with rollback, refunds.
- Oracle guard: stale/missing/deviating reference feed pauses settlement without moving funds.
- Terminal, maker desk, collateral, risk, analytics, settings and developers pages; dark default and light theme.
- Authenticated JSON API with role permissions, audit log, idempotent RFQ creation and cursor events.
- Worker reconciliation job.

## Stack

pnpm workspaces + TypeScript 5.9, Next.js 16.5 (App Router) + React 19, Tailwind CSS 4 with CSS variables, Zod 4, Vitest 5, poseidon-lite 0.3, @noble/hashes 2, @stellar/stellar-sdk 17.5 (pinned, not yet used by a live adapter), Rust Soroban contract source (`soroban-sdk 30.0.0`), PostgreSQL migration SQL, Docker Compose for Postgres. Decisions: `docs/ADR/`.

## Clean-clone setup

Requirements: Node >= 22 (tested on 26.15.1), pnpm 10 (or use `npx pnpm@10.26.0`).

```bash
git clone https://github.com/dcablorh/quote.git sealquote
cd sealquote
npx pnpm@10.26.0 install
npx pnpm@10.26.0 --filter @sealquote/web build
npx pnpm@10.26.0 --filter @sealquote/web start     # http://localhost:3100
```

Optional environment: copy `.env.example` to `.env` (no real secrets are needed for local-sim). Data is stored in `apps/web/.data/store.json`; delete it or run `node scripts/seed.mjs` to reseed.

Select a member from the top bar to act as treasury trader, risk officer, approver, admin or one of three makers. With no cookie the app renders as the seeded treasury trader; this is demo directory auth, not production authentication.

## Tests

```bash
npx pnpm@10.26.0 --filter @sealquote/domain test    # 30 tests: money, commitment, ranking, state, oracle, economics
npx pnpm@10.26.0 --filter @sealquote/stellar test   # 18 tests: escrow, commit-reveal, settlement, penalties, oracle, conservation
npx pnpm@10.26.0 --filter @sealquote/worker test    # reconciliation invariants
npx pnpm@10.26.0 -r --if-present typecheck
node scripts/lint.mjs                               # secret scan + typecheck
# with the web server running on :3100:
npx pnpm@10.26.0 --filter @sealquote/e2e test       # 12 API end-to-end tests
node scripts/smoke.mjs
node scripts/contract-test.mjs                      # blocked without cargo
node scripts/testnet-deploy.mjs                     # fails closed
```

Latest verified results are recorded in `docs/BUILD_STATUS.md`.

## Repository map

```
apps/web          Next.js app: terminal, RFQ ticket, maker desk, collateral, risk, analytics, settings, developers, /api
apps/worker       reconciliation job (ledger event/escrow invariants, exception queue)
packages/domain   schemas, integer money, state machine, Poseidon commitment, ranking, oracle guard, permissions
packages/stellar  ledger types + LocalLedger (local-sim adapter)
packages/ui       design tokens and components
contracts/sealquote  Rust Soroban reference contract (uncompiled)
tests/e2e         API end-to-end tests
scripts           lint, smoke, seed, contract-test, testnet-deploy
docs              BUILD_STATUS, ADRs, ARCHITECTURE, COMPATIBILITY, STELLAR_2026, TRUST_MODEL, RUNBOOK, DEMO
```

## Architecture (short)

```
Browser ── /api/* route handlers ── service layer (authz, Zod, audit, idempotency)
                                        ├── packages/domain (pure rules)
                                        ├── packages/stellar LocalLedger (escrow, windows, atomic settlement, events)
                                        └── .data/store.json (file-backed store)
apps/worker ── reads store, checks invariants
```

Full diagram and data model: `docs/ARCHITECTURE.md`.

## Design direction

Restrained dark trading workstation: canvas `#101722`, surface `#172232`, ink `#EDF2FA`, accent `#80A8FF`, muted `#A5B2C6`, border `#2C3B50`; green/red reserved for outcomes. 232px sidebar, compact top bar, 1440px max width, 12px card radius, 44px touch targets, tabular numerals for money, UTC deadlines, visible network and oracle labels, reduced-motion support.

## Contract IDs and network

- Network: `local-sim` (simulated ledger; no Stellar transactions are submitted).
- Ledger/contract identifier: `local-sim:sealquote-core`.
- Testnet contract ID: none — deployment blocked (see `docs/RUNBOOK.md` and `docs/STELLAR_2026.md`).

## Protocol feature panel

`/developers` shows Poseidon commitments (implemented local-sim), CAP-82 checked arithmetic (implemented off-chain), and blocked items: contract compilation/testnet deploy, CAP-88 millisecond timestamps, CAP-71 delegation, CAP-87 ML-DSA. Details: `docs/STELLAR_2026.md`.

## Demo and evidence

- Demo script: `docs/DEMO.md`.
- Requirement ledger and verified commands: `docs/BUILD_STATUS.md`.
- Screenshot evidence (local-sim terminal): `.freepi/screenshots/terminal-desktop-*.png` (repo-local, may be gitignored).

## Known limitations

- Local-sim only; no testnet transaction evidence.
- Soroban contract is uncompiled source; `finalize` winner loop is incomplete.
- On-chain commitment arity differs from the TS Poseidon10 construction (see `docs/COMPATIBILITY.md`).
- Demo authentication (seeded members + httpOnly SameSite=Strict cookie); no rate limiting, CSRF token, or outbound signed webhooks.
- localStorage salt storage is not encrypted; download the backup.
- PostgreSQL migration and Docker Compose are provided but not executed; runtime uses a JSON file store.
- Playwright browser tests and automated accessibility audit have not been run.
- No independent security or legal review; no live trading or real funds.
