# How to run, fix and reset SealQuote

## Start it on your computer

```bash
pnpm install
pnpm --filter @sealquote/web build
pnpm --filter @sealquote/web start      # open http://localhost:3100
```

In another window, check that it is alive:

```bash
node scripts/smoke.mjs
```

Pick a person from the top bar to act as them. If you have not chosen anyone,
the app shows the treasury trader (Dana Okafor). Demo data lives in
`apps/web/.data/store.json`.

The browser demo uses the built-in pretend ledger and always shows a
`LOCAL-SIM · simulated` badge.

## Start over

- On screen: **Simulation controls → Reset demo**. Needs an admin such as
  Ada Mensah.
- From a terminal: `node scripts/seed.mjs`, then restart the website.

## Run the background checker

```bash
cd apps/worker
pnpm start
```

It reads the saved data, writes `worker-checkpoint.json`, and prints a report.
It exits with an error if it finds duplicate events, non-whole balances, or a
settled trade that still has money locked.

## Run all the tests

```bash
pnpm --filter @sealquote/domain test
pnpm --filter @sealquote/stellar test
pnpm --filter @sealquote/worker test
pnpm --filter @sealquote/web build
pnpm --filter @sealquote/web start       # leave running on port 3100
pnpm --filter @sealquote/e2e test        # in a second window
node scripts/lint.mjs
```

The e2e tests need a **fresh** build and server. If you change code and forget
to rebuild and restart the server, the tests can fail against the old server.

## The Stellar program

```bash
cd contracts/sealquote
cargo +stable test --lib --locked --offline
stellar contract build
```

Use `cargo +stable` so the Rust toolchain is new enough (1.91 or newer). The
built file lands at
`contracts/sealquote/target/wasm32v1-none/release/sealquote.wasm`.

Deploying needs a funded test network identity, and the deploy script in this
repo refuses to run unless you set that up on purpose:

```bash
node scripts/testnet-deploy.mjs
```

After deploying, set `SEALQUOTE_TESTNET_CONTRACT_ID` to the new program ID for
the website. The wallet walkthrough is in [`DEMO.md`](DEMO.md).

## Database (not used by the running app yet)

```bash
docker compose up -d db
psql "$DATABASE_URL" -f apps/web/db/migrations/0001_init.sql
```

The app still reads and writes its JSON file. This is here for later.

## When something goes wrong

| What you see | What to do |
| --- | --- |
| Settlement refuses with "price too old" (`ORACLE_STALE`) | Wait for a fresh price. In the browser demo, update the sample price. Money stays put until the grace window ends, then the default path refunds it. |
| Settlement refuses with "not enough money" (`INSUFFICIENT_BALANCE`) | The winner must add the buy asset before the grace window ends, or the trade goes to default. |
| Saved data is broken | Stop the site, run `node scripts/seed.mjs`, start it again. Demo data is lost, which is fine for a demo. |
| A dealer cannot open their seal | Check their saved backup in the browser, make sure the opening window is still open, and check they typed the exact amount they sealed. |
| The e2e tests fail strangely | Rebuild and restart the website, then run them again. A leftover old server on port 3100 is the usual cause. |
