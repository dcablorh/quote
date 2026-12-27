# SealQuote

**SealQuote lets a business ask several dealers for a price on a trade, and keeps every offer hidden until bidding closes, so nobody can peek at or copy another dealer's offer.**

The business says what it wants to sell and locks that money in the app. Dealers who are allowed to bid lock a deposit and send a sealed offer. The seal is a digital fingerprint of the offer, so the offer stays hidden but the dealer cannot change it later. When bidding closes, each dealer opens their seal. The best offer wins: the one that gives the business the most money back. If two offers are equal, the one sealed first wins, and if they are still equal, the dealer's own details decide. The order in which offers are opened never matters. Then both sides of the trade happen together, all at once, but only after the app checks that the reference price is recent and close to the agreed price. Failure to reveal a valid offer or settle as the winner can incur the penalty agreed in the individual auction ticket.

## Try it in two minutes (no wallet needed)

The website has a built-in pretend ledger labelled `LOCAL-SIM · simulated`, so you can play every role in one browser:

```bash
pnpm install
pnpm --filter @sealquote/web build
pnpm --filter @sealquote/web start     # open http://localhost:3100/terminal
```

1. Activate the previewed demo role or choose a different person in the top bar (for example **Dana Okafor — Treasury Trader**).
2. Open **New RFQ**, review the exact amount, then confirm the simulated lock.
3. Switch to each of the three dealers and seal a quote on the **Maker desk**.
4. Advance the clock, reveal the quotes, pick the winner and settle.

The full walkthrough is in `docs/DEMO.md`. A self-contained, clickable story of the same flow is in `docs/SealQuote.html`.

## The rules on the real Stellar test network

The program that runs the rules (`contracts/sealquote/src/lib.rs`) is built, tested (5 of 5 Rust tests pass), and live on the **Stellar test network**, a practice copy of Stellar that uses no real money:

- **Program ID (latest):** [`CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ`](https://stellar.expert/explorer/testnet/contract/CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ)
- **Fingerprint of the built program (WASM SHA-256):** `8f69a8e813a07abe7e16bc831c812ae20f4750d23764e51e13c037f4c3266af0`
- **Earlier program:** [`CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G`](https://stellar.expert/explorer/testnet/contract/CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G) — see [`docs/STELLAR_PREVIOUS_DEPLOYMENT.md`](docs/STELLAR_PREVIOUS_DEPLOYMENT.md).
- **Checked runs:** 20 confirmed transactions on the latest program, covering the whole three-dealer auction from setup to refund, with every fee recorded. The run covers:
  - **Setup:** the program is uploaded and deployed, a test token is created, and the treasury, three dealers and a reference price signer are funded.
  - **One request with three dealers:** the business opens a request and locks its money (`open_rfq`). Three dealers seal offers one after another (`commit`), each locking a deposit. All three later open their seals (`reveal`).
  - **Pick the winner:** the best offer is chosen (`finalize`), a fresh reference price is published (`publish_price`), and both sides of the trade happen at once (`settle`).
  - **Money back out:** an honest dealer who lost gets their deposit back, and the dealer whose offer was rejected gets theirs back less the penalty. The program ends with no money left inside it.
- **Total network fees for the whole run:** `695,318` stroops (about 0.07 XLM).

| Step | Transaction | Ledger | Fee (stroops) |
| --- | --- | --- | --- |
| Upload program | [`73cbb693...9d45`](https://stellar.expert/explorer/testnet/tx/73cbb6934de26ff2b5d7b468608f9f93c824f58fbccdab86c793454b1c709d45) | 6455357 | 75,841 |
| Deploy program | [`6defcb67...4d25`](https://stellar.expert/explorer/testnet/tx/6defcb67c4b7e187c5a6590435ea0d9999d41de9bdcd00198a95cfd6f6384d25) | 6455358 | 14,953 |
| Create test token | [`0dea06b0...928a8`](https://stellar.expert/explorer/testnet/tx/0dea06b00ecebb88df3be75996bf5a0e72e829a97e9940156a202f9fcd4928a8) | 6455359 | 51,711 |
| Trustlines and funding | [`d795d669...c785`](https://stellar.expert/explorer/testnet/tx/d795d669c5c08639339b10fbca9a6302505e342d69c7c6d16348541d82f2c785) (+3 more) | 6455360–6455364 | 700 |
| Open request | [`740731de...a96`](https://stellar.expert/explorer/testnet/tx/740731de078f1c5f329cbd7bf28edc2b307bef9dc1521e2a2104e92be945fa96) | 6455365 | 221,722 |
| Dealer 1 seals | [`d1d6be51...c7db`](https://stellar.expert/explorer/testnet/tx/d1d6be51932677a2f0798e3c0d33b9b2f83a281310c5aa6109bb3387802dc7db) | 6455366 | 64,109 |
| Dealer 2 seals | [`641975af...fddb`](https://stellar.expert/explorer/testnet/tx/641975af066ee7a2ddd61ee6fcd8faa178ebb0a32b11e561d311daa0bd34fddb) | 6455367 | 52,362 |
| Dealer 3 seals | [`79d2bdbe...95a1`](https://stellar.expert/explorer/testnet/tx/79d2bdbe05d0b23fb789e4e8d22faee98f9e56e19a9f5333624f8b3dccf595a1) | 6455368 | 52,382 |
| Dealer 1 opens | [`68c6fe00...6f2`](https://stellar.expert/explorer/testnet/tx/68c6fe001041ffecc713e514eae1730ebfc6ca693843cbc1694a821c0fbf56f2) | 6455378 | 5,861 |
| Dealer 2 opens | [`9719eb93...066`](https://stellar.expert/explorer/testnet/tx/9719eb93040444a4bc7573252275f9f8cf145a6c9e17184cc9681284801e8066) | 6455379 | 5,859 |
| Dealer 3 opens | [`17cb2a90...d2c`](https://stellar.expert/explorer/testnet/tx/17cb2a90d4ef12c715f11ac1c2571bb1afaeef2b08be37dfc06236c12f941d2c) | 6455381 | 5,861 |
| Pick the winner | [`fd831193...1e0`](https://stellar.expert/explorer/testnet/tx/fd831193e668c3ee1bc22314f5965f45b762b9ba23c4966753791d2ac96e51e0) | 6455389 | 8,746 |
| Publish fresh price | [`91b041bb...c9a`](https://stellar.expert/explorer/testnet/tx/91b041bb116e75ac0fcb61cadb294a01de6727c1c96938035c8ffe162d48cc9a) | 6455390 | 4,020 |
| Settle both sides | [`e831c914...ca5`](https://stellar.expert/explorer/testnet/tx/e831c914b694c4b49fd836fc398edfdfe004479dd6d3d7f66efa6f8fe5d15ca5) | 6455391 | 112,258 |
| Refund honest loser | [`28d0fe3c...cbd`](https://stellar.expert/explorer/testnet/tx/28d0fe3ced4418da550db2fa6b4d411d338d7d1d0d82880ebeb3d79b1ca1dcbd) | 6455392 | 8,112 |
| Refund rejected dealer less penalty | [`17d91f04...13b`](https://stellar.expert/explorer/testnet/tx/17d91f04659b636b41a4e883534965c45d48940bcacc3e4449a39e300ecb213b) | 6455393 | 10,821 |

The run ended in state `Settled` with `0` left in the program: the treasury received `10.1` test tokens, the winning dealer received `9.9`, and both refunds were paid. Full notes are in `docs/STELLAR_2026.md`. The raw run record stays on the machine that ran it at `.data/testnet-demo-verified.jsonl` (not committed).

## What is in this repository

- `contracts/sealquote/`: the program on Stellar that enforces the rules, written in Rust (built for Stellar Protocol 30, `soroban-sdk 30.1.0`, `soroban-poseidon v30.0.0`).
- `packages/domain/`: makes the sealed offers (a two-step fingerprint using Poseidon on BN254: `poseidon5` + `poseidon5`, then `poseidon2`), does exact money maths that cannot overflow, tracks each request's status, picks the winner by the fixed rules, checks the reference price, and controls who is allowed to do what.
- `packages/stellar/`: a pretend ledger (`LocalLedger`) for quick demos with several roles on the website, plus a connector (`SorobanTestnetClient`) to the live Stellar test network (`@stellar/stellar-sdk 17.5.0`).
- `packages/ui/`: shared screen parts.
- `apps/web/`: the website (Next.js 16) with `/terminal`, `/maker`, `/rfqs/new`, `/collateral`, `/risk`, `/analytics`, `/developers`, `/settings`, `/testnet`, and its server routes (`/api/*`, including the live `/api/testnet`).
- `apps/worker/`: a background job that checks the records still follow the rules.
- `docs/`: a plain-language guide to every document ([`docs/README.md`](docs/README.md)), plus the build status, design notes, protocol evidence, the demo script and the standalone HTML walkthrough.

## Run the tests yourself

```bash
pnpm install
pnpm --filter @sealquote/domain test     # 31 tests
pnpm --filter @sealquote/stellar test    # 21 tests
pnpm --filter @sealquote/worker test     # 4 tests
pnpm --filter @sealquote/web build
pnpm --filter @sealquote/web start       # leave this running on port 3100
pnpm --filter @sealquote/e2e test        # 12 API tests against the running site
node scripts/lint.mjs
```

### The program on Stellar

```bash
cd contracts/sealquote
cargo test
stellar contract build
```

## What is simulated or not built yet

- **The website demo uses a pretend ledger.** The demo where you switch roles runs on the `local-sim` pretend ledger, and the screen shows a badge saying so. This lets you act as the business, 3 dealers, a risk officer, and an admin without needing 5 browser wallets. The real checks against the Stellar test network are in the table above and on `/developers` and `GET /api/testnet`. The `/testnet` page lets you connect a Stellar wallet and sign the same steps on the test network.
- **The reference price in the demo is a sample.** In `local-sim`, the price is a fixed sample labelled `fixture — not live`. On the test network, the trade step (`settle`) checks that the price given to it is recent (`oracle_max_age`) and not too far off (`oracle_max_dev_bps`). The signer must be the authorised price signer chosen when the request was opened. Connecting a live, shared market feed is planned but not built.
- **Saved data and sign-in are for demos.** The app saves data in a JSON file (`/tmp/sealquote-data` on Vercel) and uses ready-made demo sign-ins. The PostgreSQL database setup (`apps/web/db/migrations/0001_init.sql`) and Docker Compose are included for reference but are not connected to the running app.
- **Secret codes are stored without encryption.** The secret codes that open each seal are kept in the browser's `localStorage` without encryption. You can export a JSON backup.
- **Planned items that are not built:** delegated approvals (CAP-71), quantum-safe approvals (CAP-87, ML-DSA), millisecond ledger times (CAP-88), rules for keeping stored data alive (CAP-78), sending signed notices to other apps, and Playwright browser tests.
- **Not for real money.** This works on the test network and the pretend ledger only. It has not been audited for real use or real funds.
