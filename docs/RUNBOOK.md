# Operations runbook

## Local-sim (verified)

```
npx pnpm@10.26.0 install
npx pnpm@10.26.0 --filter @sealquote/web build
npx pnpm@10.26.0 --filter @sealquote/web start      # http://localhost:3100
node scripts/smoke.mjs                                # in another shell
```

Demo members are selected in the top bar. With no cookie the app renders as the seeded treasury trader (Dana Okafor). All data lives in `.data/store.json` (relative to `apps/web` when started from that workspace).

## Reset the demo
- UI: Simulation controls → Reset demo (requires a member with settings permission such as Ada Mensah, admin).
- CLI: `node scripts/seed.mjs` then restart the web app.

## Worker reconciliation

```
cd apps/worker
npx pnpm@10.26.0 start
```

Reads the store, writes `worker-checkpoint.json`, prints a JSON report. Exits non-zero on invariant violations (duplicate events, non-integer balances, settled RFQ with locked escrow).

## Tests

```
npx pnpm@10.26.0 --filter @sealquote/domain test
npx pnpm@10.26.0 --filter @sealquote/stellar test
npx pnpm@10.26.0 --filter @sealquote/worker test
npx pnpm@10.26.0 --filter @sealquote/e2e test        # server must be running on :3100
node scripts/lint.mjs
```

## PostgreSQL (not executed here)
```
docker compose up -d db
psql "$DATABASE_URL" -f apps/web/db/migrations/0001_init.sql
```
The runtime does not yet read from PostgreSQL.

## Soroban contract (blocked in this environment)
```
# From the repository root with Rust 1.101.0, wasm32v1-none, and Stellar CLI 30.1.0
cargo test --lib --locked --manifest-path contracts/sealquote/Cargo.toml
stellar contract build --manifest-path contracts/sealquote/Cargo.toml
# Run only with an authorized and funded Testnet CLI identity named sealquote-deployer.
stellar contract deploy --network testnet --source sealquote-deployer --wasm contracts/sealquote/target/wasm32v1-none/release/sealquote.wasm
```

The deploy script remains fail-closed. After verifying a deployment, configure
SEALQUOTE_TESTNET_CONTRACT_ID with its public contract ID in the web runtime.
See [the wallet rehearsal](DEMO.md#wallet-signed-testnet-rehearsal) for required
accounts and the evidence to record.

## Incident procedures
| Symptom | Action |
| --- | --- |
| Settlement fails with `ORACLE_STALE` | Wait for a fresh snapshot (local-sim: operator updates fixture). Settlement remains available until grace ends; afterwards mark default and refund. |
| Settlement fails with `INSUFFICIENT_BALANCE` | Winner must fund the buy asset before grace ends; otherwise mark default. |
| Store corrupt | Stop the server, run `node scripts/seed.mjs`, restart. Local demo state is lost. |
| Maker cannot reveal | Confirm browser localStorage receipt or manual salt backup, reveal window, and exact committed amount. |
