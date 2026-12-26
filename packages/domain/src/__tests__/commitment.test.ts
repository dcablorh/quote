import { describe, expect, it } from "vitest";
import {
  BN254_SCALAR_FIELD,
  COMMIT_DOMAIN,
  commitmentHex,
  generateSaltHex,
  parseCommitment,
  parseSalt,
  stringToField,
  verifyReveal,
  computeCommitment,
} from "../commitment";

const base = {
  networkId: "local-sim",
  contractId: "local-sim:sealquote-core",
  rfqId: "rfq_1",
  maker: "maker-alice",
  sellAssetId: "native",
  buyAssetId: "USDC:test",
  sellAmount: 100_0000000n,
  receiveAmount: 99_5000000n,
  salt: 12345678901234567890n,
};

describe("commitment", () => {
  it("is deterministic and produces a field element", () => {
    const a = computeCommitment(base);
    const b = computeCommitment({ ...base });
    expect(a).toBe(b);
    expect(a > 0n && a < BN254_SCALAR_FIELD).toBe(true);
    expect(commitmentHex(base)).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it("domain tag is separated", () => {
    expect(stringToField(COMMIT_DOMAIN)).not.toBe(stringToField("sealquote.commit.v2"));
  });

  it("binds every field: changing any input changes the hash", () => {
    const original = computeCommitment(base);
    const mutations: Partial<typeof base>[] = [
      { networkId: "testnet" },
      { contractId: "CABC" },
      { rfqId: "rfq_2" },
      { maker: "maker-bob" },
      { sellAssetId: "USDC:test" },
      { buyAssetId: "native" },
      { sellAmount: base.sellAmount + 1n },
      { receiveAmount: base.receiveAmount + 1n },
      { salt: base.salt + 1n },
    ];
    for (const m of mutations) {
      expect(computeCommitment({ ...base, ...m })).not.toBe(original);
    }
  });

  it("verifies matching reveal and rejects altered quote", () => {
    const expected = computeCommitment(base);
    expect(verifyReveal(base, expected)).toBe(true);
    expect(verifyReveal({ ...base, receiveAmount: base.receiveAmount - 1n }, expected)).toBe(false);
    expect(verifyReveal({ ...base, networkId: "testnet" }, expected)).toBe(false);
    expect(verifyReveal({ ...base, maker: "maker-eve" }, expected)).toBe(false);
  });

  it("generates field-safe random salts that parse back", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const hex = generateSaltHex();
      expect(hex).toMatch(/^0x[0-9a-f]{62}$/);
      const n = parseSalt(hex);
      expect(n > 0n && n < BN254_SCALAR_FIELD).toBe(true);
      seen.add(hex);
    }
    expect(seen.size).toBe(20);
  });

  it("matches the canonical Soroban cross-language Poseidon BN254 vector", () => {
    const vector = {
      networkId: "testnet",
      contractId: "sealquote-testnet-v1",
      rfqId: "1",
      maker: "maker-1",
      sellAssetId: "USDC",
      buyAssetId: "EURC",
      sellAmount: 1_000_000_000n,
      receiveAmount: 995_000_000n,
      salt: 12345678901234567890n,
    };
    expect(commitmentHex(vector)).toBe(
      "0x1236eb54cbc26bebc0bd9383eb6ab951d98121f2e854e525a8c93cc1b5ec590e",
    );
  });

  it("rejects out-of-range commitments and salts", () => {
    expect(() => parseCommitment("0x0")).toThrow();
    expect(() => parseCommitment("zzz")).toThrow();
    expect(() => parseSalt("0x0")).toThrow();
    expect(() => parseSalt("0x" + BN254_SCALAR_FIELD.toString(16))).toThrow();
  });
});
