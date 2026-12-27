# SealQuote redesign — 27 December 2026

Baseline reviewed: main `ce6c6e932dc8e166561ac2a70bd96d847d655216`.

## Scope and approach

DoItWell redesign mode with master resource catalog. Public landing, auction preview, shared navigation, light/dark tokens, original brand artwork, terminal empty-state and counts, developer evidence/readability. Comparable products: Tradeweb RFQ and lifecycle, Mercury Insights, Emil Kowalski's interaction guidance. See root DESIGN.md for links, design principles and font licensing. No stock visual assets or additional UI framework.

Before state: the short centered public landing described the auction, but had limited information architecture and a static-looking preview; the sidebar had no compact view, and the Developer page contained long identifiers that can force narrow-screen overflow. The standard headless-browser executable was unavailable during baseline capture; baseline characterization is from source inspection. An independently packaged headless browser was used for post-change verification.

Preserve: demo member selection and role restrictions, local simulator labels and test-network wallet distinction, exact stored request and commitment data, deadlines, reference feed disclosure, all API routes, collateral and settlement semantics. No backend or smart-contract source changes; no mainnet or live wallet transactions.

## Verification

Production build, existing domain (31), Stellar adapter (21), worker (4) and local API (12) test suites. Browser sweep uses the actual production app at 360, 768 and 1440 pixels and reduced-motion mode, on isolated seeded simulator data. Test controls include staged preview, quote amount hiding, FAQ, drawer/Escape, desktop compact rail, theme toggle, demo role switch, and the visible role-aware RFQ CTA. For detailed verification outcomes see the delivery record.

Results: production build passed including TypeScript. All 56 domain/Stellar/worker tests and all 12 API tests passed. All 30 route/viewport checks (10 routes × 3 widths) returned HTTP 200 with no document-level or main-content overflow and no captured page errors. The first sweep found Developer overflow at 360 and 768px; full identifiers now wrap, while tables scroll locally. Retest passed. Seal, reveal, settle and return-to-seal interactions, FAQ, mobile drawer and Escape, desktop collapse/expand, light/dark toggle, user role switch and role-aware terminal creation CTA passed at tested widths.

Additional populated RFQ terminal checks at 360, 768, 1440 pixels passed after restarting the app against the same simulator ledger written by API tests. **Existing functional caveat:** in the uninterrupted production process, the terminal initially remained empty even after the API tests created requests (the JSON file contained four RFQs). A cold restart recovered the populated views. This is consistent with the existing process-local store cache and is a follow-up functional issue; it was not masked or repaired in this visual milestone. The UI and API tests used fictional ledger data only. No live wallet or hosted deployment was tested.

Remaining: dedicated screen-level refinements against populated states for Maker, risk, analytics, collateral, settings and wallet test-network console; actual wallet/provider integration and production access/security gates. This first milestone is ready for design review, not production sign-off.
