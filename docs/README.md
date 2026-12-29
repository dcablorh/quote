# SealQuote docs — start here

SealQuote lets a business ask several dealers for a price on a trade and keeps
every offer hidden until bidding closes. This page explains each document in
plain words so you can find what you need.

## If you have five minutes

| Read this | Why |
| --- | --- |
| [`../README.md`](../README.md) | What the product does, how to run it locally, and the real test network results. |
| [`DEMO.md`](DEMO.md) | A 3-minute walkthrough of the browser demo and the recorded test network run. |
| [`SealQuote.html`](SealQuote.html) | A standalone, clickable story of the auction that opens in any browser. |
| [`STELLAR_2026.md`](STELLAR_2026.md) | What was actually run on the Stellar test network: program ID, every transaction hash, ledger number and fee, plus the feature list. |

## If you are checking the work

| Read this | Why |
| --- | --- |
| [`CIRCLE_TESTNET_ASSET.md`](CIRCLE_TESTNET_ASSET.md) | The separate test on Stellar using Circle's practice USDC. |
| [`QA_NEW_ACCOUNTS.md`](QA_NEW_ACCOUNTS.md) | How to test with extra pretend businesses and dealers on your own computer. |
| [`BUILD_STATUS.md`](BUILD_STATUS.md) | A checklist of each requirement, whether it is built and tested, and what is still missing. |
| [`STELLAR_PREVIOUS_DEPLOYMENT.md`](STELLAR_PREVIOUS_DEPLOYMENT.md) | Earlier two-dealer test network run, kept for reference. |
| [`COMPATIBILITY.md`](COMPATIBILITY.md) | Which library and protocol versions were checked, and what was learned about each. |

## If you are changing the code

| Read this | Why |
| --- | --- |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | How the website, the server code, the shared rules packages and the Stellar program fit together. |
| [`TRUST_MODEL.md`](TRUST_MODEL.md) | What is trusted, what is public, what is stored where, and how failures are handled. |
| [`RUNBOOK.md`](RUNBOOK.md) | How to run, deploy, recover and debug the system. |
| [`DESIGN.md`](DESIGN.md) | Colour, layout, typography and interaction rules for the screens. |
| [`HANDOFF.md`](HANDOFF.md) | Notes for whoever picks the project up next. |
| [`ADR/`](ADR/) | Short records of the big technical choices and why they were made. |

## Words used in the docs

- **Request (RFQ):** a business asking for prices on one fixed-size trade.
- **Dealer (maker):** someone allowed to bid on a request.
- **Seal (commitment):** a fingerprint of an offer. It hides the offer but locks it, so the dealer cannot change it later.
- **Open (reveal):** a dealer showing the offer and secret code behind their seal.
- **Settle:** both sides of the trade move at the same moment, or nothing moves.
- **Pretend ledger (`local-sim`):** a built-in simulator used by the browser demo. It is always labelled on screen and is not Stellar.
- **Test network:** Stellar's practice network. Real transactions, but play money only.
- **Program ID:** the address of the rules program on the test network.
- **Stroop:** the smallest unit of XLM; 10,000,000 stroops = 1 XLM.
