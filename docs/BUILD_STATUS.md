# SealQuote — Build Status Ledger

Last updated: 2026-12-26
Environment: Windows, Node 26.15.1, pnpm 10.26.0.
Contract tools: Rust stable (1.101.0 via `cargo +stable`), wasm32v1-none target, Stellar CLI 30.1.0. Docker and PostgreSQL were absent from PATH. Local Chrome was exercised using Playwright.

Read this page as a plain checklist: what is built, what was actually tested, and what is still missing. `verified on testnet` means a real Stellar test network transaction succeeded and was read back; it is still play money, not real funds.

Legend: **verified on testnet** = confirmed by a live test network transaction; **implemented** = code complete and exercised by automated tests listed; **partial** = some acceptance criteria covered; **written** = source exists but not compiled/run; **blocked** = cannot verify here; **planned** = not started.

## Evidence commands actually run (latest pass, 2026-12-26)

| Gate | Command | Result |
| --- | --- | --- |
| Stellar Testnet RPC | getNetwork, getVersionInfo, getHealth | Protocol 30, RPC 30.0.1, healthy ledger |
| Soroban host unit tests | `cargo +stable test --lib --locked --offline` | 5 passed: unlisted dealer rejection, trusted price check and rollback, ten-dealer finalization, expiry/refund, Rust/TypeScript commitment parity |
| Soroban WASM | Stellar CLI 30.1.0 contract build | Built 30,365-byte WASM, SHA-256 `8f69a8e8...66af0` |
| Testnet deployment and three-dealer run | `packages/stellar/testnet-demo.ts`, record in `.data/testnet-demo-verified.jsonl` | 20 confirmed transactions on program `CDGAQEBL...THHMJ`, total fees 695,318 stroops, ended `Settled` with 0 held by the program |
| Domain unit tests | `pnpm --filter @sealquote/domain test` | 5 files, 31 tests passed |
| Ledger unit tests | `pnpm --filter @sealquote/stellar test` | 3 files, 21 tests passed |
| Worker tests | `pnpm --filter @sealquote/worker test` | 4 tests passed |
| Typecheck | `pnpm typecheck` | passed (all packages) |
| Production build | `pnpm --filter @sealquote/web build` | compiled successfully |
| API end-to-end | `pnpm --filter @sealquote/e2e test` against a fresh `next start` on :3100 | 12 tests passed |
| Secret scan + typecheck | `node scripts/lint.mjs` | `no secret-like values; typechecks passed` |
| Visual check | `capture_screenshot` http://localhost:3100/terminal (1440x900) | rendered sidebar, blotter, detail, right rail |

## Functional requirements

| ID | Requirement | Priority | Status | Evidence | Gaps / notes |
| --- | --- | --- | --- | --- | --- |
| SE-01 | Desk onboarding | P0 | partial | Seeded organizations, roles, counterparties, assets; Settings page registers/approves counterparties; role-boundary and cross-tenant 403 covered in `tests/e2e/api.test.ts`. | No email invite flow; demo directory auth with session cookie, not production auth. Org isolation enforced in service layer. |
| SE-02 | RFQ ticket | P0 | implemented | Zod ticket schema (`packages/domain/src/schemas.ts`), semantic checks, risk-limit check, terms frozen at open, idempotent create (`tests/e2e` "creates an RFQ with idempotency"); malformed ticket → 422. | Precision errors surfaced as 422; fees previewed in UI. |
| SE-03 | Collateral escrow | P0 | implemented | `LocalLedger.openRfq/commit` escrow records; insufficient collateral test; conservation assertions in `packages/stellar/src/__tests__/local-ledger.test.ts`; balances API. | Soroban escrow and refunds exercised in two host tests. |
| SE-04 | Commit engine | P0 | implemented | Two-step Poseidon BN254 commitment (poseidon5 + poseidon5, then poseidon2) bound to network, contract, rfq, maker, assets, amounts, salt (`packages/domain/src/commitment.ts`); Rust and TypeScript match on a test network vector; binding mutation tests; duplicate commit rejected (unit + e2e); wrong network rejected (unit). | Unopened offers become public at reveal; there is no permanent privacy. |
| SE-05 | Reveal console | P0 | implemented | Reveal window enforced on ledger clock; altered quote and invalid salt rejected and classified `invalid_reveal`; salt generated and stored only in browser localStorage with backup download; never logged or sent before reveal (`tests/e2e` commits non-leak assertion). | localStorage is not encrypted at rest; documented. |
| SE-06 | Winner selection | P0 | implemented | `rankReveals` (net receive desc, commit sequence asc, maker ID asc); permutation invariance, tie-break, minimum receive, no-valid-quote tests in `ranking.test.ts`. | Maker cap 10 enforced at ticket validation. |
| SE-07 | Atomic settlement | P0 | implemented | All checks before mutation; insufficient buy asset rolls back with zero state change and retry succeeds; repeat settlement 409; fee/net conservation (`local-ledger.test.ts`, e2e); Rust host test proves a failed second transfer rolls back; live three-dealer settlement confirmed on test network. | No live market price feed; settlement uses the signed price published for the request. |
| SE-08 | Default & penalties | P0 | implemented | Non-reveal/invalid penalty and winner-default penalty from published bps; grace window; refunds release all escrow; tested for no-reveal finalize, expiry, default slash, cancel and refund conservation. | Fallback winner deliberately not implemented (baseline: cancel/refund). |
| SE-09 | Oracle risk guard | P0 | implemented | `evaluateOracleGuard` checks missing, future, stale (exact age boundary) and deviation (exact 150 bps boundary); settlement pauses without moving funds and recovers when feed is fresh (unit). | Reference feed is an explicit fixture in local-sim, never presented as live. No live oracle adapter implemented. |
| SE-10 | Trading terminal | P1 | partial | /terminal blotter + detail + right rail, /rfqs/new, /rfqs/[id], /maker, phase timeline with UTC deadlines, countdown from server ledger time, reveal ranking, evidence table. Rendered at 1440x900. | Playwright browser tests not run (browsers not installed); responsive screenshots at 360/768 not captured yet. 3-maker flow verified via API, not three separate browser sessions. |
| SE-11 | Risk dashboard | P1 | partial | /risk: exposure by org/asset, limits, utilization, exception queue, oracle status, pause count, oracle fixture + limit controls. | Emergency pause is visibility-only; no admin freeze switch; approval thresholds not implemented. |
| SE-12 | Execution analytics | P1 | implemented | /analytics metrics recomputed from recorded inputs; failed trades excluded; creation reference captured; direction-aware improvement in bps; settled-trade table with tx hashes. | Trade confirmation export (CSV/PDF) not implemented. |
| SE-13 | Institutional API | P1 | partial | Typed JSON API under /api, session auth, role permissions, Idempotency-Key on RFQ creation, cursor-based `/api/events?since=`, webhook subscription record. | Rate limiting, HMAC-signed webhook delivery, sandbox keys and subscriptions not implemented. |
| SE-14 | Market expansion | P2 | planned | — | Out of scope for this slice. |
| — | Soroban contract | P0 | verified on testnet | Built WASM and 5 of 5 host tests pass (unlisted dealer rejection, trusted price check, rollback, ten-dealer finalization, expiry/refund, commitment parity). Deployed program ran the full three-dealer flow on the test network; fees per step are recorded in `docs/STELLAR_2026.md`. Ten-dealer finalization measured 385,315 instructions, 54,041 memory bytes in the local host estimate. | Saved-data lifetime extension (TTL), fee recipient policy and a live market price feed remain open. |
| — | Testnet deployment | P0 | verified on testnet | Program `CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ` deployed and exercised with 20 confirmed test network transactions (three dealers, settlement, two refunds). Every hash, ledger number and fee is listed in the README and `docs/STELLAR_2026.md`; complete list above; raw run file kept locally at `.data/testnet-demo-verified.jsonl`. | Test money only. A live market price feed is not connected: the price must be signed by the request's chosen price signer. Earlier two-dealer deployment notes: `docs/STELLAR_PREVIOUS_DEPLOYMENT.md`. |
| — | PostgreSQL | P0 | written | `apps/web/db/migrations/0001_init.sql`, `docker-compose.yml`. | Not run; Docker/Postgres absent. Without `DATABASE_URL`, the app uses a file-backed JSON store (`SEALQUOTE_DATA_DIR`). With `DATABASE_URL`, it uses one shared Postgres table, `sealquote_state`. |
| — | Ledger indexer/worker | P0 | implemented | `apps/worker/src/reconcile.ts`: monotonic sequence, duplicate event detection, non-integer balance check, settled-with-locked-escrow, exception queue; unit tests. | Reads the local store; no live RPC cursor ingestion yet. |
| — | Accessibility | P0 | partial | Semantic landmarks, skip link, labels, aria-current, focus-visible outline, reduced-motion CSS, 44px targets, WCAG AA palette intended. | No automated axe audit or screen-reader pass yet. |

## Known limitations

- The browser demo runs on the **local-sim** ledger adapter. It is visibly labelled "LOCAL-SIM · simulated" and must not be described as testnet or mainnet. The real test network run is recorded separately (see `docs/STELLAR_2026.md`).
- The reference price in the browser demo is a fixture, visibly labelled "fixture — not live".
- Demo authentication is a seeded member directory plus a cookie. It is not production auth.
- Store persistence is a single-process JSON file unless `DATABASE_URL` is set. Then the demo is kept in one shared Postgres table and each change locks it while saving. The separate-table design in `apps/web/db/migrations/0001_init.sql` is still not used.
- Playwright exercised the responsive UI, navigation, keyboard focus, theme persistence and quote backup. A browser-driven three-wallet auction remains open.
- Hidden offers become public once they are opened. Hiding only lasts until the opening window, which is the limit of the design.
- Test network use is play money only; no independent security or legal review has been done.

## Phase status

- Phase 0 foundation: scaffolded, ADRs and compatibility docs written, typecheck/build green.
- Phase 1 core engine: complete and tested in TypeScript domain/ledger; Soroban WASM builds, 5 of 5 host tests pass, and the program is deployed and verified on the test network.
- Phase 2 APIs + indexer: API complete and tested; worker reconciliation tested; Postgres migration written only.
- Phase 3 vertical slice: complete on local-sim with API e2e and screenshot evidence; test network deployment and a three-dealer run completed (20 confirmed transactions).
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

## 29 December — regression fixes across demo roles

* Review guards now apply the existing shared RFQ schema (integer policy bounds, exact seven-decimal amounts) before displaying irreversible confirmation, and check the balance and remaining taker-sell limit in the loaded desk snapshot. Submission remains subject to the authoritative server checks and is bound to the reviewed demo member.
* Risk limits are converted from decimal token amounts to base units explicitly. Taker exposure, headroom, and utilization share the actual creation-guard calculation. Maker collateral is separately attributed to the maker account, not to the treasury that opened the RFQ.
* The irreversible review displays identified makers, collateral, individual windows, penalties, fee and reference constraints. The local simulator's existing gross-quote eligibility policy is shown honestly; its fee deduction and net amount are explicit. The wallet console's Testnet contract applies its own net-receive minimum; no contract rules were changed.
* Unsubmitted drafts are stored per browser tab, member, organization, session state and network; restored on ordinary navigation/reload; cleared on successful creation or explicit discard. Preview drafts remain distinct from active-member drafts, and different demo members do not share draft state. Browser storage failure warns before an unload or link navigation.
* Native confirmation loops Tab/Shift+Tab and restores the originating focus after cancellation. Role-inapplicable navigation is hidden, direct Analytics denies maker access in plain language, and invalid RFQ identifiers receive an RFQ-specific message. Testnet wallet review still requires a connected wallet; no live transaction was submitted.
* Verification: Web 36 tests, domain 31, Stellar 21, worker 4, API end-to-end 13 (105 total) passed; workspace TypeScript and local production Next build passed. API tests use an isolated synthetic local simulator. Browser replay of the fixed local build was unavailable because the separate cloud browser could not reach its loopback address; no new hosted deployment or mobile playback is claimed by this record.

## 29 December: shared storage for the hosted demo

The hosted website kept its demo in a temporary file on each server copy, so a request saved by one copy could be missing on another. When `DATABASE_URL` is set, the demo is now kept in one shared Postgres database. Each change runs in a transaction that locks the saved demo first. The local file mode still works when `DATABASE_URL` is not set.
