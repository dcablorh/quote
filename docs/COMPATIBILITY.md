# Versions checked and what we found

Last checked: 2026-12-26. Each row says where the information comes from, which
version we used, how it was checked and what we do about it.

| Item | Version / source | How checked | Result | Fallback or next step |
| --- | --- | --- | --- | --- |
| Stellar Rust SDK | `soroban-sdk` 30.1.0 | Built and run with `cargo +stable test` (5 tests) and Stellar CLI 30.1.0 | Works. Needs Rust 1.91 or newer through the stable toolchain. | Use `cargo +stable`; the machine's default Rust 1.88 is too old. |
| Stellar JavaScript SDK | `@stellar/stellar-sdk` 17.5.0 | npm registry, used by `packages/stellar` | Works for the test network connector. | — |
| Poseidon on Stellar | `soroban-poseidon` 30.0.0 | Built, tested, and used in the live test network run | Works with the two-step scheme below. | Keep the two-step scheme so TypeScript and Rust match exactly. |
| Sealing fingerprint (Poseidon on BN254) | `poseidon-lite` 0.3.0 in TypeScript; `poseidon_hash::<6, Bn254Fr>` and `::<3, Bn254Fr>` in Rust | Unit tests, Rust test, live test network run | The website and the program produce the same fingerprint. | See [`ADR/0002-commitment-scheme.md`](ADR/0002-commitment-scheme.md). |
| BN254 number range | `r = 21888242871839275222246405745257275088548364400416034343698204186575808495617` | Unit tests | Used for secret codes and fingerprints. | — |
| Exact money maths (CAP-82) | i128 limits in `packages/domain/src/money.ts` and the Rust program | Unit tests for overflow, underflow and rounding; live balance checks | Works both off-chain and on-chain. | — |
| Ledger clock | Whole seconds | Test network deadline checks | Works. Millisecond timing (CAP-88) is not exposed to the program. | Deadlines and the screen use whole seconds. |
| Delegated approvals (CAP-71) | Not built | — | Blocked. | Dealers use their own key. |
| Post-quantum approvals (CAP-87, ML-DSA) | Not built | — | Blocked. | Not claimed as supported. |
| Stellar test network RPC | `https://soroban-testnet.stellar.org` | Network, version and health calls | Test SDF Network, Protocol 30, RPC 30.0.1 | Resource use and fees measured in the recorded run. |
| Next.js | 16.5.3 | `next build` | Works. | — |
| React | 19.3.1 | `next build` | Works. | — |
| TypeScript | 5.9.3 | `tsc --noEmit` on all packages | Works. | — |
| Zod | 4.6.7 | Unit and API tests | Works. | — |
| Vitest | 5.1.2 | Unit and API tests | Works. | — |
| `@noble/hashes` | 2.0.1 | Used to turn text into numbers for the fingerprint | Works. | — |
| PostgreSQL | 17 in Docker Compose | Not run (Docker missing) | Not verified. | The browser demo uses a JSON file unless `DATABASE_URL` is set. The hosted website sets it and keeps the demo in one shared Postgres database. |
| Playwright | Available on npm | Not installed; browsers missing | Not verified. | API tests and screenshots used instead. |

## The sealing fingerprint, step by step

The fingerprint is built so that the website (TypeScript) and the program
(Rust) produce exactly the same value:

```
left       = poseidon5([ DOMAIN, networkId, contractId, rfqId, maker ])
right      = poseidon5([ sellAsset, buyAsset, sellAmount, receiveAmount, salt ])
commitment = poseidon2([ left, right ])
```

- Text values are turned into numbers with `SHA-256(text) mod p`, where `p` is
  the BN254 field size above.
- Amounts are whole base units (no decimals), smaller than `p`.
- The secret code (salt) is 31 random bytes, in the range `1` to `p - 1`.

Both sides produce the same value for this test case: network `"testnet"`,
program `"sealquote-testnet-v1"`, request `"1"`, dealer `"maker-1"`, sell asset
`"USDC"`, buy asset `"EURC"`, sell amount `1000000000`, receive amount
`995000000`, secret `12345678901234567890`:

```
0x1236eb54cbc26bebc0bd9383eb6ab951d98121f2e854e525a8c93cc1b5ec590e
```

A second vector, checked on the test network, is recorded in
[`STELLAR_PREVIOUS_DEPLOYMENT.md`](STELLAR_PREVIOUS_DEPLOYMENT.md).
