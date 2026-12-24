# ADR 0001 — TypeScript monorepo with pnpm workspaces

Status: accepted (2026-12-24)

## Context
Build specification requires a TypeScript monorepo with `apps/web`, `apps/worker`, `packages/ui`, `packages/domain`, `packages/stellar`, `contracts/`, `docs/`, `tests/e2e/`, Next.js App Router, Zod, Vitest, PostgreSQL and Soroban contracts.

## Decision
- pnpm workspaces, pinned via `packageManager`. Commands can be run with `npx pnpm@10.26.0` where pnpm is not installed globally.
- Versions selected from npm registry at build time: next 16.5.3, react 19.3.1, typescript 5.9.3 (TS 7.1.2 is latest but Next 16 compatibility was not verified), zod 4.6.7, vitest 5.1.2, tailwindcss 4.3.5, poseidon-lite 0.3.0, @noble/hashes 2.0.1, @stellar/stellar-sdk 17.5.0.
- `packages/domain` holds pure rules (schemas, money, state machine, commitment, ranking, oracle guard, permissions).
- `packages/stellar` holds the ledger adapter interface and the `local-sim` implementation.
- `apps/web` is a modular monolith: route handlers + service layer + file-backed store.
- `apps/worker` is a standalone reconciliation job.

## Consequences
- No database is required to run the slice; PostgreSQL migration is delivered but not wired into runtime.
- A future adapter swap to Soroban testnet keeps the service layer unchanged if it consumes the `LedgerAdapter`-shaped methods.
