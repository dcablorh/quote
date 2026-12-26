# Why we chose one repository with small TypeScript packages

Status: agreed on 2026-12-24.

## Why
The project needs a website, a background checker, shared rule code, a ledger
connector, a Stellar program and tests. Keeping them in one place makes it easy
to change a rule once and test it everywhere.

## What we chose
- One repository managed with pnpm workspaces. Use `pnpm@10.26.0`.
- Versions: Next.js 16.5.3, React 19.3.1, TypeScript 5.9.3, Zod 4.6.7,
  Vitest 5.1.2, Tailwind 4.3.5, `poseidon-lite` 0.3.0, `@noble/hashes` 2.0.1,
  `@stellar/stellar-sdk` 17.5.0.
- `packages/domain`: the plain rules (money maths, sealing fingerprint, winner
  choice, price check, permissions).
- `packages/stellar`: the ledger shape, the pretend ledger, and the test
  network connector.
- `apps/web`: the website and its server routes, plus a simple file store.
- `apps/worker`: a small checker that runs on its own.

## What this means
- No database is needed to try the product. The PostgreSQL file is included but
  not used yet.
- The website's server code can later talk to the real chain by swapping the
  ledger part, without rewriting the screens.
