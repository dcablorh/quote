# Protocol and library compatibility log

Last checked: 2026-12-26. Entries record source, version, result and fallback.

| Item | Source / version | Verified how | Result | Fallback / action |
| --- | --- | --- | --- | --- |
| Soroban SDK & CLI baseline | `soroban-sdk` 30.1.0, `stellar-cli` 30.0.1, `@stellar/stellar-sdk` 17.5.0 | `cargo test`, `stellar contract build`, live Testnet deploy & invocations | Verified | WASM 67,931 B deployed at `CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G` |
| Poseidon on Soroban (CAP-75) | `stellar/rs-soroban-poseidon` v30.0.0 + `poseidon-lite` 0.3.0 | Cross-language test vector verified in Rust, TS, and live Testnet `compute_commitment` | Verified bit-for-bit | Two-level circomlib BN254 Poseidon (`poseidon5` + `poseidon5` -> `poseidon2`). Vector hash: `0x1236eb54cbc26bebc0bd9383eb6ab951d98121f2e854e525a8c93cc1b5ec590e` |
| BN254 field arithmetic | BN254 scalar field `r = 21888242871839275222246405745257275088548364400416034343698204186575808495617` | Unit tests + on-chain `Bn254Fr` | Verified | — |
| CAP-82 checked arithmetic | Checked `i128` math in Rust & TS | Unit tests + Testnet conservation checks | Verified | Floor rounding on fees/penalties |
| Ledger clock | Soroban ledger timestamp in seconds | Live Testnet commit/reveal/grace/expire runs | Verified | CAP-88 millisecond precision not claimed |
| CAP-71 delegated auth | Protocol 27 | Not implemented | Blocked (P1) | Makers sign with own key |
| CAP-87 ML-DSA | Protocol 30 | Not implemented | Blocked (P1) | Not represented as supported |
| Stellar testnet RPC | `https://soroban-testnet.stellar.org` | Live deployment, 10 confirmed txs, `SorobanTestnetClient.getHealth()` | Verified | Interactive desk retains `local-sim` mode with clear banner |
| Next.js / React / TS | Next 16.5.3, React 19.3.1, TS 5.9.3 | `next build`, `tsc --noEmit` | Verified | — |
| Zod / Vitest / @noble/hashes | Zod 4.6.7, Vitest 5.1.2, @noble/hashes 2.0.1 | All unit & e2e test suites | Verified | — |
| PostgreSQL | 17-alpine in compose; migration SQL written | Not wired to runtime | Unverified | File-backed JSON store (`/tmp/sealquote-data` on Vercel) |
| Playwright | Not run | API e2e + live HTTP checks used instead | Unverified | Explicitly disclosed |
