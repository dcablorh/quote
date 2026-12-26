# SealQuote

**SealQuote lets a business ask several dealers for a price on a trade, and keeps every offer hidden until bidding closes, so nobody can peek at or copy another dealer's offer.**

The business says what it wants to sell and locks that money in the app. Dealers who are allowed to bid lock a deposit and send a sealed offer. The seal is a digital fingerprint of the offer, so the offer stays hidden but the dealer cannot change it later. When bidding closes, each dealer opens their seal. The best offer wins: the one that gives the business the most money back. If two offers are equal, the one sealed first wins, and if they are still equal, the dealer's own details decide. The order in which offers are opened never matters. Then both sides of the trade happen together, all at once, but only after the app checks that the reference price is recent and close to the agreed price. A dealer who does not open their offer, changes it, or fails to settle loses 20% of their deposit.

## Live app and test network checks

- **Live web app:** [https://sealquote-one.vercel.app](https://sealquote-one.vercel.app) (developer and test network panel: [`/developers`](https://sealquote-one.vercel.app/developers), live network status: [`/api/testnet`](https://sealquote-one.vercel.app/api/testnet))

The program that runs the rules (`contracts/sealquote/src/lib.rs`) is built, tested (7 of 7 Rust tests pass), and live on the **Stellar test network**, a practice copy of Stellar that uses no real money:

- **Program ID:** [`CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G`](https://stellar.expert/explorer/testnet/contract/CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G)
- **Fingerprint of the built program (WASM SHA-256):** `646cb1bd87af4c7545ddaf13d6dc95d5a1ff2e97601b0b1b0cc1e47f2d2190dd` (67,931 bytes)
- **Test tokens on the test network:** `tUSDC` (`CAZS2IQB5HUMOYX64SPS3I2ADQ3Z4RWQW4MUPYKOVP6EYAHNJIRRUOBS`), `tEURC` (`CDUW7VSMXZEH5Q2ITVZ3N76CZPU67AYQUWXNOV7IBC3EEHZEPVMMUAH5`), `tCOL` (`CDKQMQIVZ6OB4G76J7COIHLC4F5MEGOQJTLUWGQIM63QKI4O4QLNVRJQ`)
- **Checked runs:** 10 confirmed transactions on the test network, plus 1 checked case where a trade was refused because the reference price was too old (`Error(Contract, #10)`). The notes in `docs/STELLAR_2026.md` list that refusal as simulated. The runs cover:
  - **Request #1:** the business opens a request and locks its money (`open_rfq`). Two dealers send sealed offers (`commit`). The seals made by the website match the seals made by the program exactly (the program's `compute_commitment` check). One dealer opens a true offer (`reveal`, accepted) and the other opens a changed offer (`reveal`, rejected). The winner is picked (`finalize`): the first dealer wins, and the dealer who changed their offer loses 20% of their deposit. A trade using an old reference price is refused. A trade using a fresh price then goes through, both sides at once, and every fee adds up exactly.
  - **Request #2:** the business opens a request (`open_rfq`), it runs out of time (`expire`), and all of the locked money goes back to the business (`refund`).

| Request | Step | Transaction |
| --- | --- | --- |
| #1 | Open request | [`ef148627...1fd6`](https://stellar.expert/explorer/testnet/tx/ef14862733c27e726f2cdc48995cb0c88cb53e8d176874fd95ddc762b8441fd6) |
| #1 | Sealed offer, dealer 1 | [`e7fb61e9...9872`](https://stellar.expert/explorer/testnet/tx/e7fb61e974522001d27cdc736946a068deaf456030e38a7a3d9a5eda267c9872) |
| #1 | Sealed offer, dealer 2 | [`80fe336c...172c`](https://stellar.expert/explorer/testnet/tx/80fe336c46443c91e00aea9e9d14e2b2b75b2e7d3c037770a99a11aed117172c) |
| #1 | Dealer 1 opens a true offer | [`1fe86168...87ff`](https://stellar.expert/explorer/testnet/tx/1fe86168920a27b4860ee3254dfb73b539f9f22360d18b31eec17972add387ff) |
| #1 | Dealer 2 opens a changed offer | [`2c97ead9...d94f`](https://stellar.expert/explorer/testnet/tx/2c97ead94ec0b4dfca402fa5303bdcc69cf9b46c49fe76f13faa96be1e4bd94f) |
| #1 | Pick the winner | [`651c3c6d...8894`](https://stellar.expert/explorer/testnet/tx/651c3c6dde96e7259b7d2f4ebc104d67dd807c4d56ba8bcd67d1193686e48894) |
| #1 | Trade with a fresh price | [`d080429f...bd61`](https://stellar.expert/explorer/testnet/tx/d080429f142b44438290e723592b600c7a6178364ba63b33bc860178ad1cbd61) |
| #2 | Open request | [`96e08758...7166`](https://stellar.expert/explorer/testnet/tx/96e087589cf8a4b18bda737e1cb53d29eb70bffa204729bd8aedc1aa21557166) |
| #2 | Request runs out of time | [`40229ae5...4bdf`](https://stellar.expert/explorer/testnet/tx/40229ae5221092e6a0cbddc9f9955d2b6ce1ab14da0e98ab31e734ba9a284bdf) |
| #2 | Money returned | [`bec393ce...798d`](https://stellar.expert/explorer/testnet/tx/bec393ce27cebb772a4eff9bbdff53b971c36cb272ffda566285b0fa6e1d798d) |

Full transaction hashes and explorer links are in `docs/STELLAR_2026.md`, and they are also shown live at `/developers` and `GET /api/testnet`.

## What is in this repository

- `contracts/sealquote/`: the program on Stellar that enforces the rules, written in Rust (built for Stellar Protocol 30, `soroban-sdk 30.1.0`, `soroban-poseidon v30.0.0`).
- `packages/domain/`: makes the sealed offers (a two-step fingerprint using Poseidon on BN254: `poseidon5` + `poseidon5`, then `poseidon2`), does exact money maths that cannot overflow, tracks each request's status, picks the winner by the fixed rules, checks the reference price, and controls who is allowed to do what.
- `packages/stellar/`: a pretend ledger (`LocalLedger`) for quick demos with several roles on the website, plus a connector (`SorobanTestnetClient`) to the live Stellar test network (`@stellar/stellar-sdk 17.5.0`).
- `packages/ui/`: shared screen parts.
- `apps/web/`: the website (Next.js 16) with `/terminal`, `/maker`, `/rfqs/new`, `/collateral`, `/risk`, `/analytics`, `/developers`, `/settings`, and its server routes (`/api/*`, including the live `/api/testnet`).
- `apps/worker/`: a background job that checks the records still follow the rules.

## Run it on your computer

```bash
pnpm install
pnpm --filter @sealquote/domain test
pnpm --filter @sealquote/stellar test
pnpm --filter @sealquote/worker test
pnpm --filter @sealquote/web build
pnpm --filter @sealquote/web start     # http://localhost:3100
pnpm --filter @sealquote/e2e test      # run while the website is running
node scripts/lint.mjs
```

### The program on Stellar

```bash
cd contracts/sealquote
cargo test
stellar contract build
```

## What is simulated or not built yet

- **The website demo uses a pretend ledger.** The demo where you switch roles runs on the `local-sim` pretend ledger, and the screen shows a badge saying so. This lets judges act as the business, 3 dealers, a risk officer, and an admin without needing 5 browser wallets. The real checks against the Stellar test network, and the network status, are on `/developers` and `GET /api/testnet`.
- **The reference price in the demo is a sample.** In `local-sim`, the price is a fixed sample labelled `fixture — not live`. On the test network, the trade step (`settle`) checks that the price given to it is recent (`oracle_max_age`) and not too far off (`oracle_max_dev_bps`). Connecting a live, shared price source on Stellar is planned but not built.
- **Saved data and sign-in are for demos.** The app saves data in a JSON file (`/tmp/sealquote-data` on Vercel) and uses ready-made demo sign-ins. The PostgreSQL database setup (`apps/web/db/migrations/0001_init.sql`) and Docker Compose are included for reference but are not connected to the running app.
- **Secret codes are stored without encryption.** The secret codes that open each seal are kept in the browser's `localStorage` without encryption. You can export a JSON backup.
- **Planned items that are not built:** delegated approvals (CAP-71), quantum-safe approvals (CAP-87, ML-DSA), millisecond ledger times (CAP-88), rules for keeping stored data alive (CAP-78), sending signed notices to other apps, and Playwright browser tests.
- **Not for real money.** This works on the test network and the pretend ledger only. It has not been audited for real use or real funds.
