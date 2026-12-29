# Handoff — where things stand

Date: 2026-12-26. For whoever picks this up next.

## What works today

- **Browser demo** on the built-in pretend ledger (`local-sim`), labelled on
  screen: opening a request, deposits, sealed offers, opening offers, picking
  the winner, all-or-nothing settlement, penalties and refunds, price guard,
  audit trail, risk limits, analytics, background checker.
- **Stellar program** in `contracts/sealquote`: 5 of 5 Rust tests pass.
- **Live test network run:** the program is deployed at
  `CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ` and ran a full
  three-dealer auction through 20 confirmed transactions. Every hash, ledger
  number and fee is in [`STELLAR_2026.md`](STELLAR_2026.md).

## Checks that passed (latest pass)

- 31 domain tests, 21 ledger tests, 4 worker tests, 5 Rust tests.
- 12 API end-to-end tests against a fresh build on port 3100.
- Type check on every package, website build, secret scan.

Commands are in [`RUNBOOK.md`](RUNBOOK.md). Remember to rebuild and restart the
website before running the e2e tests, or they may hit an old server.

## Tools used on the build machine

- Node 26.15.1, pnpm 10.26.0.
- Rust with `cargo +stable` (must be 1.91 or newer; the default 1.88 is too
  old), `wasm32v1-none` target, Stellar CLI 30.1.0.
- Docker and PostgreSQL were not installed, so the database path is written
  but never run.

## Still open

- **Browser tests:** Playwright was used for screenshot checks, not stored as
  an automatic test. A browser-driven three-wallet auction is not automated.
- **Accessibility audit:** semantic markup, focus styles and reduced motion are
  in place, but no automated audit or screen-reader pass has been done.
- **Database:** without `DATABASE_URL` the app uses a JSON file. With `DATABASE_URL`, as on the hosted website, it keeps the demo in one shared Postgres database, and each change locks the saved demo so two changes at once cannot overwrite each other. The separate tables in `apps/web/db/migrations/0001_init.sql` are not used.
- **API safety:** no rate limiting, no anti-forgery token, no signed notices to
  other apps.
- **Risk screen:** emergency pause is display-only; approval thresholds are not
  built.
- **Background checker:** reads the local file, not the live chain.
- **Not built (kept honest):** delegated approvals (CAP-71), post-quantum
  approvals (CAP-87), millisecond timestamps (CAP-88), keeping saved data alive
  automatically (CAP-78), a live market price feed, trade confirmation export.
- **Test money only.** No security or legal review; do not use with real funds.

## Rules for whoever continues

- Do not commit secrets or `.env` files.
- Do not deploy to mainnet.
- Only call something "on the test network" when a real transaction hash is
  recorded.
- Keep the "sample price — not live" label until a real price feed is added.
