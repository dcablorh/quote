# Protocol and library compatibility log

Last checked: 2026-12-26. Entries record source, version, result and fallback. Nothing in this file is a claim of on-chain verification unless stated.

| Item | Source / version | Verified how | Result | Fallback / action |
| --- | --- | --- | --- | --- |
| Soroban SDK baseline | Build mandate states SDK 30.0.0, CLI 30.0.1, JS SDK 17.4.0; npm `@stellar/stellar-sdk` latest observed 17.5.0 | npm registry query | JS SDK version pinned 17.5.0 in `packages/stellar` (not yet used by a live adapter) | Cargo.lock resolves SDK 30.1.0. Host tests and Stellar CLI 30.1.0 WASM build passed. |
| Poseidon on Soroban | `stellar/rs-soroban-poseidon` v30.0.0 (crates/docs.rs, GitHub releases) | Web docs review of API surface | Poseidon v1 supports 1–5 inputs; Poseidon2 supports arbitrary inputs at T=4 (rate 3), matching Noir not circomlib | Commitments in TS use circomlib Poseidon10 via `poseidon-lite` 0.3.0; on-chain verification pending arity reconciliation (ADR 0002) |
| BN254 field arithmetic | BN254 scalar field `r = 21888242871839275222246405745257275088548364400416034343698204186575808495617` | Unit tests for salt/commitment range | Implemented in TS | None needed for local-sim |
| CAP-82 checked arithmetic | i128 bounds enforced in `packages/domain/src/money.ts` | Unit tests for overflow/underflow, precision, mulDiv, bps | Implemented off-chain | Contract uses `checked_mul/checked_add` i128 operations (built) |
| Ledger clock | Soroban ledger timestamp in seconds; CAP-88 millisecond timestamps are a P30 protocol feature | Not spiked | Deadlines enforced in whole seconds, UI labels UTC seconds | Millisecond precision not claimed; recorded as blocked in STELLAR_2026 |
| CAP-71 delegated auth | Protocol 27 | Not spiked | Blocked (P1) | Makers authenticate with their own account in current design |
| CAP-87 ML-DSA | Protocol 30 | Not spiked | Blocked (P1) | Not represented as supported |
| Stellar testnet RPC | `https://soroban-testnet.stellar.org` | Read-only RPC: getNetwork, getVersionInfo, getHealth | Test SDF Network, Protocol 30, RPC 30.0.1, healthy at ledger 6454671 | Resource limits and transaction execution still need a spike |
| Next.js | 16.5.3 | `next build` succeeded | Verified | — |
| React | 19.3.1 | `next build` | Verified | — |
| TypeScript | 5.9.3 (TS 7.1.2 is latest but Next compatibility unverified) | `tsc --noEmit` all packages | Verified | — |
| Zod | 4.6.7 | unit/e2e tests | Verified | — |
| Vitest | 5.1.2 | unit/e2e runs | Verified | — |
| poseidon-lite | 0.3.0 | 6 commitment tests | Verified | — |
| @noble/hashes | 2.0.1 | used for SHA-256 to field elements | Verified | — |
| PostgreSQL | 17-alpine in compose; migration SQL written | Not run (Docker/Postgres not installed) | Unverified | File-backed JSON store for local-sim |
| Playwright | 1.66.1 available on npm | Not installed / browsers absent | Unverified | API e2e + screenshot used instead |

## Soroban auction encoding

The development contract uses native Poseidon2 T=4. The network input comes
from the ledger network ID. Contract, maker, and token inputs are SHA-256 of
their address ScVal XDR. These 32-byte inputs are interpreted as unsigned
big-endian integers and reduced to BN254 scalar field elements using the SDK.
The salt must already be a canonical field element. The Soroban client uses @zkpassport/poseidon2 0.6.2. Both host and TypeScript
tests produce the same vector for RFQ 42, sell 1000, receive 200, salt 5,
Testnet network ID, contract bytes 01 repeated, maker bytes 02 repeated,
sell token bytes 03 repeated and buy token bytes 04 repeated:
`0029929276677fe7cd388a8fbeb4a2d55c048c34038947364bf75d6aaccb4e820`.
