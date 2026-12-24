# Stellar 2026 protocol feature status — SealQuote

Status values: `tested` (exercised by automated test), `implemented local-sim`, `written uncompiled`, `blocked`, `not applicable`.

Network for every row: **local-sim** only. No contract ID has been deployed and no testnet transaction hash exists.

| CAP / feature | Owner | User benefit | Exact API used | Contract ID | Test cases | Measured cost | Status | Limitations |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-75 / CAP-74 Poseidon BN254 (sealed quotes) | `packages/domain/src/commitment.ts` | Bids stay hidden until reveal and are bound to RFQ, maker, pair, amounts and salt | `poseidon10` from `poseidon-lite` 0.3.0; on-chain: `soroban_poseidon::poseidon2_hash::<4, Bn254Fr>` | none deployed | Domain: deterministic hash, every-field binding, altered quote rejection, random salt range (6 tests). Ledger: wrong-network commitment rejected. E2E: sealed quotes not returned before reveal. | not measured on-chain | implemented local-sim | On-chain arity must be reconciled with soroban-poseidon v30 (see COMPATIBILITY). |
| CAP-82 checked 256-bit / overflow-safe arithmetic | `packages/domain/src/money.ts` | No silent overflow or precision loss in fees, penalties, settlement | `checkedAdd`, `checkedSub`, `checkedMul`, `mulDivFloor`, `bpsOf`, `parseAmount` over `bigint` bounded to i128 | none deployed | Money unit tests: i128 overflow/underflow, 7-decimal precision, invalid input; oracle boundary tests; conservation assertions in ledger tests. | n/a | implemented local-sim (off-chain) | Contract uses Rust i128 checked math, uncompiled. |
| CAP-78 limited TTL extensions | — | State expiry management | not used | — | — | — | blocked | Storage TTL policy is not implemented; local-sim store is a JSON file. |
| Soroban core contract | `contracts/sealquote/src/lib.rs` | On-chain enforcement of commit-reveal, escrow, settlement, penalties | `#[contractimpl]` entrypoints `open_rfq`, `commit`, `reveal`, `finalize`, `settle`, `expire_default`, `get_phase` | none deployed | Rust test skeleton only | not measured | written uncompiled | No Rust toolchain. `finalize` winner loop intentionally incomplete. |
| CAP-88 millisecond ledger timestamps | — | Finer auction evidence | not available | — | — | — | blocked | All deadlines are whole seconds from ledger close time; UI states second precision. |
| CAP-71 delegated authorization | — | Scoped maker mandates | not implemented | — | — | — | blocked (P1) | Makers act with their own key; no delegation. |
| CAP-87 ML-DSA authorization | — | Institutional settlement mandates | not implemented | — | — | — | blocked (P1) | Not represented as supported. |
| CAP-73 SAC balance creation | — | Recipient onboarding | not implemented | — | — | — | blocked | Local-sim credits balances directly. |
| CAP-84 muxed contract addresses | — | Deposit routing | not implemented | — | — | — | not applicable to P0 | — |

## Reproducible commands

```
npx pnpm@10.26.0 install
npx pnpm@10.26.0 --filter @sealquote/domain test
npx pnpm@10.26.0 --filter @sealquote/stellar test
npx pnpm@10.26.0 --filter @sealquote/web build
npx pnpm@10.26.0 --filter @sealquote/web start   # :3100
npx pnpm@10.26.0 --filter @sealquote/e2e test
```

## Protocol feature panel in product
`/developers` renders the same status list shown above.
