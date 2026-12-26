# Stellar 2026 protocol feature status — SealQuote

Status values: `tested` (exercised by automated test), `implemented local-sim`, `written uncompiled`, `blocked`, `not applicable`.

The application runs on **local-sim**. A read-only check verified Stellar Testnet Protocol 30, RPC 30.0.1 and a healthy ledger at sequence 6454671. The earlier Poseidon release has [separate deployment evidence](STELLAR_PREVIOUS_DEPLOYMENT.md).

| CAP / feature | Owner | User benefit | Exact API used | Contract ID | Test cases | Measured cost | Status | Limitations |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-75 / CAP-74 Poseidon BN254 (sealed quotes) | `packages/domain/src/commitment.ts` | Bids stay hidden until reveal and are bound to RFQ, maker, pair, amounts and salt | `poseidon10` from `poseidon-lite` 0.3.0; on-chain: `soroban_poseidon::poseidon2_hash::<4, Bn254Fr>` | none deployed | Domain: deterministic hash, every-field binding, altered quote rejection, random salt range (6 tests). Ledger: wrong-network commitment rejected. E2E: sealed quotes not returned before reveal. | not measured on-chain | local simulator and Soroban host verified | Rust and TypeScript match on a Poseidon2 vector. Live deployment and execution remain open. |
| CAP-82 checked 256-bit / overflow-safe arithmetic | `packages/domain/src/money.ts` | No silent overflow or precision loss in fees, penalties, settlement | `checkedAdd`, `checkedSub`, `checkedMul`, `mulDivFloor`, `bpsOf`, `parseAmount` over `bigint` bounded to i128 | none deployed | Money unit tests: i128 overflow/underflow, 7-decimal precision, invalid input; oracle boundary tests; conservation assertions in ledger tests. | n/a | implemented local-sim (off-chain) | Contract compiles with Rust i128 checks. Native CAP-82 integration remains open. |
| CAP-78 limited TTL extensions | — | State expiry management | not used | — | — | — | blocked | Storage TTL policy is not implemented; local-sim store is a JSON file. |
| Soroban core contract | contracts/sealquote/src/lib.rs | On-chain enforcement of auction rules | open_rfq, commit, reveal, finalize, settle, expire, expire_default, withdraw_refund, get_phase, get_rfq_view | none deployed | Five SDK host tests passed, including rollback and ten-maker finalization | unmeasured | partial, local WASM built | Live RPC simulation, settlement failure tests and transaction evidence pending. |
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

## Local contract artifact

Stellar CLI 30.1.0 built a 30,365-byte WASM using Rust 1.101.0 and locked
Soroban SDK 30.1.0. WASM SHA-256:
`8f69a8e813a07abe7e16bc831c812ae20f4750d23764e51e13c037f4c3266af0`.
This identifies the local build artifact.

Ten-maker finalization measured 385,315 instructions, 54,041 memory bytes,
13 in-memory entry reads and one write in the SDK host. These figures are
local estimates for the native test contract. RPC simulation and fees are pending.
