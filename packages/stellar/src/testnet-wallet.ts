import {
  Account, Address, BASE_FEE, Contract, Networks, StrKey, Transaction,
  TransactionBuilder, nativeToScVal, rpc, scValToNative, type xdr,
} from "@stellar/stellar-sdk";
import { validateStandardTestnetAssets } from "./testnet-assets";

export const TESTNET_PASSPHRASE = Networks.TESTNET;
const endpoint = "https://soroban-testnet.stellar.org";
const rpcServer = new rpc.Server(endpoint);

export const testnetAddress = (value: string) => Address.fromString(value).toScVal();
export const testnetUint = (value: bigint, type: "u32" | "u64" | "u256") => nativeToScVal(value, { type });
export const testnetAmount = (value: bigint) => nativeToScVal(value, { type: "i128" });
export const testnetMakers = (values: string[]) => nativeToScVal(values.map(testnetAddress));

export async function testnetLedgerTime() {
  return BigInt((await rpcServer.getLatestLedger()).closeTime);
}

export async function readTestnetRfq(contractId: string, rfqId: bigint) {
  const response = await rpcServer.simulateTransaction(new TransactionBuilder(
    new Account("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF", "0"),
    { fee: BASE_FEE, networkPassphrase: Networks.TESTNET },
  ).addOperation(new Contract(contractId).call("get_rfq_view", testnetUint(rfqId, "u64"))).setTimeout(30).build());
  if (!rpc.Api.isSimulationSuccess(response) || !response.result) {
    throw new Error("Could not read the RFQ. Check the contract ID and RFQ number.");
  }
  return scValToNative(response.result.retval) as {
    taker: string; sell_token: string; buy_token: string; collateral_token: string;
    sell_amount: bigint; min_receive: bigint; maker_collateral: bigint; eligible_makers: string[];
    commit_end: bigint; reveal_end: bigint; grace_end: bigint;
    oracle: string; winner: string | null; winner_receive: bigint; status: number; fee_bps: number;
  };
}

/** The deployed contract retains nonzero execution fees but has no fee recipient or claim method.
 * Restrict new application SDK calls without changing recorded historic RFQ terms or settlement paths. */
export function validateTestnetCallPolicy(method: string, args: xdr.ScVal[]) {
  if (method !== "open_rfq") return;
  if (args.length !== 18 || args[11]?.type !== "scvU32") {
    throw new Error("The new Testnet RFQ execution fee field is missing or invalid.");
  }
  if (scValToNative(args[11]) !== 0) {
    throw new Error("New Testnet RFQs require a zero execution fee until a fee recipient and withdrawal policy is approved.");
  }
  validateStandardTestnetAssets(String(scValToNative(args[2])), String(scValToNative(args[3])), String(scValToNative(args[7])));
}

export async function prepareTestnetCall(
  source: string, contractId: string, method: string, args: xdr.ScVal[],
) {
  if (!StrKey.isValidEd25519PublicKey(source) || !StrKey.isValidContract(contractId)) {
    throw new Error("A valid Testnet wallet and Soroban contract ID are required.");
  }
  validateTestnetCallPolicy(method, args);
  const network = await rpcServer.getNetwork();
  if (network.passphrase !== Networks.TESTNET || Number(network.protocolVersion) < 30) {
    throw new Error("The RPC endpoint must be Stellar Testnet running Protocol 30 or newer.");
  }
  const account = await rpcServer.getAccount(source);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: Networks.TESTNET })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(180)
    .build();
  const simulation = await rpcServer.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(simulation)) {
    const reason = rpc.Api.isSimulationError(simulation) ? simulation.error : "Restore archived entries first.";
    throw new Error(reason);
  }
  return rpc.assembleTransaction(tx, simulation).build();
}

function hex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function submitTestnetCall(
  prepared: Transaction, signedXdr: string, onHash: (hash: string) => void,
) {
  const signed = TransactionBuilder.fromXDR(signedXdr, Networks.TESTNET);
  const hash = hex(prepared.hash());
  if (!(signed instanceof Transaction) || hex(signed.hash()) !== hash || !signed.signatures.length) {
    throw new Error("The wallet returned a different or unsigned transaction.");
  }
  onHash(hash);
  const submission = await rpcServer.sendTransaction(signed);
  if (submission.status === "ERROR") throw new Error("The RPC rejected submission. Check the transaction before retrying.");
  for (let attempt = 0; attempt < 12; attempt++) {
    const result = await checkTestnetCall(hash);
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 2_000));
  }
  throw new Error("Ledger outcome is unknown. Check the transaction hash before trying again.");
}

export async function checkTestnetCall(hash: string) {
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error("Enter a valid transaction hash.");
  const result = await rpcServer.getTransaction(hash);
  if (result.status === "FAILED") throw new Error("The ledger recorded a failed transaction.");
  if (result.status !== "SUCCESS") return null;
  return { ledger: result.ledger, feeCharged: result.resultXdr.feeCharged.toString(), accepted: result.returnValue ? scValToNative(result.returnValue) !== false : true };
}
