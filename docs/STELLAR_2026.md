# Stellar 2026 protocol features and test network evidence

Last checked: 2026-12-26. Stellar Testnet, Protocol 30, RPC 30.0.1.

The website demo runs on a pretend ledger (`local-sim`) so you can try every
role in one browser. The real rules are enforced by a Rust program on the
Stellar **test network** (play money only). This page records what the program
supports and what was actually run on the test network.

## Live test network deployment

- **Network:** Stellar Testnet (`https://soroban-testnet.stellar.org`), Protocol 30
- **Program ID:** [`CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ`](https://stellar.expert/explorer/testnet/contract/CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ)
- **Built program fingerprint (WASM SHA-256):** `8f69a8e813a07abe7e16bc831c812ae20f4750d23764e51e13c037f4c3266af0`
- **Test token created for the run:** [`CAMGVE4QE24EU2PB5NVHDALABN3MQBWG6VCC3L2IINDLIGMVT5KDNY2Y`](https://stellar.expert/explorer/testnet/contract/CAMGVE4QE24EU2PB5NVHDALABN3MQBWG6VCC3L2IINDLIGMVT5KDNY2Y)
- **Earlier deployment (protocol checks with two dealers):** see
  [`STELLAR_PREVIOUS_DEPLOYMENT.md`](STELLAR_PREVIOUS_DEPLOYMENT.md).
- **Raw record of the latest run:** `.data/testnet-demo-verified.jsonl` on the machine that ran it (not committed); the tables below are the complete committed record.

### What the latest run proved (20 confirmed transactions)

| What it shows | Step | Transaction | Ledger | Fee (stroops) |
| --- | --- | --- | --- | --- |
| Program uploads | upload auction WASM | [`73cbb693...9d45`](https://stellar.expert/explorer/testnet/tx/73cbb6934de26ff2b5d7b468608f9f93c824f58fbccdab86c793454b1c709d45) | 6455357 | 75,841 |
| Program deploys | deploy auction contract | [`6defcb67...4d25`](https://stellar.expert/explorer/testnet/tx/6defcb67c4b7e187c5a6590435ea0d9999d41de9bdcd00198a95cfd6f6384d25) | 6455358 | 14,953 |
| Test token deploys | deploy SQDEMO SAC | [`0dea06b0...928a8`](https://stellar.expert/explorer/testnet/tx/0dea06b00ecebb88df3be75996bf5a0e72e829a97e9940156a202f9fcd4928a8) | 6455359 | 51,711 |
| Dealer 1 trustline | trustline maker 1 | [`accd10aa...8ccd`](https://stellar.expert/explorer/testnet/tx/accd10aaa3b8eaaf7ecb6c7d37482e9dc053d2676dc793cbb67204d82d384ccd) | 6455360 | 100 |
| Dealer 2 trustline | trustline maker 2 | [`5b8cde18...cf66`](https://stellar.expert/explorer/testnet/tx/5b8cde18ca43488122334bf9617560ecc502ab0b0baa951ce2c28b9afb0ccf66) | 6455361 | 100 |
| Dealer 3 trustline | trustline maker 3 | [`ed6eabfb...e893`](https://stellar.expert/explorer/testnet/tx/ed6eabfbad590a8709fc38348af4c688a04889bb72d85288cb5ac0363b5ce893) | 6455362 | 100 |
| Treasury trustline | trustline treasury | [`159a5d56...4a9`](https://stellar.expert/explorer/testnet/tx/159a5d569db900c3b52f6c046e29b5890523ed61110d2f518f4e3a5fb7f984a9) | 6455363 | 100 |
| Dealers funded with test token | fund makers with SQDEMO | [`d795d669...c785`](https://stellar.expert/explorer/testnet/tx/d795d669c5c08639339b10fbca9a6302505e342d69c7c6d16348541d82f2c785) | 6455364 | 300 |
| Treasury opens a request and locks its money | open three-maker RFQ | [`740731de...fa96`](https://stellar.expert/explorer/testnet/tx/740731de078f1c5f329cbd7bf28edc2b307bef9dc1521e2a2104e92be945fa96) | 6455365 | 221,722 |
| Dealer 1 seals an offer and locks a deposit | commit maker 1 | [`d1d6be51...c7db`](https://stellar.expert/explorer/testnet/tx/d1d6be51932677a2f0798e3c0d33b9b2f83a281310c5aa6109bb3387802dc7db) | 6455366 | 64,109 |
| Dealer 2 seals an offer | commit maker 2 | [`641975af...fddb`](https://stellar.expert/explorer/testnet/tx/641975af066ee7a2ddd61ee6fcd8faa178ebb0a32b11e561d311daa0bd34fddb) | 6455367 | 52,362 |
| Dealer 3 seals an offer | commit maker 3 | [`79d2bdbe...95a1`](https://stellar.expert/explorer/testnet/tx/79d2bdbe05d0b23fb789e4e8d22faee98f9e56e19a9f5333624f8b3dccf595a1) | 6455368 | 52,382 |
| Dealer 1 opens the offer | reveal maker 1 | [`68c6fe00...56f2`](https://stellar.expert/explorer/testnet/tx/68c6fe001041ffecc713e514eae1730ebfc6ca693843cbc1694a821c0fbf56f2) | 6455378 | 5,861 |
| Dealer 2 opens the offer | reveal maker 2 | [`9719eb93...8066`](https://stellar.expert/explorer/testnet/tx/9719eb93040444a4bc7573252275f9f8cf145a6c9e17184cc9681284801e8066) | 6455379 | 5,859 |
| Dealer 3 opens the offer | reveal maker 3 | [`17cb2a90...1d2c`](https://stellar.expert/explorer/testnet/tx/17cb2a90d4ef12c715f11ac1c2571bb1afaeef2b08be37dfc06236c12f941d2c) | 6455381 | 5,861 |
| Best offer wins | finalize auction | [`fd831193...51e0`](https://stellar.expert/explorer/testnet/tx/fd831193e668c3ee1bc22314f5965f45b762b9ba23c4966753791d2ac96e51e0) | 6455389 | 8,746 |
| Authorised signer publishes a fresh price | publish fresh demo reference | [`91b041bb...cc9a`](https://stellar.expert/explorer/testnet/tx/91b041bb116e75ac0fcb61cadb294a01de6727c1c96938035c8ffe162d48cc9a) | 6455390 | 4,020 |
| Both sides of the trade happen together | settle both legs | [`e831c914...5ca5`](https://stellar.expert/explorer/testnet/tx/e831c914b694c4b49fd836fc398edfdfe004479dd6d3d7f66efa6f8fe5d15ca5) | 6455391 | 112,258 |
| Honest losing dealer gets deposit back | refund honest loser | [`28d0fe3c...dcbd`](https://stellar.expert/explorer/testnet/tx/28d0fe3ced4418da550db2fa6b4d411d338d7d1d0d82880ebeb3d79b1ca1dcbd) | 6455392 | 8,112 |
| Rejected dealer gets deposit back minus penalty | refund invalid maker less penalty | [`17d91f04...b213b`](https://stellar.expert/explorer/testnet/tx/17d91f04659b636b41a4e883534965c45d48940bcacc3e4449a39e300ecb213b) | 6455393 | 10,821 |

Final state read back from the program: `Settled`, winner paid `10,100,000`
base units, treasury received `10,100,000`, the program held `0` of both
tokens. Total fees: `695,318` stroops. Deadline windows were whole seconds
(`commitEnd` 1798300540, `revealEnd` 1798300595, `graceEnd` 1798300775).

## Feature status

Statuses: `verified on testnet`, `tested` (automated tests only),
`implemented local-sim`, `blocked`, `not applicable`.

| Feature | Where it lives | What it does | API used | Program | Tests | Measured cost | Status | Limits |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hidden sealed offers (CAP-75 / CAP-74, Poseidon BN254) | `packages/domain/src/commitment.ts`, `contracts/sealquote/src/lib.rs` | Offers stay hidden until opening and are tied to network, program, request, dealer, assets, amounts and secret | Two-step Poseidon: `poseidon5` + `poseidon5`, then `poseidon2` (`poseidon-lite` 0.3.0 in TypeScript; `soroban_poseidon::poseidon_hash::<6, Bn254Fr>` and `::<3, Bn254Fr>` in Rust) | `CDGAQEBL...THHMJ` | 7 domain tests, Rust vector test, three live sealed offers and opens in the run above | reveal ≈ 5,860 stroops fee | verified on testnet | Offers become public once opened. Hiding lasts only until the opening window. |
| Exact money maths (CAP-82) | `packages/domain/src/money.ts`, `contracts/sealquote/src/lib.rs` | No silent overflow or rounding loss in fees, penalties or settlement | `checked_add`, `checked_sub`, `checked_mul` in Rust; i128-bounded `bigint` helpers in TypeScript | `CDGAQEBL...THHMJ` | Money unit tests, Rust checks, live balance checks (treasury `10,100,000`, winner `9,900,000`, program `0`) | included above | verified on testnet | Rounding is always down; see ADR 0004. |
| Auction program | `contracts/sealquote/src/lib.rs` | Runs sealing, deposits, opening, winner choice, all-or-nothing settlement, penalties and refunds | `open_rfq`, `commit`, `reveal`, `finalize`, `settle`, `expire`, `expire_default`, `withdraw_refund`, `publish_price`, `get_phase`, `get_rfq_view` | `CDGAQEBL...THHMJ` | 5 of 5 Rust tests, 20 confirmed live transactions, up to 10 dealers per request | 695,318 stroops for the whole 20-step run; most expensive step: opening the request at 221,722 stroops | verified on testnet | A live market price feed is not connected; prices must be signed by the request's chosen price signer. |
| Automatic expiry of saved data (CAP-78) | — | Keeps saved records alive across long gaps | not used | — | — | — | blocked | Saved data lifetime is not extended yet. |
| Millisecond timestamps (CAP-88) | — | Finer timing evidence | not available | — | — | — | blocked | All deadlines are whole seconds; the screen says so. |
| Delegated approvals (CAP-71) | — | Scoped dealer mandates | not built | — | — | — | blocked (P1) | Dealers act with their own key. |
| ML-DSA approvals (CAP-87) | — | Post-quantum institutional approvals | not built | — | — | — | blocked (P1) | Not claimed as supported. |
| New token accounts (CAP-73) | — | Onboarding a recipient without a token balance | not built | — | — | — | blocked | The demo ledger credits balances directly. |
| Muxed contract addresses (CAP-84) | — | Routing deposits by tag | not built | — | — | — | not needed for P0 | — |

Other network facts used: the README run record shows the current RPC version
(30.0.1) and a healthy ledger. Contracts are compiled with `soroban-sdk 30.1.0`
and `soroban-poseidon 30.0.0`; the local build is a 30,365-byte WASM with
SHA-256 `8f69a8e8...66af0`.

## Run the checks again

```bash
pnpm install
pnpm --filter @sealquote/domain test
pnpm --filter @sealquote/stellar test
pnpm --filter @sealquote/worker test
pnpm --filter @sealquote/web build
pnpm --filter @sealquote/web start   # port 3100, leave running
pnpm --filter @sealquote/e2e test
node scripts/lint.mjs

cd contracts/sealquote
cargo test
stellar contract build
```

## On the website

`/developers` shows the same feature list and the live test network status,
served by `GET /api/testnet`. The `/testnet` page lets a wallet-holder sign the
same auction steps against a deployed program on the test network.
