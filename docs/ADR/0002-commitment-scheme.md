# ADR 0002 — Commitment scheme

Status: accepted, with an open compatibility item

## Decision
Commitment = Poseidon10 over the BN254 scalar field using `poseidon-lite` (circomlib-compatible parameters), with ten canonical field elements:

```
[ H("sealquote.commit.v1"),
  H(network_id), H(contract_id), H(rfq_id), H(maker),
  H(sell_asset_id), H(buy_asset_id),
  sell_amount, receive_amount, salt ]
```

- `H(x)` = SHA-256(utf8(x)) interpreted big-endian, reduced mod BN254 scalar field `r`.
- Amounts are integer token base units and must be `< r` (i128 range is far below `r`).
- Salt is 31 random bytes from `crypto.getRandomValues`, non-zero, `< r`, and never leaves the maker's browser until reveal.
- Domain separation includes the word `sealquote.commit.v1`, the network ID and the contract ID, so a commitment copied from one deployment or network cannot verify on another.

## Open compatibility item
`stellar/rs-soroban-poseidon` v30 exposes Poseidon (v1) for at most 5 inputs and Poseidon2 for arbitrary lengths (rate 3, T=4). The 10-input circomlib Poseidon used by the TS stack is not exposed by that crate. Before the contract can verify reveals, either:
1. move both sides to Poseidon2 (T=4) absorption over the same ten fields using a Noir-compatible JS library, or
2. reduce the canonical preimage to ≤ 5 field elements by hashing groups (e.g. H(network||contract||rfq) and H(pair||amounts)) with a documented two-level construction.

The Rust contract currently uses `poseidon2_hash::<4, Bn254Fr>` and is marked uncompiled.
