# SealQuote — Agent build specification
Version 3.0 | Proposed requirements | Testnet-first

# Agent execution contract
You are the lead product engineer. Implement the product in this repository from zero to a verified release. Do not merely return a plan. Inspect existing files, git status, installed tools and credentials first; preserve unrelated changes. Create an implementation ledger in docs/BUILD_STATUS.md with requirement IDs, dependencies, status, test evidence and blockers. Use small reviewable commits; never claim a commit, deployment or test succeeded without checking its result. Do not push, spend funds, publish secrets or deploy mainnet without authorization. Work through phases in order; continue independent work when blocked. Ask only for essential decisions or credentials. Never fabricate integrations, transaction hashes, users or screenshots.
# Repository and stack
Use a TypeScript monorepo with pnpm workspaces: apps/web (Next.js App Router), apps/worker (ledger indexing and jobs), packages/ui (tokens and components), packages/domain (schemas and money types), packages/stellar (network adapter), contracts/ (Rust Soroban workspace), docs/, tests/e2e/. Use PostgreSQL with migrations, Zod validation, accessible Radix primitives or equivalent, Tailwind CSS variables, Vitest, Playwright and Rust contract tests. Pin mutually compatible versions after checking official docs; record versions and decisions in docs/ADR/. Prefer a modular monolith over premature microservices. Provide .env.example, Docker Compose for local database, seed command, and scripts for lint, typecheck, test, build, contract test, testnet deploy and smoke test. No secret in browser bundles or git. Use testnet by default and visibly label it.
# Skills and documentation workflow
For substantial product UI work use DoItWell (greenfield, redesign, feature development, audit and polish), read its applicable workflow, and consult the latest accessible MASTER_SKILLS.md in dcablorh/doitwell. Select, verify and adapt relevant resources without indiscriminate installation. The root DESIGN.md is canonical for visual appearance, tokens, gradients, type and navigation; historical palette notes below defer to it. Inspect installed coding-agent skills and use relevant ones only when available: frontend design, accessibility, browser testing, smart contract development, security review, database migrations and deployment. Read their instructions before use. Do not invent skill names or assume installation. If unavailable, perform the equivalent checks manually. Consult https://developers.stellar.org/docs for network, RPC, authorization, contract storage, token interface and fee sponsorship; https://github.com/stellar/rs-soroban-sdk for SDK examples; https://nextjs.org/docs, https://www.postgresql.org/docs/, https://playwright.dev/docs/intro, https://www.w3.org/WAI/WCAG22/quickref/ and https://cheatsheetseries.owasp.org/. These are reference entry points, not independently verified current feature support. Verify protocol versions and network availability with a minimal spike before using muxed contract addresses, passkeys, oracle feeds or new timestamp capabilities. Record source URL, version, result and fallback in docs/COMPATIBILITY.md. Never copy another hackathon project.
# Universal interaction and visual quality
Build responsive layouts at 360, 768 and 1440px. Desktop navigation follows root DESIGN.md (expandable rail, compact header and content max width 1440px); mobile uses a compact header and drawer or bottom navigation for primary actions. Use 4px spacing base, 8/12/16/24/32/48 spacing, 11–14px card radius, 10px controls, 44px minimum touch targets. Typography: 32/40 page title, 24/32 section, 16/24 body, 13/18 metadata; tabular numerals for money. Use restrained borders, one primary action per view, and the purposeful tonal gradients, original imagery and motion specified in root DESIGN.md. Avoid generic AI illustrations. Provide keyboard navigation, visible focus, WCAG AA contrast, reduced motion, accessible charts and screen reader labels. Motion 120-220ms for feedback and transitions; never delay financial confirmation for animation. Every screen must implement loading, empty, populated, validation error, network error, permission denied and retry states. Keep draft input on recoverable errors. Never display success before finalized ledger evidence. Show currency, network, timestamp, fee and status explicitly. Confirm irreversible actions with exact amount and destination. Use real product copy, no lorem ipsum or dead buttons.
# Shared backend and security rules
All mutations require authenticated actor, tenant membership and scoped permission; contract authorization is independent of API authorization. Validate schema, integer token units and asset identity; never use floating point for settlement. Use database unique constraints for idempotency, transactional outbox for notifications and cursor-based ledger ingestion with replay. Store transaction hash plus operation/event index, network and ledger sequence. Treat submission timeout as unknown, query ledger before retrying. Encrypt sensitive data with managed keys; redact logs, rate limit, enforce CSRF/session controls, audit access and verify signed webhooks. Keep signing keys out of backend except explicitly scoped sponsor keys. Document trust boundaries, recovery, retention and threat model. Test cross-tenant isolation, replay, double spend, unauthorized calls, stale quotes, overflow, timeout, duplicate events and concurrent requests. Do not claim compliance or privacy without evidence.
# Delivery gates
Phase 0: inspect repo, create ADRs, confirm protocol support, scaffold and run CI. Phase 1: build contract state machine and domain schemas; unit tests and invariants pass. Phase 2: build APIs, database and indexer; integration tests pass. Phase 3: deliver complete vertical slice with UI and testnet evidence; browser tests pass. Phase 4: implement remaining P0 then P1 modules, accessibility and responsive polish; all acceptance criteria mapped to tests. Phase 5: add P2 integrations only with verified partners and approvals; otherwise label blocked. Phase 6: security review, operational runbooks, backup/restore drill, monitored pilot and release checklist. Hackathon priority: complete a narrow P0 slice first; never fake future features. Deliver README with clean-clone setup, architecture diagram, contract IDs, network, reproducible transaction hashes, demo script, known limitations, screenshots, test results and feature matrix. For each module record actual evidence in docs/BUILD_STATUS.md. End each phase with a working build and report remaining gaps.

# Product-specific design direction
Professional trading workstation with the user-approved architectural white, graphite, and cobalt light direction, and neutral accessible dark mode. Use the palette, typography, spacing, motion and gradient guidance in canonical root DESIGN.md. Preserve semantic positive/negative/warning outcomes as distinct states; use monospace/tabular numbers for exact quotes. Main terminal: one wide welcome when empty; populated RFQ blotter and selected detail in two spacious desktop columns, reference/risk/simulation in a separate section below. Stack at smaller widths. Show UTC deadlines and ledger-confirmed phase, collateral, exact sell and minimum receive, reference feed freshness. Never reveal unrevealed prices through charts, APIs or logs. Provide explicit commit receipt and local salt backup warning; reveal action only in valid window.
# Core implementation sequence
Use one fixed-sell RFQ and two test assets first. Taker locks sell asset; makers lock defined collateral. Commit hash domain includes network, contract, RFQ ID, maker, exact quote and salt with canonical encoding. Enforce commit/reveal windows on contract clock, not browser time. Rank valid reveals by net receive, deterministic tie break, minimum receive and oracle policy. Pre-fund or enforce atomic authorization for both legs; no partial transfer on failure. Specify default penalties, grace periods, cancellation and refund rights before funds lock. Bound iteration and maker count; test worst-case resource budget. Commit-reveal protects bids before reveal, not permanent privacy. Demo three makers, invalid reveal rejection, winner selection, atomic settlement and non-reveal recovery. Test deadline boundaries, duplicate commits, stale feed, insufficient collateral, tie, default, failed second leg and refund conservation.
# Routes and service boundaries
/terminal, /rfqs/new, /rfqs/[id], /maker, /collateral, /risk, /analytics, /settings, /developers. API resources: desks, counterparties, rfqs, commitments, reveals, settlement-intents, collateral, risk-limits, execution-reports. Proposed contract entrypoints: open_rfq, lock_collateral, commit, reveal, finalize, settle, expire, withdraw_refund. Document state transition table and exact rounding policy. Future: multi-pair desks, partial fills, regulated RWA eligibility, FIX-style adapter and institutional reporting; no live trading until legal and security gates pass.

# Full product requirements (retained from v2)
 SealQuote | Master product specification
 Sealed-bid FX and institutional settlement

 Version 2.0 / 24 December 2026 / Development proposal, not implemented functionality

 Product mission
 A treasury requests a fixed-size asset exchange; three makers commit quotes, reveal after close, and the
 best eligible quote settles both legs atomically.

 Target customers
 Fintech treasury desks, remittance operators, market makers, tokenized asset issuers and risk officers.

 Success measures
 Valid quotes per RFQ, fill rate, price improvement versus reference, settlement failures, time to execution.

 Commercial model
 Desk subscription, execution fee disclosed before RFQ, enterprise API tier; subject to applicable licensing.

 Release philosophy
 P0: working testnet core and adversarial tests. P1: complete user experience and operational tools. P2:
 commercial integrations and production readiness. All are planned; only verified features may be
 advertised as working.

 Document map
 2: delivery phases. 3-9: detailed functional requirements. 10: architecture and data. 11: interface and
 interaction. 12: security and testing. 13: launch and judging evidence.

 Delivery phases and dependencies
 Phase 01 / Foundation
 Set up independent repository, CI, environment configuration, typed schemas, roles, design tokens and
 testnet fixtures. Verify SDK and protocol capabilities before committing to a mechanism.

 Phase 02 / Core transaction engine
 Implement first six functional modules with contract and integration tests; define state transitions,
 authorization and integer arithmetic before UI integration.

 Phase 03 / Reliability and differentiation
 Implement modules 7-9 and all relevant failure/recovery paths; test ledger reconciliation, security
 boundaries and deterministic outcomes.

 Phase 04 / Complete experience
 Implement module 10 and user-facing portions of all earlier modules; mobile layouts, accessibility, loading
 and error states; run end-to-end tests.

 Phase 05 / Commercial operations
 Implement modules 11-13, analytics, reporting, integrations and operational controls; validate demand with
 target customers.

 Phase 06 / Production and expansion
 Implement module 14 and partner-dependent capabilities; independent security review, legal assessment,
 incident response and monitored pilot.

 Hackathon deadline: 29 December 2026, 20:00 UTC per supplied blueprint. Prioritize a complete P0
 vertical slice and evidence; do not promise all phases in five days.

 Functional requirements / 01-02
 SE-01 | Desk onboarding
 Priority: P0. Create organization, invite trader/risk/approver/maker roles, register eligible counterparties
 and asset identifiers; show testnet balances and restrictions.

 Acceptance criteria
 Reject unapproved maker and unsupported asset; isolate organizations.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 SE-02 | RFQ ticket
 Priority: P0. Specify sell asset, buy asset, exact sell quantity, minimum receive, eligible makers,
 commit/reveal deadlines, collateral and quote convention; preview fees and reserve.

 Acceptance criteria
 Reject invalid precision, zero amounts and inverted deadlines; freeze terms after opening.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 Functional requirements / 03-04
 SE-03 | Collateral escrow
 Priority: P0. Lock taker sell asset and maker performance collateral; define asset and amount per RFQ;
 maintain per-participant reserved balance and refund rules.

 Acceptance criteria
 No double reservation; failed transfer rolls back; balances conserved.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 SE-04 | Commit engine
 Priority: P0. Maker generates high-entropy salt locally, hashes canonical RFQ ID, maker, network,
 quantity, quote and salt; submit one active commitment per maker under explicit replacement policy.

 Acceptance criteria
 Copied commitment, wrong network and late submission fail; salt never logged.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 Functional requirements / 05-06
 SE-05 | Reveal console
 Priority: P0. After commit close, reveal price and salt; verify commitment and maker authorization; show
 local backup warning and deadline; classify invalid/non-revealed bids.

 Acceptance criteria
 Early/late reveal and altered quote fail; UI refresh does not lose encrypted local secret.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 SE-06 | Winner selection
 Priority: P0. Rank valid quotes by maximum net receive for fixed sell amount, enforce minimum receive
 and deterministic tie-break (commit sequence then maker ID); cap maker count for execution budget.

 Acceptance criteria
 Permuting reveal order cannot change winner; no valid quote triggers refund path.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 Functional requirements / 07-08
 SE-07 | Atomic settlement
 Priority: P0. Winner escrows or authorizes buy asset according to explicit policy; contract transfers both
 legs in one transaction; failure leaves funds recoverable; no unilateral leg release.

 Acceptance criteria
 Insufficient balance or asset authorization causes full rollback; repeat settlement fails.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 SE-08 | Default and penalties
 Priority: P0. Publish non-reveal and winner-default penalties before commit; use bounded grace window;
 refund honest losers; define whether fallback winner is permitted (baseline: cancel and reopen).

 Acceptance criteria
 Simulate no reveal, default and timeout; no trapped collateral or discretionary seizure.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 Functional requirements / 09-10
 SE-09 | Oracle risk guard
 Priority: P0. Read supported reference feed, normalize decimals, enforce age and deviation limits; pause
 settlement on stale/disagreeing feeds; allow safe timeout refund.

 Acceptance criteria
 Boundary tests for rounding, stale and unavailable feeds; no fabricated live price.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 SE-10 | Trading terminal
 Priority: P1. Blotter with phase, pair, size, deadlines and status; maker console with quote preview; reveal
 leaderboard only after appropriate phase; show executable vs indicative prices.

 Acceptance criteria
 Three separate maker sessions complete auction; countdown derives from authoritative ledger time.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 Functional requirements / 11-12
 SE-11 | Risk dashboard
 Priority: P1. Exposure by asset and counterparty, configurable limits, approval thresholds, collateral
 utilization, exception queue and emergency controls.

 Acceptance criteria
 Limit breaches reject new exposure; pause does not block authorized refunds.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 SE-12 | Execution analytics
 Priority: P1. Record reference price at RFQ creation and settlement, compute net execution price and
 basis-point improvement with direction-aware formula; export trade confirmations.

 Acceptance criteria
 Recompute metrics from recorded inputs; exclude failed trades from fill-price averages.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 Functional requirements / 13-14
 SE-13 | Institutional API
 Priority: P1. Authenticated RFQ creation, maker invitation, status subscriptions, signed webhooks,
 idempotency keys, rate limits and sandbox; keep private bid material client-side.

 Acceptance criteria
 Replay requests without duplicate auctions; verify webhook signatures and tenant scope.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 SE-14 | Market expansion
 Priority: P2. Multi-pair desks, partial-fill allocation, maker reputation, stronger bid privacy, regulated asset
 eligibility and partner liquidity; independent audit and legal review.

 Acceptance criteria
 Validate allocation conservation and counterparty permissions before enabling live trading.

 Implementation contract
 Expose explicit status and permitted actions; validate inputs server-side and enforce financial invariants at
 the contract boundary where applicable. Persist an audit event with actor, entity ID, action, timestamp and
 outcome. Provide actionable errors without leaking secrets. Add unit, integration and role-boundary tests
 for this module.

 Architecture, data and interfaces
 System boundaries
 Responsive TypeScript web application; typed API service; PostgreSQL for operational metadata;
 background ledger indexer and durable job queue; Rust/Soroban contracts for enforceable on-chain rules;
 Stellar RPC and asset contracts. Keep signing in user-controlled wallets or reviewed passkey accounts.
 Relayer sponsors fees only under explicit bounded policy.

 Data model
 organization, membership, asset, counterparty, rfq, commitment, reveal, collateral, settlement,
 oracle_snapshot, ledger_event. Each record has stable ID, tenant scope where relevant, created/updated
 timestamps and version. Monetary values use integer base units and explicit asset IDs. Ledger events use
 unique network/transaction/event identity.

 State machine
 draft > open commit > reveal > finalized > settled; no-valid-bid/default/expiry > refundable > closed. Reject
 invalid transitions, use optimistic version checks for concurrent updates and reconcile authoritative
 on-chain outcomes.

 Contract surface
 open_rfq, commit_bid, reveal_bid, finalize, settle, refund, expire; read phase and collateral. Proposed
 names, subject to SDK verification; define authorization, storage TTL, resource limits, events and error
 enums before implementation.

 API surface
 POST /rfqs; GET /rfqs/{id}; POST /quotes/prepare; GET /trades; POST /webhooks. Return typed
 status/error codes, enforce scoped authentication and idempotency for writes. Transaction preparation
 must not imply settlement.

 Deployment
 Separate local, testnet and production configuration; migrations, contract IDs, asset IDs and deployment
 scripts tracked by environment. CI runs formatting, lint, contract tests and web tests.

 Interface and interaction specification
 Design direction: use the canonical forest-and-paper design in root DESIGN.md, with tabular
 financial values and accessible contrast. Desktop sidebar and mobile navigation; no decorative animation
 that obscures transaction status.

 Desk onboarding
 Provide a dedicated screen or contextual panel for this workflow. Create organization, invite
 trader/risk/approver/maker roles, register eligible counterparties and asset identifiers. Show primary action,
 current status, validation feedback and a recoverable error state.

 RFQ ticket
 Provide a dedicated screen or contextual panel for this workflow. Specify sell asset, buy asset, exact sell
 quantity, minimum receive, eligible makers, commit/reveal deadlines, collateral and quote convention.
 Show primary action, current status, validation feedback and a recoverable error state.

 Collateral escrow
 Provide a dedicated screen or contextual panel for this workflow. Lock taker sell asset and maker
 performance collateral. Show primary action, current status, validation feedback and a recoverable error
 state.

 Commit engine
 Provide a dedicated screen or contextual panel for this workflow. Maker generates high-entropy salt locally,
 hashes canonical RFQ ID, maker, network, quantity, quote and salt. Show primary action, current status,
 validation feedback and a recoverable error state.

 Reveal console
 Provide a dedicated screen or contextual panel for this workflow. After commit close, reveal price and salt.
 Show primary action, current status, validation feedback and a recoverable error state.

 Winner selection
 Provide a dedicated screen or contextual panel for this workflow. Rank valid quotes by maximum net
 receive for fixed sell amount, enforce minimum receive and deterministic tie-break (commit sequence then
 maker ID). Show primary action, current status, validation feedback and a recoverable error state.

 Atomic settlement
 Provide a dedicated screen or contextual panel for this workflow. Winner escrows or authorizes buy asset
 according to explicit policy. Show primary action, current status, validation feedback and a recoverable
 error state.

 Default and penalties
 Provide a dedicated screen or contextual panel for this workflow. Publish non-reveal and winner-default
 penalties before commit. Show primary action, current status, validation feedback and a recoverable error
 state.

 Oracle risk guard
 Provide a dedicated screen or contextual panel for this workflow. Read supported reference feed,
 normalize decimals, enforce age and deviation limits. Show primary action, current status, validation

 feedback and a recoverable error state.

 Trading terminal
 Provide a dedicated screen or contextual panel for this workflow. Blotter with phase, pair, size, deadlines
 and status. Show primary action, current status, validation feedback and a recoverable error state.

 Global interaction rules: keyboard navigation, visible focus, skeleton loading, empty states with next action,
 confirmation for irreversible actions, copyable transaction IDs, responsive tables and reduced-motion
 support.

 Security, reliability and verification
 Threat model
 Untrusted browser, malicious tenant, compromised relayer, replayed events, stale data, malicious
 counterparties and unavailable RPC. Document what is public, encrypted and trusted.

 Authorization
 Deny by default; enforce tenant and role boundaries on every API; require contract authorization for asset
 movement. Never store wallet private keys on server.

 Financial invariants
 Conservation of funds, no double claims or credits, bounded refunds, exact integer arithmetic, atomic
 operations where required and deterministic state transitions.

 Operational resilience
 Durable event cursor, retries with backoff, dead-letter queue, reconciliation jobs, RPC outage indicators
 and direct recovery instructions. Monitor error rate and queue lag.

 Test matrix
 For every feature run happy path, invalid input, unauthorized actor, replay, concurrent request, network
 failure and recovery tests where applicable. Add property tests for balances and state transitions.

 Release gate
 Clean clone builds; no secrets in repository; dependency review; documented known limitations;
 independent audit before real funds. Verify supported protocol, passkeys, asset and oracle capabilities on
 target network.

 Launch, impact and judging evidence
 Pilot and impact
 Recruit 5-10 consenting target users for interviews and supervised testnet trials. Record baseline workflow
 time and errors, then compare against the product. Proposed measures: Valid quotes per RFQ, fill rate,
 price improvement versus reference, settlement failures, time to execution. Report sample size and
 observed results, not invented traction.

 Demo script
 A treasury requests a fixed-size asset exchange; three makers commit quotes, reveal after close, and the
 best eligible quote settles both legs atomically. Show the actual contract IDs and transaction hashes, then
 demonstrate one rejected unauthorized or invalid action and one recovery path. Keep demo under three
 minutes if submission rules permit.

 Judging evidence
 Working product (30): reproducible deployment and live transaction evidence. Innovation (25): explain the
 distinctive mechanism and its limits. Market fit (25): customer interviews and baseline comparison. Code
 quality (20): tests, architecture, security and clean-clone setup. Rubric taken from supplied blueprint, not
 independently verified.

 Definition of done
 Feature has reviewed code, passing acceptance tests, complete UI states, documented trust assumptions
 and reproducible evidence. Mark each feature planned, implemented, tested or deployed; only deployed
 and verified flows appear in the submission as working.

 Sources and assumptions
 Based on the supplied 2026 Major Blockchain Hackathon Winners / Stellar Full Orbit Blueprint, sections 1
 and 5, and the prior five-page product blueprint. Expanded requirements, architecture, priorities and
 metrics are proposed design decisions. No repository, protocol compatibility, external partner or market
 demand has been independently validated.



# 2026 Stellar protocol implementation mandate (v4; overrides conflicting earlier assumptions)
Official Stellar software-version records confirm Protocol 30 mainnet activation on November 23, 2026. Start with Rust SDK 30.0.0, CLI 30.0.1 and JS SDK 17.4.0 as documented baselines; check current patches and pin tested versions. Verify RPC network identity, protocol, SDK feature exposure and resource limits before coding. Use testnet, not mainnet funds.
## Protocol coverage and ownership
- P25 CAP-74 BN254 and CAP-75 Poseidon/Poseidon2: CloakPay proof verification and payroll commitments; SealQuote sealed quotes; SottoLink invoice commitments. Use canonical field encoding, domain separation, random salts and cross-language test vectors. Poseidon is a hash primitive, not encryption.
- P26 CAP-80 additional BN254 operations: CloakPay proof verifier optimization; measure actual costs. CAP-82 checked 256-bit arithmetic: SealQuote settlement calculations and overflow tests. CAP-78 limited TTL extensions: all projects, test expiry and restoration. CAP-79 muxed address conversion: SottoLink address handling, verify supported address types. CAP-73 SAC balance creation: evaluate recipient onboarding where applicable. CAP-77 network-configured freezes are validator/network controls, not an application freeze API.
- P27 CAP-71 authentication delegation and address-bound credentials: CloakPay scoped payroll approvals, SealQuote trading mandates, SottoLink cashier permissions. Prove scope, expiry, revocation and replay rejection; use supported credential formats. P-256 passkey verification predates 2026 (P21); integrate it with new account authorization rather than claiming it is new.
- P28 CAP-85 externally managed executables: SottoLink merchant account fleet upgrade pilot, CloakPay tenant vault fleet as later work. Require authorized upgrade, migration tests and documented rollback limits. CAP-86 sparse symbol-keyed maps: versioned contract state migration across all three. CAP-83 consensus improvements are network-level benefits, not app features.
- P29 security release: no new CAPs; use patched compatible software.
- P30 CAP-84 muxed contract W addresses: SottoLink primary integration, CloakPay treasury deposit routing. CAP-87 ML-DSA signature verification: CloakPay treasury approval and SealQuote institutional authorization pilot. CAP-88 millisecond ledger timestamps: SealQuote auction evidence, SottoLink receipt indexing. Verify contract-level clock exposure; legacy closeTime remains seconds. Do not promise millisecond execution or faster finality. ML-DSA protects selected contract authorization, not all Stellar transactions; network signatures remain Ed25519.
## Mandatory implementation and evidence workflow
Create docs/STELLAR_2026.md with CAP, feature owner, user benefit, exact SDK API, network, contract ID, test cases, transaction hashes, measured resource cost, status and limitations. Create isolated compatibility spikes before integrating. Keep unsupported features marked blocked; never replace a native feature with a mock and claim native support. Record successful and rejected transactions, clean-clone commands and reproducible test fixtures. Include a protocol feature panel in the demo and README linking actual evidence. Test wrong network, malformed input, replay, insufficient balance, unauthorized calls, expired authorization, resource exhaustion and recovery. Benchmark fees and ledger confirmation using observed values, not promises. Prioritize the project-specific P0 integrations below; complete advanced features after the working vertical slice. No protocol coverage target overrides correctness or security.
## Official references
https://stellar.org/protocol-upgrades
https://stellar.org/blog/developers/introducing-bell-protocol-30-on-stellar
https://stellar.org/blog/developers/introducing-adapter-protocol-28-on-stellar
https://github.com/stellar/stellar-docs/blob/main/docs/networks/software-versions.mdx
https://developers.stellar.org/docs

## SealQuote implementation backlog
P0: commit-reveal RFQ using Poseidon with RFQ ID, maker, asset pair, integer price, quantity and random salt; bind commitment to maker and reject mismatched reveal. Use CAP-82 checked arithmetic for decimal normalization, rounding and settlement; test maximum values and overflow. Lock collateral, enforce commit/reveal windows using verified ledger clock semantics, settle both legs atomically, and refund or penalize non-reveal according to published rules. P0: CAP-88 index millisecond ledger timestamps using updated SDK/XDR; if contract clock is seconds, enforce deadlines in seconds and label UI precision correctly. P1: CAP-71 delegated maker authorization scoped by asset, amount, expiry and RFQ; test revocation and replay. P1: ML-DSA approval for institutional settlement mandates; test altered intent, wrong key, nonce reuse and recovery. P2: BN254 proof of quote eligibility only if it provides genuine confidentiality benefit beyond commit-reveal. Quotes become public on reveal; disclose this. Demo: three competing bids, invalid reveal rejection, deterministic winner, atomic settlement, collateral refund and ledger timing evidence.
