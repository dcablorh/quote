# Handoff — continue SealQuote from here

Date: 2026-12-24
Repo: https://github.com/dcablorh/quote (branch `main`, latest commit `de4b910`)
Status source of truth: `docs/BUILD_STATUS.md`

## 1. What is already done and verified

- P0 vertical slice runs on a **local-sim** ledger (visibly labelled "LOCAL-SIM · simulated"): RFQ ticket, escrows, Poseidon commit-reveal (client-side salt), deterministic winner selection, atomic settlement, non-reveal/default penalties, refunds, oracle guard, audit log, risk limits, analytics, worker reconciliation.
- Verified with: 30 domain tests, 18 ledger tests, 4 worker tests, 12 API end-to-end tests, full typecheck, `next build`, smoke script, lint secret scan, and a 1440px screenshot review.
- Commands:
  ```
  npx pnpm@10.26.0 install
  npx pnpm@10.26.0 --filter @sealquote/web build
  npx pnpm@10.26.0 --filter @sealquote/web start     # :3100
  npx pnpm@10.26.0 --filter @sealquote/e2e test       # server must be running
  npx pnpm@10.26.0 --filter @sealquote/domain test
  npx pnpm@10.26.0 --filter @sealquote/stellar test
  npx pnpm@10.26.0 --filter @sealquote/worker test
  node scripts/lint.mjs
  node scripts/smoke.mjs
  ```

## 2. Tools installed on the previous machine (not in repo)

- Rust via rustup: `C:\Users\dcabl\.cargo\bin` (rustup, cargo, rustc present). The `wasm32v1-none` target add was started.
- Stellar CLI 30.1.0: `C:\Users\dcabl\tools\stellar\stellar.exe`
- rustup-init + stellar archive: `C:\Users\dcabl\tools\`
- Use Git Bash with: `export PATH="/c/Users/dcabl/.cargo/bin:/c/Users/dcabl/tools/stellar:$PATH"`

## 3. Immediate next work (in order)

### A. Fix Rust toolchain and compile/test the contract
The default toolchain was still `1.88.0`; `soroban-sdk 30.1.0` needs >= 1.91.0 and `soroban-poseidon 30.0.0` needs >= 1.92.0.
The `rustup default stable` command was slow/timed out while downloading — rerun it.
```
export PATH="/c/Users/dcabl/.cargo/bin:$PATH"
rustup default stable          # must be >= 1.92 (stable at handoff was 1.101.0)
rustup target add wasm32v1-none
cd contracts/sealquote
cargo test
cargo build --target wasm32v1-none --release
```
Known contract gaps to fix before tests can pass:
- `finalize` entrypoint currently returns `InvalidState`; implement winner selection over stored bids. Soroban storage cannot iterate maps, so store a `Vec<Address>` of makers per RFQ (`DataKey::Makers(u64)`) or per-maker bid index, then loop, filter revealed/valid/>= min_receive, sort by (receive desc, sequence asc, maker field), and apply non-reveal penalties.
- Add `expire`/`refund` entrypoints matching the TS state machine (open past grace → expire + penalties; refundable → release escrow, close).
- Add real Rust tests: three bids, altered reveal, tie-break, deadline boundaries, stale oracle, insufficient balance, answer to repeat settle, refund conservation.
- Update `docs/BUILD_STATUS.md` and `docs/STELLAR_2026.md` with actual results.

### B. Reconcile commitment arity (blocking on-chain verify)
TS uses `poseidon-lite` `poseidon10` (circomlib, 10 inputs). `stellar/rs-soroban-poseidon` v30 supports:
- Poseidon v1: max 5 inputs (T 2..6)
- Poseidon2: arbitrary length at T=4 (Noir-compatible)
The Rust contract uses `poseidon2_hash::<4, Bn254Fr>`; the TS side has no matching poseidon2.
Pick one and align both sides + test vector in `docs/COMPATIBILITY.md`:
1. Move JS to a Noir-compatible Poseidon2 lib (candidate on npm: `@zkpassport/poseidon2` 0.6.2 — verify it matches soroban-poseidon Poseidon2 T=4 on the same inputs), or
2. Chunk the 10 fields with Poseidon (<=5 inputs) using a documented two-level scheme in both TS and Rust.
Then add a cross-language test vector (same inputs → same hash on both sides).

### C. Testnet deployment and real evidence
`node scripts/testnet-deploy.mjs` intentionally fails closed until:
1. Contract compiled to wasm at `contracts/sealquote/target/wasm32v1-none/release/sealquote.wasm`
2. A testnet deployer key in `STELLAR_DEPLOYER_SECRET` (generate with `stellar keys generate`, fund via friendbot; never commit it)
3. A `soroban` adapter in `packages/stellar` (contract client bindings, real token contracts, SAC assets, RPC submission, polling until ledger confirmation, store tx hash + ledger seq + event index).
4. Replace the local-sim runtime for `/api/*` mutations or add a network switch; keep `LOCAL-SIM` label for simulated mode.
Record in `docs/STELLAR_2026.md`: contract ID, network, reproducible tx hashes, measured fees/resources, successful and rejected txs. Do not deploy mainnet.

### D. Remaining P0/P1 gaps
- Playwright browser tests (`npx playwright install chromium`, `tests/e2e` UI spec): 3 separate maker sessions, reveal flow through UI, expiry/refund, mobile 360/768 screenshots.
- Accessibility pass: axe scan, keyboard traversal, contrast check.
- PostgreSQL runtime wiring: migration exists (`apps/web/db/migrations/0001_init.sql`, `docker-compose.yml`); implement a repository channel in the service layer and run migrations (Docker/Postgres were not installed).
- Rate limiting, CSRF token, signed webhook delivery with HMAC (`/api/webhooks` currently only stores subscriptions), trade confirmation export (CSV).
- Risk emergency pause control and approval thresholds (SE-11 partial).
- Worker: real RPC cursor ingestion instead of reading the local store.
- P1 protocol items: CAP-71 delegated maker authorization, CAP-87 ML-DSA mandates, CAP-88 millisecond timestamps (currently blocked/not implemented — keep honest labels).

## 4. Do not do
- Do not push secrets or `.env`; never commit `STELLAR_DEPLOYER_SECRET`.
- Do not deploy mainnet.
- Do not claim testnet or on-chain support until there are real transaction hashes recorded in `docs/STELLAR_2026.md`.
- Keep the "fixture — not live" oracle label until a real reference feed is integrated.

## 5. Files to read first
- `docs/BUILD_STATUS.md` — requirement ledger with evidence and gaps
- `docs/COMPATIBILITY.md` — verified versions and open protocol items
- `docs/ADR/0002-commitment-scheme.md` — commitment arity issue
- `docs/ADR/0004-state-machine-and-settlement.md` — rules the contract must mirror
- `contracts/sealquote/src/lib.rs` — uncompiled contract source
- `packages/domain/src/index.ts`, `packages/stellar/src/local-ledger.ts` — reference implementation of the rules
- `apps/web/src/server/service.ts` — API/service layer
