import { Address, hash, Networks, StrKey } from "@stellar/stellar-sdk";
import { poseidon2Hash } from "@zkpassport/poseidon2";
import { BN254_SCALAR_FIELD } from "@sealquote/domain";

const MAX_I128 = (1n << 127n) - 1n;
const MAX_U64 = (1n << 64n) - 1n;

function field(bytes: Uint8Array): bigint {
  let word = 0n;
  for (const byte of bytes) word = (word << 8n) | BigInt(byte);
  return word % BN254_SCALAR_FIELD;
}

function addressField(address: string): bigint {
  return field(hash(Address.fromString(address).toScVal().toXDR()));
}

const domain = new Uint8Array(32);
domain.set(new TextEncoder().encode("SQ-commit-v1"));

export interface TestnetCommitment {
  contractId: string;
  rfqId: bigint;
  maker: string;
  sellToken: string;
  buyToken: string;
  sellAmount: bigint;
  receiveAmount: bigint;
  salt: bigint;
}

/** Matches the Soroban contract's Testnet Poseidon2 commitment. */
export function testnetCommitment(input: TestnetCommitment): bigint {
  if (
    ![input.contractId, input.sellToken, input.buyToken].every(StrKey.isValidContract) ||
    input.rfqId < 0n || input.rfqId > MAX_U64 ||
    input.sellAmount <= 0n || input.sellAmount > MAX_I128 ||
    input.receiveAmount <= 0n || input.receiveAmount > MAX_I128 ||
    input.salt <= 0n || input.salt >= BN254_SCALAR_FIELD
  ) {
    throw new RangeError("Invalid Soroban commitment terms");
  }

  return poseidon2Hash([
    field(domain),
    field(hash(new TextEncoder().encode(Networks.TESTNET))),
    addressField(input.contractId),
    input.rfqId,
    addressField(input.maker),
    addressField(input.sellToken),
    addressField(input.buyToken),
    input.sellAmount,
    input.receiveAmount,
    input.salt,
  ]);
}
