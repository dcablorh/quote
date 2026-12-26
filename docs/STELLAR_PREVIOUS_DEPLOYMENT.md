# Earlier test network run (kept for reference)

This is the record of an earlier run on the Stellar test network, where two
dealers sealed, opened and settled an auction. For the latest run, with three
dealers, see [`STELLAR_2026.md`](STELLAR_2026.md).

In plain words: the rules program was deployed to Stellar's practice network
(play money only). Two dealers sealed offers, one opened theirs honestly and
the other tried to change it and was rejected, the honest one won, a stale
price caused the trade to be refused, and a fresh price let both sides of the
trade go through together. A second request timed out and the business got all
its money back.

## What was deployed

- **Network:** Stellar Testnet (`https://soroban-testnet.stellar.org`)
- **Contract ID:** [`CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G`](https://stellar.expert/explorer/testnet/contract/CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G)
- **WASM Artifact:** `contracts/sealquote/target/wasm32v1-none/release/sealquote.wasm` (67,931 bytes optimized)
- **WASM SHA-256:** `646cb1bd87af4c7545ddaf13d6dc95d5a1ff2e97601b0b1b0cc1e47f2d2190dd`
- **Testnet SAC Tokens:**
  - `tUSDC`: `CAZS2IQB5HUMOYX64SPS3I2ADQ3Z4RWQW4MUPYKOVP6EYAHNJIRRUOBS`
  - `tEURC`: `CDUW7VSMXZEH5Q2ITVZ3N76CZPU67AYQUWXNOV7IBC3EEHZEPVMMUAH5`
  - `tCOL`: `CDKQMQIVZ6OB4G76J7COIHLC4F5MEGOQJTLUWGQIM63QKI4O4QLNVRJQ`

### Confirmed Testnet Transactions (10 confirmed + 1 verified rejection)

| RFQ | Step | Tx Hash | Verified On-Chain Outcome |
| --- | --- | --- | --- |
| #1 | `open_rfq` | [`ef148627...1fd6`](https://stellar.expert/explorer/testnet/tx/ef14862733c27e726f2cdc48995cb0c88cb53e8d176874fd95ddc762b8441fd6) | Taker escrowed `100.0000000 tUSDC` |
| #1 | `commit` (maker1) | [`e7fb61e9...9872`](https://stellar.expert/explorer/testnet/tx/e7fb61e974522001d27cdc736946a068deaf456030e38a7a3d9a5eda267c9872) | Seq #1 sealed Poseidon commitment + `5 tCOL` collateral locked |
| #1 | `commit` (maker2) | [`80fe336c...172c`](https://stellar.expert/explorer/testnet/tx/80fe336c46443c91e00aea9e9d14e2b2b75b2e7d3c037770a99a11aed117172c) | Seq #2 sealed Poseidon commitment + `5 tCOL` collateral locked |
| #1 | `reveal` (maker1) | [`1fe86168...87ff`](https://stellar.expert/explorer/testnet/tx/1fe86168920a27b4860ee3254dfb73b539f9f22360d18b31eec17972add387ff) | On-chain Poseidon verification returned `true` |
| #1 | `reveal` (maker2 altered) | [`2c97ead9...d94f`](https://stellar.expert/explorer/testnet/tx/2c97ead94ec0b4dfca402fa5303bdcc69cf9b46c49fe76f13faa96be1e4bd94f) | Altered quote (+1 stroop) returned `false`; marked invalid |
| #1 | `finalize` | [`651c3c6d...8894`](https://stellar.expert/explorer/testnet/tx/651c3c6dde96e7259b7d2f4ebc104d67dd807c4d56ba8bcd67d1193686e48894) | Maker1 selected winner; Maker2 slashed 20% (`1 tCOL`) to taker |
| #1 | `settle` (stale oracle) | simulated rejection | Rejected with `Error(Contract, #10)` (`OracleStale`), zero state change |
| #1 | `settle` (fresh oracle) | [`d080429f...bd61`](https://stellar.expert/explorer/testnet/tx/d080429f142b44438290e723592b600c7a6178364ba63b33bc860178ad1cbd61) | Atomic swap: `100.3995 tEURC` net to taker, `0.1005 tEURC` fee to treasury, `100 tUSDC` + `5 tCOL` to maker1 |
| #2 | `open_rfq` | [`96e08758...7166`](https://stellar.expert/explorer/testnet/tx/96e087589cf8a4b18bda737e1cb53d29eb70bffa204729bd8aedc1aa21557166) | Taker escrowed `50.0000000 tUSDC` |
| #2 | `expire` | [`40229ae5...4bdf`](https://stellar.expert/explorer/testnet/tx/40229ae5221092e6a0cbddc9f9955d2b6ce1ab14da0e98ab31e734ba9a284bdf) | Grace window elapsed; marked `Expired` |
| #2 | `refund` | [`bec393ce...798d`](https://stellar.expert/explorer/testnet/tx/bec393ce27cebb772a4eff9bbdff53b971c36cb272ffda566285b0fa6e1d798d) | Full `50.0000000 tUSDC` escrow returned to taker; marked `Closed` |

## Protocol Feature Matrix

| CAP / feature | Owner | User benefit | Exact API used | Contract ID | Test cases | Status | Limitations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-75 / CAP-74 Poseidon BN254 (sealed quotes) | `packages/domain/src/commitment.ts`, `contracts/sealquote/src/lib.rs` | Bids stay hidden until reveal and are bound to RFQ, maker, pair, amounts and salt | Two-level circomlib BN254 Poseidon: `poseidon5` + `poseidon5` -> `poseidon2` (`poseidon-lite` 0.3.0 in TS; `soroban_poseidon::poseidon_hash::<6, Bn254Fr>` & `::<3, Bn254Fr>` in Rust) | `CBLIVKTX...MGVM6G` | 7 domain tests + Rust cross-language vector test + live Testnet `compute_commitment` & `reveal` verified bit-for-bit | verified on testnet | Cross-language vector: `0x1236eb54cbc26bebc0bd9383eb6ab951d98121f2e854e525a8c93cc1b5ec590e`. |
| CAP-82 checked 256-bit / overflow-safe arithmetic | `packages/domain/src/money.ts`, `contracts/sealquote/src/lib.rs` | No silent overflow or precision loss in fees, penalties, settlement | `checked_mul`/`checked_sub`/`checked_add` in Rust; i128-bounded `bigint` helpers in TS | `CBLIVKTX...MGVM6G` | Money unit tests + Rust & Testnet conservation checks | verified on testnet | Floor rounding documented in ADR 0004. |
| Soroban core contract | `contracts/sealquote/src/lib.rs` | On-chain enforcement of commit-reveal, escrow, winner selection, settlement, penalties, refunds | `open_rfq`, `commit`, `reveal`, `finalize`, `settle`, `expire`, `expire_default`, `refund`, `compute_commitment` | `CBLIVKTX...MGVM6G` | 7/7 Rust unit tests + 10 confirmed Testnet txs + 1 verified rejection | verified on testnet | Interactive web UI desk still runs on `local-sim` for multi-role demos without wallet signing; `/api/testnet` & `/developers` surface live RPC health and Testnet receipts. |
| CAP-78 limited TTL extensions | — | State expiry management | not used | — | — | blocked | Storage TTL bump policy is not yet implemented. |
| CAP-88 millisecond ledger timestamps | — | Finer auction evidence | not available | — | — | blocked | All deadlines use whole-second ledger close time; UI states second precision. |
| CAP-71 delegated authorization | — | Scoped maker mandates | not implemented | — | — | blocked (P1) | Makers sign with their own account. |
| CAP-87 ML-DSA authorization | — | Institutional settlement mandates | not implemented | — | — | blocked (P1) | Not represented as supported. |
| CAP-73 SAC balance creation | — | Recipient onboarding | classic trustline + SAC mint used in Testnet script | — | — | partial | Trustlines established prior to Testnet mint. |
| CAP-84 muxed contract addresses | — | Deposit routing | not implemented | — | — | not applicable to P0 | — |

## Reproducible commands

```bash
# Contract tests & WASM build
cd contracts/sealquote
cargo test
stellar contract build

# Workspace tests & build
pnpm install
pnpm --filter @sealquote/domain test
pnpm --filter @sealquote/stellar test
pnpm --filter @sealquote/worker test
pnpm --filter @sealquote/web build
node scripts/lint.mjs
```

## Protocol feature panel in product
`/developers` and `GET /api/testnet` render the live Testnet contract ID, RPC health, and verified transaction links.
