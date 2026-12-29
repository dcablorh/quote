# SealQuote — design system

**Current direction (third pass):** architectural white editorial, following the user-provided Attio style reference. Keep the original six-sided SealQuote mark and distinct sealed-auction product; do not imitate Attio proprietary assets or testimonials.

## Visual language

- **Light:** white #FFFFFF canvas and surfaces, #F4F5F6 secondary paper, ink #1C1D1F, muted #60646B, #E4E7EC borders. Graphite #232529 primary controls with white foreground; cobalt #266DF0 as the single brand accent. Derived cobalt #1E59C3 for small text and #EDF3FF selected backgrounds; ensure contrast on tinted surfaces. Positive #17643D, negative #A12632 and warning #825018 communicate genuine outcomes only. Quiet low-opacity blue-grey shadows beneath elevated content and product preview.
- **Dark:** #17191D canvas, #1E2126 surface, #282C33 second surface, #F4F5F6 text, #B7BFCA muted, #3A414C divider; light inverted primary with #232529 text and brighter cobalt #82A9FF/#9CBBFF. Semantic tones remain independently legible.
- **Type:** locally served Inter Variable (interface) with ss03 and Inter Tight Variable (display), exact Fontsource 6.0.0, SIL OFL 1.1. 600 weight and tight tracking for headings, 400–550 body/actions, tabular amounts and mono identifiers. No testimonials to justify serif pullquotes. Marketing titles 44–76px responsive; section headings 39–64px; workspace titles 34–48px.
- **Spacing and radius:** 4px base; 8/12/16/24/32/48/64. Public content capped at 1440px, 72–120px section rhythm. Controls ≥44px touch targets, 10px radius, cards 11–14px, chips 7px.
- **Navigation:** desktop icon rail, manual collapse to 74px; light monochrome sidebar with subtle cobalt active state. Mobile drawer with Escape and focus return. Demo member, network, and theme remain accessible.
- **Marketing:** centered truthful headline and primary/secondary actions, actual interactive sealed auction in original app-like product preview below. Link preview sidebar to real working pages; no fake controls, logos or claims. Process, roles, test-network receipt, FAQ, final CTA and black footer remain. Cool blue low-opacity shadow localized to the product frame.
- **Motion:** original sealed bid preview responds to user choosing Seal, Reveal or Settle, with small 150–200ms feedback, no delay on financial confirmation and no auto-reveal. Honor reduced motion.
- **State:** distinguish local fixture simulation and wallet-signed Stellar Testnet. Exact amounts, timestamps, risk warnings, validation errors, quote privacy and confirmation safeguards remain. No real-fund settlement or production audit claim.

## Migration & verification

The initial redesign changes the public landing, reusable shell and token styles (all existing workspace routes). It preserves API/data contracts, wallet handoffs, role gates, RFQ form/actions, collateral, risk and analytics semantics. Rich landing content explains the process, participants and documented network evidence. Individual workspace data flows remain unchanged unless separately tested. No contract or production deployment changes.

References consulted for principles, not copied UI: [Tradeweb RFQ](https://www.tradeweb.com/newsroom/media-center/insights/video/what-is-a-request-for-quote/), [Tradeweb trading lifecycle](https://www.tradeweb.com/our-markets/institutional/trade-cycle/), [Mercury insights](https://mercury.com/insights), [Emil Kowalski's animation tips](https://emilkowal.ski/ui/7-practical-animation-tips). DoItWell master resource catalog consulted for typography, visual hierarchy, interface design and restrained motion; existing React/Tailwind/CSS reused, original SVG and CSS artwork, no animation framework. See docs/DESIGN.md for earlier baseline.

The terminal also exposes a compact count strip using actual visible RFQs, open auctions and settled requests. Its empty selected-ticket panel provides a three-step start guide, while existing RFQ creation permissions are unchanged.
Developer evidence now wraps full contract/token identifiers on small screens and retains keyboard-focusable scroll regions for wide tables. Its program description reads the current deployment record rather than the earlier number of confirmed transactions.

## Workspace transformation — second pass

The product is a desk, not a price ticker. Lead with the current role, exact terms, permissions and phase, then put the action beside its consequences. Keep the established SealQuote wordmark and use the canonical current white/graphite/cobalt direction and locally served Inter type. The landing's existing complete visitor journey and interactive seal are retained; the terminal, ticket, maker, controls and evidence screens now have a second level of purpose-built UI.

- Each working area uses a numbered section label, editorial title, short task copy and at most one leading route action. Remove header decoration on operational pages after the user spacing review; use genuine context or a route action instead.
- Use a metric strip or asset-specific balance cards for actual recorded numbers. Analytics shows fill rate and improvement only when a corresponding observation exists. Ratio bars represent actual utilization; exact percentages are always visible. Never add balances across assets.
- Filter and search the request book in place without changing authorization or hiding selected detail; supply a clear-filter empty state. Selected cards have both border and selection treatment. Risk exceptions, reference source, and stale/fixture disclosures are always explicit.
- The RFQ form uses numbered sections and a sticky review panel on desktop, stacked on mobile. Review uses integer-safe decimal parsing, explicit asset and fee details, and a native modal dialog for simulated lock confirmation. Cancellation and irreversible ledger actions use the same dialog and retain exact asset/amount, network and contract. Escape and Go back dismiss without mutation; pending actions disable further submission. Keep draft values after a rejected request. Shared fields mark errors and link descriptions; buttons announce loading.
- Maker desk differentiates ready-to-commit/reveal/history, shows a backup action after a successful commit, and describes browser localStorage accurately as unencrypted. Bid visibility stays explicit, no unrevealed values added to any UI. Copy controls report success or failure instead of implying clipboard writes always work.
- Group the existing navigation into trading, operations and protocol; active request detail remains in Terminal. Keep the compact sidebar preference, mobile drawer, focus, and reduced-motion handling. Signed-in demo identity is explicit; default preview must be activated before simulated writes. Testnet uses a separate wallet flow and keeps signing confirmation.
- Loading skeletons, no-results states, role-gated guidance, retryable route error, accessible scroll regions and readable long identifiers are shared system elements. Motion is 120–180ms, quick and feedback-led; reduced motion disables non-essential animation. Dialog, button feedback and analytics are the only newly introduced motion surfaces; no new animation or chart library.

Implementation: `globals.css`, `WorkspaceKit.tsx`, `WorkspaceLoading.tsx`, `ConfirmDialog.tsx`, `CopyValue.tsx`, `RfqBlotter.tsx`, existing route components and `packages/ui/src/index.tsx`. Permission and cash-handling safeguards remain in AGENTS.md and underlying APIs/contracts.

Third-pass provenance and actual verification: docs/doitwell/architectural-redesign.md. Earlier workspace-transformation.md is historical forest-paper evidence, not current palette.

## Desktop breathing room — user review revision

The terminal uses a single generous empty-state canvas rather than redundant nested cards. Populated request book and selected detail form a spacious two-column workspace (≥1180px); reference feed, policy and simulation controls occupy a separate section beneath. New RFQ has a two-column form/review only at wide desktop sizes, 24–28px card/field grouping, distinctly labeled time windows, collateral/penalties and execution fee, and an airy exact review panel. Desktop app gutters up to 48px, sections 32px, card padding 24px, 46–48px inputs, 12px table-row breathing room. Working headings place an actual route action to the right rather than decorative seal stamps; mobile stacks all task content with smaller 16px gutters and 20–24px gaps. Preserve every financial field, role gate and explicit confirmation.

## 29 December — audit and polish

The revised ticket keeps the existing design system and uses the native dialog and shared fields (no new design dependencies). An explicit in-tab draft status and discard action sit above the form. Current available balance and remaining policy headroom are visible, invalid policy input cannot enter review, and the final review lists every material term with gross/net context. The risk table distinguishes taker limits from maker collateral, and role-inappropriate navigation does not advertise unavailable actions. Modal focus remains within the controls and returns to the triggering action after cancellation.
