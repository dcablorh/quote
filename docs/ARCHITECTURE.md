# How SealQuote is put together

This page explains the parts of the project in plain words.

## The pieces

| Part | What it does |
| --- | --- |
| `apps/web` | The website people see and the server routes (`/api/*`) behind it. |
| `apps/worker` | A background checker that reads the saved records and complains if they break the rules. |
| `packages/domain` | The shared rulebook: money maths, the sealing fingerprint, winner choice, deadline phases, price check, permissions. Pure code with no screen or database. |
| `packages/stellar` | Two ledgers behind one shape: the pretend ledger used by the browser demo, and a connector to the real Stellar test network. |
| `packages/ui` | Shared screens and colours. No business rules. |
| `contracts/sealquote` | The Rust program that enforces the rules on Stellar. |
| `tests/e2e` | Tests that call the running website's API from start to finish. |

## How a click flows through the system

```
Browser
  → sends a request with a session cookie to the website
  → the server checks who you are and what you are allowed to do
  → the shared rules check the input and the trade maths
  → the ledger locks money, enforces time windows, checks seals, settles both sides or nothing
  → the result is saved to disk and an audit note is written
```

1. The server reads the `sq_session` cookie to find which demo member you are.
   With no cookie, you are shown as the treasury trader only in the browser demo.
2. The server checks your role and that you belong to the right organisation
   before doing anything.
3. The ledger refuses moves that break the rules: wrong step, wrong time,
   seal does not match, not enough money, price too old.
4. The whole result is written to the data file in one go, so a crash cannot
   leave half a trade saved. The worker re-checks the file afterwards.

The website demo uses a file on disk (`.data/store.json`) as its ledger when `DATABASE_URL` is not set. When `DATABASE_URL` is set, as on the hosted website, the same demo is kept in one shared Postgres database. The
real Stellar rules live in the Rust program and are exercised through `/testnet`
and the live deployment recorded in `docs/STELLAR_2026.md`.

## What is stored

| Thing | Where | Notes |
| --- | --- | --- |
| Organisations, people, role | saved data | admin, trader, risk, approver, dealer |
| Approved counterparties | saved data | per organisation |
| Risk limits | saved data | per organisation and asset |
| Requests (RFQs) | ledger | terms are frozen once opened |
| Sealed offers | ledger | only the fingerprint until opened; opened price only after opening |
| Locked money (escrow) | ledger | who, which asset, how much, why |
| Settlement | ledger | hash, ledger number, fee, net amount |
| Reference price | ledger | labelled as a sample, not live |
| Audit trail | saved data | who did what, when, and whether it worked |

When `DATABASE_URL` is set, the whole demo is saved as one record in the
`sealquote_state` table. The app creates this table itself. Every change runs
inside a transaction that first locks that record, so two copies of the website
changing the demo at the same time take turns and neither overwrites the other.
The record is only filled with the demo starting data when it does not exist
yet, so a restart never wipes saved work.

A more detailed PostgreSQL design with separate tables exists in
`apps/web/db/migrations/0001_init.sql`, but the running app does not use it.

## What is trusted

- The browser is not trusted. A dealer's secret code never leaves their browser
  until they open their offer.
- The website's login check and the Stellar program's own permission checks are
  separate. Neither one is allowed to do the other's job.
- The pretend ledger is trusted to say which step a request is in and how much
  money is locked, because it is the only ledger in the browser demo.
- The worker only reads; it never changes data.

More on safety and recovery: [`TRUST_MODEL.md`](TRUST_MODEL.md).
