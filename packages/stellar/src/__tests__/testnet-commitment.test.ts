import { describe, expect, it } from "vitest";
import { StrKey } from "@stellar/stellar-sdk";
import { testnetCommitment } from "../testnet-commitment";

describe("Soroban commitments", () => {
  it("matches the Protocol 30 contract vector", () => {
    const contractId = (byte: number) => StrKey.encodeContract(Buffer.alloc(32, byte));
    const input = {
      contractId: contractId(1),
      rfqId: 42n,
      maker: StrKey.encodeEd25519PublicKey(Buffer.alloc(32, 2)),
      sellToken: contractId(3),
      buyToken: contractId(4),
      sellAmount: 1_000n,
      receiveAmount: 200n,
      salt: 5n,
    };
    expect(testnetCommitment(input).toString(16)).toBe("29929276677fe7cd388a8fbeb4a2d55c048c34038947364bf75d6aaccb4e820");
  });
});
