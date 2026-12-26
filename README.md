# SealQuote

Sealed-bid, privacy-preserving institutional RFQ settlement on Stellar Soroban.

Takers post fixed-sell RFQs and escrow their sell asset; eligible market makers submit two-level BN254 Poseidon quote commitments with locked collateral; quotes stay hidden until the reveal window; a deterministic tie-break selects the winner (highest receive amount, then earliest commit sequence, then maker field — never reveal order); settlement executes both legs atomically after an oracle freshness and deviation check; non-reveals, altered reveals, and settlement defaults are slashed automatically.

## Live Demo & Testnet Verification

- **Live Web App:** [https://sealquote-one.vercel.app](https://sealquote-one.vercel.app) (Developers & Testnet verification panel: [`/developers`](https://sealquote-one.vercel.app/developers), live RPC status: [`/api/testnet`](https://sealquote-one.vercel.app/api/testnet))

The Soroban contract (`contracts/sealquote/src/lib.rs`) is compiled, tested (7/7 Rust unit tests), and deployed on **Stellar Testnet**:

- **Contract ID:** [`CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G`](https://stellar.expert/explorer/testnet/contract/CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G)
- **WASM SHA-256:** `646cb1bd87af4c7545ddaf13d6dc95d5a1ff2e97601b0b1b0cc1e47f2d2190dd` (67,931 bytes optimized)
- **Testnet SAC Tokens:** `tUSDC` (`CAZS2IQB...OBS`), `tEURC` (`CDUW7VSM...AH5`), `tCOL` (`CDKQMQIV...RJQ`)
- **Verified On-Chain Runs:** 10 confirmed Testnet transactions + 1 verified on-chain oracle-staleness rejection (`Error(Contract, #10)`) covering:
  - **RFQ #1:** `open_rfq` → 2x `commit` (TS-computed Poseidon hashes matching on-chain `compute_commitment` bit-for-bit) → valid `reveal` (`true`) + altered `reveal` (`false`) → `finalize` (winner selected, altered maker slashed 20% collateral) → stale-oracle `settle` rejected → fresh-oracle atomic `settle` with exact fee conservation.
  - **RFQ #2:** `open_rfq` → `expire` → `refund` with 100% escrow conservation.
- Full tx hashes and explorer links are recorded in `docs/STELLAR_2026.md` and rendered live at `/developers` and `GET /api/testnet`.

## Architecture & Workspace

- `contracts/sealquote/` — Soroban Rust contract (Protocol 30 baseline, `soroban-sdk 30.1.0`, `soroban-poseidon v30.0.0`).
- `packages/domain/` — Canonical two-level BN254 Poseidon commitments (`poseidon5` + `poseidon5` → `poseidon2`), checked `i128` math, state machine, deterministic ranking, oracle guard, and RBAC.
- `packages/stellar/` — `LocalLedger` simulator for instant multi-role web demos + `SorobanTestnetClient` live RPC adapter (`@stellar/stellar-sdk 17.5.0`).
- `packages/ui/` — Shared React UI primitives.
- `apps/web/` — Next.js 16 desk (`/terminal`, `/maker`, `/rfqs/new`, `/collateral`, `/risk`, `/analytics`, `/developers`, `/settings`) and HTTP API (`/api/*`, including live `/api/testnet`).
- `apps/worker/` — Reconciliation job verifying ledger state invariants.

## Quick Start

```bash
pnpm install
pnpm --filter @sealquote/domain test
pnpm --filter @sealquote/stellar test
pnpm --filter @sealquote/worker test
pnpm --filter @sealquote/web build
pnpm --filter @sealquote/web start     # http://localhost:3100
pnpm --filter @sealquote/e2e test      # run while web server is up
node scripts/lint.mjs
```

### Soroban Contract

```bash
cd contracts/sealquote
cargo test
stellar contract build
```

## Honest Disclosures & Limitations

- **Interactive web desk mode:** The multi-role web desk runs against the `local-sim` ledger adapter (visibly badged in the UI) so judges can switch between Taker, 3 Makers, Risk Officer, and Admin without needing 5 browser wallets. Live Stellar Testnet contract verification and RPC health are exposed on `/developers` and `GET /api/testnet`.
- **Reference oracle:** In `local-sim`, the reference price is a fixture visibly labelled `fixture — not live`. On-chain `settle` enforces freshness (`oracle_max_age`) and deviation (`oracle_max_dev_bps`) against caller-supplied observations; a decentralized on-chain price oracle integration is a P1 item.
- **Persistence & auth:** Runtime uses a file-backed JSON store (`/tmp/sealquote-data` on Vercel) and seeded demo sessions; the PostgreSQL migration (`apps/web/db/migrations/0001_init.sql`) and Docker Compose are provided as reference artifacts and not wired into the runtime.
- **Salt storage:** Client-side salts in the browser use `localStorage` (unencrypted) with JSON backup export.
- **P1 protocol items (explicitly unimplemented):** CAP-71 delegated authorization, CAP-87 ML-DSA mandates, CAP-88 millisecond timestamps, CAP-78 storage TTL bump policy, outbound HMAC webhook delivery, and Playwright browser tests.
- **Mainnet:** Testnet and local-sim only; not audited for production or real funds.
