# SealQuote — Build Status Ledger

Last updated: 2026-12-26
Environment: Windows, Node 26.15.1, npm 11.21.3, `npx pnpm@10.26.0`.
Contract tools: Rust 1.101.0 via stable, wasm32v1-none target, Stellar CLI 30.1.0. Docker and PostgreSQL were absent from PATH. Local Chrome was exercised using Playwright.

Legend: **implemented** = code complete and exercised by automated tests listed; **partial** = some acceptance criteria covered; **written** = source exists but not compiled/run; **blocked** = cannot verify here; **planned** = not started.

## Evidence commands actually run

| Gate | Command | Result |
| --- | --- | --- |
| Stellar Testnet RPC | getNetwork, getVersionInfo, getHealth | Protocol 30, RPC 30.0.1, healthy at ledger 6454671 |
| Soroban host unit tests | cargo +stable test --lib --locked | 5 passed: maker allowlist, authenticated prices, rollback, ten-maker finalization, refunds and Rust/TypeScript commitment parity |
| Soroban WASM | Stellar CLI 30.1.0 contract build | Built 30,365-byte WASM with eleven entrypoints |
| Domain unit tests | `npx pnpm --filter @sealquote/domain test` | 5 files, 30 tests passed |
| Ledger unit tests | `npx pnpm --filter @sealquote/stellar test` | 18 tests passed |
| Worker tests | `npx pnpm --filter @sealquote/worker test` | 4 tests passed |
| Typecheck | `npx pnpm -r --if-present typecheck` | passed (all packages) |
| Production build | `npx pnpm --filter @sealquote/web build` | compiled successfully |
| API end-to-end | `npx pnpm --filter @sealquote/e2e test` against `next start` on :3100 | 12 tests passed |
| Smoke | `node scripts/smoke.mjs` | `smoke: ok` — authenticated as mem_dana, unauth 401 verified |
| Secret scan + typecheck | `node scripts/lint.mjs` | `no secret-like values; typechecks passed` |
| Visual check | `capture_screenshot` http://localhost:3100/terminal (1440x900) | rendered sidebar, blotter, detail, right rail |

## Functional requirements

| ID | Requirement | Priority | Status | Evidence | Gaps / notes |
| --- | --- | --- | --- | --- | --- |
| SE-01 | Desk onboarding | P0 | partial | Seeded organizations, roles, counterparties, assets; Settings page registers/approves counterparties; role-boundary and cross-tenant 403 covered in `tests/e2e/api.test.ts`. | No email invite flow; demo directory auth with session cookie, not production auth. Org isolation enforced in service layer. |
| SE-02 | RFQ ticket | P0 | implemented | Zod ticket schema (`packages/domain/src/schemas.ts`), semantic checks, risk-limit check, terms frozen at open, idempotent create (`tests/e2e` "creates an RFQ with idempotency"); malformed ticket → 422. | Precision errors surfaced as 422; fees previewed in UI. |
| SE-03 | Collateral escrow | P0 | implemented | `LocalLedger.openRfq/commit` escrow records; insufficient collateral test; conservation assertions in `packages/stellar/src/__tests__/local-ledger.test.ts`; balances API. | Soroban escrow and refunds exercised in two host tests. |
| SE-04 | Commit engine | P0 | implemented | Poseidon10 BN254 commitment with domain tag over network, contract, rfq, maker, assets, amounts, salt (`packages/domain/src/commitment.ts`); binding mutation tests; duplicate commit rejected (unit + e2e); wrong network rejected (unit). | The Soroban client needs Poseidon2 and cross-language vectors. |
| SE-05 | Reveal console | P0 | implemented | Reveal window enforced on ledger clock; altered quote and invalid salt rejected and classified `invalid_reveal`; salt generated and stored only in browser localStorage with backup download; never logged or sent before reveal (`tests/e2e` commits non-leak assertion). | localStorage is not encrypted at rest; documented. |
| SE-06 | Winner selection | P0 | implemented | `rankReveals` (net receive desc, commit sequence asc, maker ID asc); permutation invariance, tie-break, minimum receive, no-valid-quote tests in `ranking.test.ts`. | Maker cap 10 enforced at ticket validation. |
| SE-07 | Atomic settlement | P0 | implemented | All checks before mutation; insufficient buy asset rolls back with zero state change and retry succeeds; repeat settlement 409; fee/net conservation (`local-ledger.test.ts`, e2e). | Soroban entrypoint compiles. Atomic rollback remains untested. |
| SE-08 | Default & penalties | P0 | implemented | Non-reveal/invalid penalty and winner-default penalty from published bps; grace window; refunds release all escrow; tested for no-reveal finalize, expiry, default slash, cancel and refund conservation. | Fallback winner deliberately not implemented (baseline: cancel/refund). |
| SE-09 | Oracle risk guard | P0 | implemented | `evaluateOracleGuard` checks missing, future, stale (exact age boundary) and deviation (exact 150 bps boundary); settlement pauses without moving funds and recovers when feed is fresh (unit). | Reference feed is an explicit fixture in local-sim, never presented as live. No live oracle adapter implemented. |
| SE-10 | Trading terminal | P1 | partial | /terminal blotter + detail + right rail, /rfqs/new, /rfqs/[id], /maker, phase timeline with UTC deadlines, countdown from server ledger time, reveal ranking, evidence table. Rendered at 1440x900. | Playwright browser tests not run (browsers not installed); responsive screenshots at 360/768 not captured yet. 3-maker flow verified via API, not three separate browser sessions. |
| SE-11 | Risk dashboard | P1 | partial | /risk: exposure by org/asset, limits, utilization, exception queue, oracle status, pause count, oracle fixture + limit controls. | Emergency pause is visibility-only; no admin freeze switch; approval thresholds not implemented. |
| SE-12 | Execution analytics | P1 | implemented | /analytics metrics recomputed from recorded inputs; failed trades excluded; creation reference captured; direction-aware improvement in bps; settled-trade table with tx hashes. | Trade confirmation export (CSV/PDF) not implemented. |
| SE-13 | Institutional API | P1 | partial | Typed JSON API under /api, session auth, role permissions, Idempotency-Key on RFQ creation, cursor-based `/api/events?since=`, webhook subscription record. | Rate limiting, HMAC-signed webhook delivery, sandbox keys and subscriptions not implemented. |
| SE-14 | Market expansion | P2 | planned | — | Out of scope for this slice. |
| — | Soroban contract | P0 | partial | Built WASM and passed five host tests. Ten-maker finalization measured 385,315 instructions, 54,041 memory bytes, 13 in-memory reads, and one write (native SDK host estimate). | Wasm RPC budget and fees, TTL restoration, fee recipient policy and live reference feed remain open. |
| — | Testnet deployment | P0 | blocked | Confirmed Protocol 30 from the public RPC. Wallet console and matching Poseidon2 adapter build. | No authorized deployer or configured deployment was detected. Deploy and run RPC simulations before the three-maker wallet rehearsal. No transaction hashes exist. |
| — | PostgreSQL | P0 | written | `apps/web/db/migrations/0001_init.sql`, `docker-compose.yml`. | Not run; Docker/Postgres absent. Runtime uses file-backed JSON store (`SEALQUOTE_DATA_DIR`). |
| — | Ledger indexer/worker | P0 | implemented | `apps/worker/src/reconcile.ts`: monotonic sequence, duplicate event detection, non-integer balance check, settled-with-locked-escrow, exception queue; unit tests. | Reads the local store; no live RPC cursor ingestion yet. |
| — | Accessibility | P0 | partial | Semantic landmarks, skip link, labels, aria-current, focus-visible outline, reduced-motion CSS, 44px targets, WCAG AA palette intended. | No automated axe audit or screen-reader pass yet. |

## Known limitations

- The product runs on the **local-sim** ledger adapter. It is visibly labelled "LOCAL-SIM · simulated" and must not be described as testnet or mainnet.
- The reference price is a fixture, visibly labelled "fixture — not live".
- Demo authentication is a seeded member directory plus a cookie. It is not production auth.
- Store persistence is a single-process JSON file. Postgres/Drizzle repository is not wired.
- Playwright exercised the responsive UI, navigation, keyboard focus, theme persistence and quote backup. A browser-driven three-wallet auction remains open.
- The Soroban client needs a matching Poseidon2 encoding and cross-language vectors (see `docs/COMPATIBILITY.md`).

## Phase status

- Phase 0 foundation: scaffolded, ADRs and compatibility docs written, typecheck/build green.
- Phase 1 core engine: complete and tested in TypeScript domain/ledger; Soroban WASM builds and five host tests pass. Network simulation, deployment and wallet rehearsal remain open.
- Phase 2 APIs + indexer: API complete and tested; worker reconciliation tested; Postgres migration written only.
- Phase 3 vertical slice: complete on local-sim with API e2e and screenshot evidence; no testnet evidence.
- Phase 4 P0 polish: most P0 acceptance criteria mapped to unit/e2e tests; accessibility audit outstanding.
- Phase 5/6: planned.

## Soroban refund decision

Loser refunds and non-reveal penalties use one permissionless withdrawal per
maker, paid to the recorded recipient. The taker sell escrow has a separate
withdrawal after expiry. This keeps token transfers out of the bounded ranking
loop and lets other participants recover if one participant's transfer fails.

## Testnet console interaction

The landing page distinguishes the simulator from the wallet console. The wallet
console uses the existing shared controls, offers a plaintext private reveal
backup download, checks ledger time before sending reveal material to RPC and
keeps unknown transaction hashes available for reconciliation. DoItWell
feature-development and redesign modes informed action hierarchy and shared
navigation. The bundled catalog was used because the local GitHub login was
unavailable. Freighter API 6.0.2 is pinned for extension compatibility;
the maintainer has deprecated it in favor of the Varial SDK for new features.

The light-default redesign follows the supplied Capacities reference. Browser
checks at 360, 768 and 1440 pixels covered the landing page, Testnet route, and
the existing terminal, RFQ ticket, maker desk, collateral, risk, analytics,
settings and developer pages for navigation and horizontal fit. At 360 pixels
the checks also verified the mobile menu's Escape/focus behavior and generation
and download of a private reveal backup. The configured browser check used an
undeployed address solely to render the wallet form. No wallet signed during
that check. Design decisions are recorded in docs/DESIGN.md.
