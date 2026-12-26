# ADR 0002 — Commitment scheme

## Decision
Every sealed quote commitment is a two-level circomlib BN254 Poseidon hash (CAP-75 / CAP-74) over ten canonical field elements:

```
left       = poseidon5([ DOMAIN, networkId, contractId, rfqId, maker ])
right      = poseidon5([ sellAsset, buyAsset, sellAmount, receiveAmount, salt ])
commitment = poseidon2([ left, right ])
```

where:
- `DOMAIN = SHA-256("sealquote.commit.v1") mod p` (`0x14f4ef8cbd8ef93f53fb88505aecb1af4ba9c99699c555f9ae64ea66ea150160`)
- Every string field is mapped to the BN254 scalar field via `SHA-256(utf8) mod p`
- Amounts are non-negative base-unit integers (`< p`)
- `salt` is a 31-byte client-generated random scalar in `[1, p - 1]`

## Rationale
`stellar/rs-soroban-poseidon` v30 exposes circomlib-compatible Poseidon v1 for 1–5 inputs (`T ∈ {2..6}`). Splitting the 10-element preimage into two 5-input leaves and hashing the pair with `poseidon2` (`T = 3`) yields 100% bit-for-bit parity between `poseidon-lite` in TypeScript and `soroban_poseidon::poseidon_hash` on Soroban with zero extra dependencies.

## Cross-language test vector (verified in Rust, TS, and Testnet)
- Inputs: `networkId="testnet"`, `contractId="sealquote-testnet-v1"`, `rfqId="1"`, `maker="maker-1"`, `sellAsset="USDC"`, `buyAsset="EURC"`, `sellAmount=1000000000`, `receiveAmount=995000000`, `salt=12345678901234567890`
- Expected commitment: `0x1236eb54cbc26bebc0bd9383eb6ab951d98121f2e854e525a8c93cc1b5ec590e`
