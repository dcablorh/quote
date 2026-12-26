/**
 * SealQuote commitment scheme — cross-language two-level Poseidon BN254 (CAP-75 / CAP-74).
 *
 * Uses circomlib-compatible BN254 Poseidon matching `stellar/rs-soroban-poseidon` v30
 * (`poseidon_hash::<6, Bn254Fr>` for 5 inputs and `poseidon_hash::<3, Bn254Fr>` for 2 inputs):
 *
 *   left       = poseidon5([ DOMAIN, networkId, contractId, rfqId, maker ])
 *   right      = poseidon5([ sellAsset, buyAsset, sellAmount, receiveAmount, salt ])
 *   commitment = poseidon2([ left, right ])
 *
 * Every string is hashed to a field element with SHA-256 (mod p).
 * The salt is a 31-byte random value in [1, p-1] kept client-side only.
 */
import { poseidon2, poseidon5 } from "poseidon-lite";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

export const BN254_SCALAR_FIELD =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;

export const COMMIT_DOMAIN = "sealquote.commit.v1";

export function stringToField(value: string): bigint {
  const digest = sha256(utf8ToBytes(value));
  let n = 0n;
  for (const byte of digest) n = (n << 8n) | BigInt(byte);
  return n % BN254_SCALAR_FIELD;
}

export function fieldToHex(value: bigint): string {
  if (value < 0n || value >= BN254_SCALAR_FIELD) {
    throw new Error("field element out of range");
  }
  return "0x" + value.toString(16).padStart(64, "0");
}

export function amountToField(value: bigint): bigint {
  if (value < 0n) throw new Error("amount must be non-negative");
  if (value >= BN254_SCALAR_FIELD) throw new Error("amount exceeds BN254 scalar field");
  return value;
}

export interface CommitmentInput {
  networkId: string;
  contractId: string;
  rfqId: string;
  maker: string;
  sellAssetId: string;
  buyAssetId: string;
  sellAmount: bigint;
  receiveAmount: bigint;
  salt: bigint;
}

export function commitmentFields(input: CommitmentInput): bigint[] {
  if (input.salt <= 0n || input.salt >= BN254_SCALAR_FIELD) {
    throw new Error("salt out of field range");
  }
  return [
    stringToField(COMMIT_DOMAIN),
    stringToField(input.networkId),
    stringToField(input.contractId),
    stringToField(input.rfqId),
    stringToField(input.maker),
    stringToField(input.sellAssetId),
    stringToField(input.buyAssetId),
    amountToField(input.sellAmount),
    amountToField(input.receiveAmount),
    input.salt,
  ];
}

export function computeCommitmentFromFields(fields: bigint[]): bigint {
  if (fields.length !== 10) {
    throw new Error("commitment requires exactly 10 field elements");
  }
  const left = poseidon5(fields.slice(0, 5));
  const right = poseidon5(fields.slice(5, 10));
  return poseidon2([left, right]);
}

export function computeCommitment(input: CommitmentInput): bigint {
  return computeCommitmentFromFields(commitmentFields(input));
}

export function commitmentHex(input: CommitmentInput): string {
  return "0x" + computeCommitment(input).toString(16).padStart(64, "0");
}

/** Parse a 0x-prefixed 32-byte field element (or decimal string) into a bigint. */
export function parseCommitment(value: string): bigint {
  const raw = value.trim();
  if (!/^0x[0-9a-fA-F]{1,64}$/.test(raw) && !/^[0-9]+$/.test(raw)) {
    throw new Error("commitment must be a 0x-prefixed hex field element");
  }
  const n = BigInt(raw);
  if (n <= 0n || n >= BN254_SCALAR_FIELD) throw new Error("commitment out of field range");
  return n;
}

export function parseSalt(value: string): bigint {
  const raw = value.trim();
  const hex = raw.startsWith("0x") ? raw.slice(2) : raw;
  if (!/^[0-9a-fA-F]+$/.test(hex)) throw new Error("salt must be hex");
  const n = BigInt("0x" + hex);
  if (n <= 0n || n >= BN254_SCALAR_FIELD) throw new Error("salt out of field range");
  return n;
}

/** Generate 31 random bytes (248 bits) as a field-safe salt. */
export function generateSaltHex(): string {
  const bytes = new Uint8Array(31);
  globalThis.crypto.getRandomValues(bytes);
  bytes[0] = (bytes[0] & 0x7f) || 0x01;
  return "0x" + bytesToHex(bytes);
}

/** Verify a reveal against a stored commitment. */
export function verifyReveal(input: CommitmentInput, expected: bigint): boolean {
  try {
    return computeCommitment(input) === expected;
  } catch {
    return false;
  }
}
