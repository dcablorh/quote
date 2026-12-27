# SealQuote — design system

**Direction:** a private auction expressed through a printed trading ledger. Brand mark: original six-sided seal with a symmetric quote fold. The existing product name and protocol are unchanged.

## Visual language

- Editorial public site: warm paper #F5F4EB; forest ink #182820; pale market lime #DCEAA6; line #D4D7C9. Tonal paper/olive gradients and fine ruled grid are confined to the hero and evidence section. No purple glows, glass, decorative 3D or stock illustrations.
- Workspace light: canvas #F5F4EF, surface #FDFCF8, secondary #EDEEE4, ink #1D2B22, muted #556154, line #D1D6C7, interactive forest #344D35; selected #DBE6C7. Dark mode uses deep forest and light ink. Semantic positive, negative and warning colors are reserved for actual states.
- Type: self-hosted Manrope Variable for interface and body, Newsreader Variable for editorial and page titles, existing monospace with tabular numerals for amounts and ledgers. Both typefaces installed as exact Fontsource 6.0.0 dependencies (SIL OFL 1.1 licenses in package distributions); no runtime CDN.
- Spacing: 4px base; 8/12/16/24/32/48/64. Public sections use generous fluid padding. Controls at least 44px; thin borders, modest radii, limited elevation; normal content is mostly flat.
- Navigation: explicit persistent desktop icon rail, expanded by default; the sidebar toggle supports reducing it to 74px. Text labels remain accessible when hidden, mobile uses an explicit drawer with Escape and focus return. Demo member, network and theme controls stay available; no wallet actions are hidden behind decoration.
- Motion: original sealed-envelope preview changes only when the user chooses Seal, Reveal or Settle; small entrance and press effects; no animation delays a confirmation. Respect reduced motion. No prices are visible in the illustrative sealed stage.
- Status: retain actual local simulation versus Stellar test network distinction; no redundant promotional badges. Exact amounts, timestamps, risk warnings, validation errors and quote privacy rules remain in the existing flows. Do not imply a demo action or prepared wallet transaction settled real money.

## Migration & verification

The initial redesign changes the public landing, reusable shell and token styles (all existing workspace routes). It preserves API/data contracts, wallet handoffs, role gates, RFQ form/actions, collateral, risk and analytics semantics. Rich landing content explains the process, participants and documented network evidence. Individual workspace data flows remain unchanged unless separately tested. No contract or production deployment changes.

References consulted for principles, not copied UI: [Tradeweb RFQ](https://www.tradeweb.com/newsroom/media-center/insights/video/what-is-a-request-for-quote/), [Tradeweb trading lifecycle](https://www.tradeweb.com/our-markets/institutional/trade-cycle/), [Mercury insights](https://mercury.com/insights), [Emil Kowalski's animation tips](https://emilkowal.ski/ui/7-practical-animation-tips). DoItWell master resource catalog consulted for typography, visual hierarchy, interface design and restrained motion; existing React/Tailwind/CSS reused, original SVG and CSS artwork, no animation framework. See docs/DESIGN.md for earlier baseline.

The terminal also exposes a compact count strip using actual visible RFQs, open auctions and settled requests. Its empty selected-ticket panel provides a three-step start guide, while existing RFQ creation permissions are unchanged.
Developer evidence now wraps full contract/token identifiers on small screens and retains keyboard-focusable scroll regions for wide tables. Its program description reads the current deployment record rather than the earlier number of confirmed transactions.
