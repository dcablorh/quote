# SealQuote — DoItWell workspace transformation (27 Dec 2026)

## Product, audience and brand truth

Base remote revision: `ed5fb79a9d2447a9c0863b7227acc239be2785f5`; prior reviewed local tree is identical. Updated DoItWell source `dcablorh/doitwell@48e043ff59006ebe1a1fca84fff88f96bab2b18d`, including its 18 roles and design-execution playbook. Master catalog: 195 entries, retrieved via authorized GitHub connector (blob `5889aa3649c45eaebd7ef189566dcdd5bb8317a3`). Redesign mode, second pass, in existing monorepo. Baseline is the first-pass actual rendered review (desktop/mobile landing and nine-screen contact sheet, captured earlier on Dec 27) plus source route/API inspection.

SealQuote is an RFQ desk for treasury traders and eligible market makers; risk officers/admins manage exposure and roles. A request freezes a fixed sell quantity, minimum receive, collateral and windows. Makers commit a fingerprint and reveal later; ranking is deterministic and settlement conditional on reference feed rules. The local desk uses seeded roles and fictional ledger, with a separate wallet-signed Stellar Testnet console; historical protocol evidence is documented independently. No production auth, live market feed, mainnet settlement, customer validation, measured conversion or real funds claimed.

Brand evaluation: SealQuote accurately conveys sealed offers and is short and legible. Keep name, original six-sided mark (see `SealMark.tsx`), wordmark, forest-paper palette and Manrope/Newsreader type. The original public landing already has nav, hero, interactive demonstration, process, roles, evidence, FAQ, CTA and footer. Replacing it simply for novelty would sacrifice the accepted identity; focus the second pass on inconsistent, underdeveloped operational views. No new trademark/name claim or brand migration.

## Research and design references (access and adaptation)

| Reference (Dec 27) | Evidence | Adopt / avoid |
| --- | --- | --- |
| [Tradeweb RFQ workflow](https://www.tradeweb.com/our-markets/institutional/credit/request-for-quote/) and [trade cycle](https://www.tradeweb.com/our-markets/institutional/trade-cycle/) | Official product descriptions retrieved: request selection, analytics and exception management as parts of execution. Institutional bond market analogue, not feature parity. | Keep blotter, reference policy and exception queue distinct; don't claim market liquidity or proprietary execution analytics. |
| [LSEG FXall Corporate Treasury Solutions p1](https://www.lseg.com/content/dam/fx/en_us/documents/fact-sheets/corporate-treasury-solutions-on-fxall-fact-sheet.pdf#page=1) | Official PDF retrieved and rendered page image visually examined: order inputs separated from bank comparison with bottom transaction history. | Separate pair/size, makers, quote ranking, ledger. Avoid old dense desktop UI and copy no product art or palette. |
| [360T Market Maker user guide §§4–5](https://www.360t.com/wp-content/uploads/2023/04/360T_Exhibit-G_Redline_User-Guide-for-Market-Makers.pdf#page=11) | Official guide retrieved; identifies maker request line, pricing, confirmation and order states. Text review, not authenticated UI. | Clear action-required queue and receipt/history. Reject competing-stream prices and requote/withdraw behavior as incompatible with SealQuote commit-reveal. |
| [Emil Kowalski motion tips](https://emilkowal.ski/ui/7-practical-animation-tips), catalog #43 | Official page retrieved; immediate active/loading feedback, fast ease-out, avoid frequent decorative animation. | Small button press, dialog transition, no animation delay on confirmation, reduced motion. No dependency install. |
| [Laws of UX — chunking](https://lawsofux.com/chunking/), #150 | Official text retrieved; related content grouped by purpose. | Ticket sections and summary, navigation grouping, task-focused content. |
| Catalog #77 Component Gallery, #138 Interface Design, #148 Evil Charts, #145 Playwright | Catalog entries read; direct data-table page was inaccessible. | Use existing React/Tailwind primitives and simple honest ratio bars. No new framework or chart dependency; Playwright used for actual local testing. |

Creative alternatives within fixed identity: A) editorial request book with compact broad identity, distinct purpose-built metrics and detailed ledger; B) full screen market cockpit, dense first viewport and stacked indicators; C) guided-step form-only layout. A selected because it keeps the book and exact terms immediately visible, keeps public storytelling separate, and supports narrow layouts. B would compete with phase and ledger reading; C would obscure the overall trading desk. User had approved original forest-paper identity. The actual first-pass contact sheet is the comparative visual baseline; dashboard and mobile trial renders are reflected in the review evidence below. No independent gallery recognition claimed.

## Route coverage and preservation contract

| Route | Role / job | Changes & preserved behavior |
| --- | --- | --- |
| / | Visitor | Retained accepted full landing and original interactive seal; verify no shared CSS regressions |
| /terminal | Trader/maker | Role-aware title, actual counts, searchable/status-filtered blotter, exact selected request, unchanged actions, oracle and sim controls |
| /rfqs/new | Trader/admin | Numbered form, live exact-integer preview, explicit review/cancel flow, validation and role guard; same API body/idempotency |
| /rfqs/[id] | Eligible roles | Amount/pair/deadline hierarchy, phase, bid privacy and receipt, confirmation and copy, no change to server ranking or permissions |
| /maker | Maker | Action/receipt summary, permission guidance, backup accessible after successful commitment in history, existing commitment/reveal and API |
| /collateral | Any active | Per-asset cards and exact total/reserved/available table, escrow record, no cross-asset summation |
| /risk | Risk/admin/approver | Actual pause/exceptions, oracle details, exact utilization ratio and existing controls and role gate |
| /analytics | Authorized | Actual data-derived fill and improvement, no fabricated time series or averages without settlements, same trade detail and disclosures |
| /settings | Admin/other role view | Member/counterparty totals, current role, contract copy, existing settings/audit policies |
| /developers | Active demo role | Recorded Testnet evidence and endpoint metrics, accessible exact identifiers/tables; no new network claims |
| /testnet | Wallet user | Purpose and sequence, retained real wallet preparation and confirmation; no live transaction during QA |

Cross-page state contract in DESIGN.md: actual/empty/error/loading, focus, labels, no-results, validation, disabled/loading buttons, native confirm dialog and reduced-motion. Existing network disclosures retained deliberately. Modal includes exact known lock/pair/network/contract context and action meaning; testnet signing does not use the simulated modal. Receipt export still needs safe local backup. No backend authorization, settlement, contracts, real payment or network provider changes.

## 18-role review ledger

| Discipline | Decision | Evidence / gap |
| --- | --- | --- |
| Product Strategist | One primary job: collect comparable sealed offers and settle if eligible | RFQ ticket → maker → ledger path, not production claims |
| Market Researcher | Distinguish broker RFQ workspaces from sealed-bid lifecycle | Official sources above; no customer interviews |
| Brand Strategist | Retain existing name, positioning and forest identity | Public page, DESIGN.md; no brand migration |
| Creative Director | Editorial request book vs cockpit vs form-only | Preserve public interaction; compare actual first-pass screenshot and new render |
| Brand Designer | Reuse original seal and tokens, add a small original outline seal device | Component SVG, light/dark; no external assets |
| Art Director | Use amounts, receipt and seal as focal visual, no stock illustration | Rendered workspace, size checks |
| Product Designer | Role activation, create, inspect, maker and recover | Browser and API journeys below |
| UX Designer | Group nav, filter in place, sticky review, escape/cancel | Tests below; no user research |
| Copywriter | Explicit preview, fixture, approval, deposit/penalty and localStorage copy | Existing README misleading universal penalty corrected |
| UI Designer | Distinct cards and exact ledger presentation, responsive layouts | Three-width route sweep below |
| Design System Engineer | Reuse canonical DESIGN.md, WorkspaceKit, UI primitives | No new production dependencies; AGENTS aligned |
| Interaction Designer | Native dialog, role switch, filter, backup and copy feedback | Actual browser tests; some wallet-only actions intentionally untested |
| Motion Designer | 180ms dialog, subtle press, skeleton and reduced-motion | Reduced-motion sweep; precise performance not benchmarked |
| Frontend Developer | Integrated components and scoped view freshness fix | Build, tests, local HTTP regression |
| Accessibility Specialist | Semantic fields, invalid markers, dialogs, named scroll regions | Focus and Escape exercised; full WCAG/accessibility scanner not run |
| Performance Engineer | Existing local fonts, native CSS/SVG, no added runtime dependencies | Font load/route observation; no field or p95 performance metric |
| QA Engineer | Existing suites, local browser and retained financial safety | Counts below |
| Design Critic | Compare baseline contact sheet against actual wide and narrow renders; address largest observed gaps | Review and results below, no claim of external gallery parity |

## Narrow state freshness correction

On a warmed production process with an isolated JSON fixture, a treasury's POST /api/rfqs returned 201, detail API 200, but terminal HTML still reported no RFQs and detail HTML lacked terms. The second-pass correction is read-only: server pages use `loadViewState()` to read the atomic persisted snapshot; mutations and their existing cache are untouched. Missing file still uses seed initialization; invalid snapshot fails closed in the render path instead of reseeding. This improves sequential local read-after-write visibility only, not concurrent multi-process writes, durable data, shared Vercel /tmp across instances or production readiness. Existing storage limitations remain explicit.

## Separate rendered critique and revisions

The first-pass contact sheet showed small operational headings, nearly interchangeable cards and a role mismatch hiding maker actions. The new terminal uses a screen title and explanatory landmark, totals and explicitly searchable request book with the selected request as the center of gravity; the ticket is a numbered form rather than a wall of fields. Analytics uses a contrasting local-data panel rather than a decorative chart; Risk and Collateral use ratios and distinct asset totals. Maker backup is accessible from its submitted record. Public landing remains the explanatory experience.

In the first new rendering, the handheld maker title + three statistics consumed too much vertical space; the role select exposed the institution while obscuring the role. Revised the mobile page title padding/size and three-stat layout to a compact single row; placed member name and role before the institution in the existing native select. No scope or permissions change. Confirmed both locally served variable font families loaded (HTTP 200 for WOFF2 and loaded faces for Manrope and Newsreader, explicitly checked with Latin sample text). Decorative seal remains hidden on narrow screens to keep the task prominent.

The design is intentionally calm: the important numbers and operational states supply visual emphasis instead of a chart-heavy pseudo-market dashboard. The user remains free to select a different art direction; this iteration is not a brand replacement.

The reusable component inventory exposed another issue: an inherited unlayered CSS reset gave primary/danger buttons body text color rather than their semantic token and also overrode explicit utility font styles. The reset now belongs to Tailwind's base layer, so semantic button utilities win. The screenshot review route was an isolated local QA fixture importing the **actual** UI primitives, WorkspaceKit, loading and error boundary; it is not shipped or connected to any action endpoints.

## Verification matrix and release limitations

- Production TypeScript and Next build, successful.
- 70 automated tests passed: 31 domain, 21 Stellar, 4 worker, 12 local API, plus two focused persisted view-state tests. Existing financial formulas, rank, timing, penalty, authorization and settlement logic remain tested by their unit suites.
- Local HTTP freshness reproducer: warm terminal empty → POST 201 → terminal shows newly created request and request detail shows exact terms; GET API 200. No server restart. Corruption test checks parse failure rather than view silently reseeding the store.
- Playwright Chromium on the local production entry point: 11 principal routes × 1440/768/360px = 33 route/viewport checks; HTTP 200 and zero horizontal root/main overflow. Fourteen checks exercised live search/no match/reset, status filter, collapsing nav, dark mode, invalid fields, keyboard-focused exact review, Escape-preserved draft, simulated create → detail, cancellation review without cancellation, simulated maker commit + backup, wrong role guard, mobile nav open/Escape and no uncaught runtime errors. Local simulation only.
- The component-gallery fixture presents actual component variants, buttons, notice tones, type and semantic colors, validation, inputs/select, loading and empty visuals, error fallback, timeline, metrics, ratio bars, exact identifier/copy and native confirmation. Rendering the actual error fallback in the fixture is not proof of all production error cases. Separate production route-level error loading/failure injection, full accessibility audit and field performance remain unverified.
- Production readiness is not claimed: real wallet connection/signing, hardware/mobile browsers, external settlement, multi-instance storage/concurrent mutation semantics, Vercel deployment and load/scalability remain outside this isolated review.

The revised component screenshot run verified computed primary foreground rgb(255,255,255) on rgb(52,77,53) and danger foreground rgb(161,40,49), then captured the real primitives, exact review dialog, collapsed desktop navigation and mobile menu. The temporary component fixture was removed before delivery and is absent from the production build.
