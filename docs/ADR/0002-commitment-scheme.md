# Why the sealing fingerprint is built this way

Status: agreed and verified in TypeScript, Rust and on the test network.

## The choice
A sealed offer is a fingerprint made from ten numbers with Poseidon on BN254
(a hash that is cheap to check inside a Stellar program):

```
left       = poseidon5([ DOMAIN, networkId, contractId, rfqId, maker ])
right      = poseidon5([ sellAsset, buyAsset, sellAmount, receiveAmount, salt ])
commitment = poseidon2([ left, right ])
```

- `DOMAIN` is `SHA-256("sealquote.commit.v1") mod p`, a fixed value meaning
  "this is a SealQuote offer".
- Text is turned into a number with `SHA-256(text) mod p`.
- Amounts are whole base units, smaller than `p`.
- `salt` is a secret code made of 31 random bytes (a number between `1` and
  `p - 1`).
- `p` is the BN254 field size.

## Why two steps
The Stellar library offers Poseidon for up to 5 inputs directly, and a
Poseidon pair hash. Splitting the 10 pieces into two groups of 5 and hashing
the pair gives exactly the same result in the TypeScript library and in Rust,
without extra libraries.

## Shared test case
Inputs: network `"testnet"`, program `"sealquote-testnet-v1"`, request `"1"`,
dealer `"maker-1"`, sell `"USDC"`, buy `"EURC"`, sell amount `1000000000`,
receive amount `995000000`, secret `12345678901234567890`.

Expected fingerprint:
`0x1236eb54cbc26bebc0bd9383eb6ab951d98121f2e854e525a8c93cc1b5ec590e`

The TypeScript test, the Rust test and the live test network run all produced
this value.
