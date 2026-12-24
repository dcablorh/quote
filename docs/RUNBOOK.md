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
# Requires Rust + wasm32 target
cargo install --locked stellar-cli        # target CLI 30.0.1
cd contracts/sealquote
cargo test
cargo build --target wasm32v1-none --release
# Deploy only with an explicit authorized testnet key:
stellar contract deploy --network testnet --source "$STELLAR_DEPLOYER_SECRET" --wasm target/wasm32v1-none/release/sealquote.wasm
```
`node scripts/testnet-deploy.mjs` fails closed and lists missing prerequisites.

## Incident procedures
| Symptom | Action |
| --- | --- |
| Settlement fails with `ORACLE_STALE` | Wait for a fresh snapshot (local-sim: operator updates fixture). Settlement remains available until grace ends; afterwards mark default and refund. |
| Settlement fails with `INSUFFICIENT_BALANCE` | Winner must fund the buy asset before grace ends; otherwise mark default. |
| Store corrupt | Stop the server, run `node scripts/seed.mjs`, restart. Local demo state is lost. |
| Maker cannot reveal | Confirm browser localStorage receipt or manual salt backup, reveal window, and exact committed amount. |
