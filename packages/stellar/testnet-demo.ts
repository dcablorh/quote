import { appendFileSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { Address, Asset, BASE_FEE, Contract, Keypair, Networks, Operation, TransactionBuilder, hash, nativeToScVal, rpc, scValToNative } from "@stellar/stellar-sdk";
import { testnetCommitment } from "./src/testnet-commitment";

const rpcUrl = "https://soroban-testnet.stellar.org";
const rpcServer = new rpc.Server(rpcUrl);
const networkPassphrase = Networks.TESTNET;
const evidence = process.argv[2];
if (!evidence || !process.argv.includes("--run-testnet")) throw new Error("Supply an evidence JSONL path and --run-testnet.");
const log = (entry: Record<string, unknown>) => {
  const line = JSON.stringify(entry, (_, value) => typeof value === "bigint" ? value.toString() : value);
  appendFileSync(evidence, line + "\n");
  console.log(line);
};
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
async function readRpc<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try { return await operation(); }
    catch (error) {
      if (attempt === 5) throw error;
      await sleep(attempt * 750);
    }
  }
}
const currentTime = () => readRpc(async () => {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json", connection: "close" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getHealth" }),
    signal: AbortSignal.timeout(10_000),
  });
  const { result } = await response.json() as { result?: { latestLedgerCloseTime: string } };
  if (!response.ok || !result?.latestLedgerCloseTime) throw new Error("Testnet ledger time is unavailable.");
  return BigInt(result.latestLedgerCloseTime);
});
async function waitForLedger(target: bigint) {
  for (;;) {
    const remaining = target - await currentTime();
    if (remaining <= 0n) return;
    await sleep(Math.max(2_000, Number(remaining) * 1_000));
  }
}
const network = await readRpc(() => rpcServer.getNetwork());
if (network.passphrase !== networkPassphrase || Number(network.protocolVersion) !== 30) {
  throw new Error("Expected Stellar Testnet Protocol 30.");
}
const rawWasm = readFileSync(new URL("../../contracts/sealquote/target/wasm32v1-none/release/sealquote.wasm", import.meta.url));
const wasmHash = hash(rawWasm);
log({ network: "Stellar Testnet", protocol: 30, rpcUrl, wasmHash: Buffer.from(wasmHash).toString("hex") });

const treasury = Keypair.random();
const makers = [Keypair.random(), Keypair.random(), Keypair.random()];
const oracle = Keypair.random();
const issuer = Keypair.random();
const accounts = [treasury, ...makers, oracle, issuer];
for (const [index, key] of accounts.entries()) {
  const response = await fetch(`https://friendbot.stellar.org/?addr=${key.publicKey()}`);
  if (!response.ok) throw new Error(`Friendbot failed for account ${index}: HTTP ${response.status}`);
  const result = await response.json() as { hash?: string };
  log({ step: `fund ${["treasury", "maker A", "maker B", "maker C", "oracle", "asset issuer"][index]}`, account: key.publicKey(), hash: result.hash });
}

async function run(step: string, signer: Keypair, operations: ReturnType<typeof Operation.payment>[], soroban = true) {
  const account = await readRpc(() => rpcServer.getAccount(signer.publicKey()));
  const builder = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase }).setTimeout(120);
  for (const operation of operations) builder.addOperation(operation);
  let transaction = builder.build();
  if (soroban) {
    const simulated = await readRpc(() => rpcServer.simulateTransaction(transaction));
    if (!rpc.Api.isSimulationSuccess(simulated)) {
      const detail = rpc.Api.isSimulationError(simulated) ? simulated.error : "Restore required";
      log({ step, status: "simulation rejected", detail });
      throw new Error(`Simulation rejected: ${step}`);
    }
    transaction = rpc.assembleTransaction(transaction, simulated).build();
  }
  transaction.sign(signer);
  const txHash = Buffer.from(transaction.hash()).toString("hex");
  log({ step, hash: txHash, status: "submitting" });
  const sent = await rpcServer.sendTransaction(transaction).catch(() => undefined);
  if (sent?.status === "ERROR") {
    log({ step, hash: txHash, status: "submission rejected", detail: sent.errorResult?.toXDR("base64") });
    throw new Error(`Submission rejected: ${step}`);
  }
  for (let attempt = 0; attempt < 35; attempt++) {
    const result = await readRpc(() => rpcServer.getTransaction(txHash));
    if (result.status !== "NOT_FOUND") {
      const value = result.status === "SUCCESS" && result.returnValue ? scValToNative(result.returnValue) : null;
      log({ step, hash: txHash, ledger: result.ledger, closedAt: result.createdAt, feeStroops: result.resultXdr.feeCharged.toString(), status: result.status, returnValue: value });
      if (result.status !== "SUCCESS") throw new Error(`Ledger transaction failed: ${step}`);
      return value;
    }
    await sleep(1_500);
  }
  log({ step, hash: txHash, status: "unknown" });
  throw new Error(`Check transaction ${txHash} before retrying`);
}

const deploy = (step: string, operation: ReturnType<typeof Operation.payment>) => run(step, treasury, [operation]);
await deploy("upload auction WASM", Operation.uploadContractWasm({ wasm: rawWasm }));
const contractId = await deploy("deploy auction contract", Operation.createCustomContract({ address: Address.fromString(treasury.publicKey()), wasmHash })) as string;
const sellAsset = Asset.native();
const buyAsset = new Asset("SQDEMO", issuer.publicKey());
const sellToken = sellAsset.contractId(networkPassphrase);
const buyToken = buyAsset.contractId(networkPassphrase);
log({ contractId, sellToken, buyToken, issuer: issuer.publicKey() });
const deploySac = async (asset: Asset, id: string, name: string) => {
  const { entries } = await readRpc(() => rpcServer.getLedgerEntries(new Contract(id).getFootprint()));
  if (entries.length === 0) await deploy(name, Operation.createStellarAssetContract({ asset }));
};
await deploySac(sellAsset, sellToken, "deploy native XLM SAC");
await deploySac(buyAsset, buyToken, "deploy SQDEMO SAC");
for (const [index, maker] of makers.entries()) {
  await run(`trustline maker ${index + 1}`, maker, [Operation.changeTrust({ asset: buyAsset })], false);
}
await run("trustline treasury", treasury, [Operation.changeTrust({ asset: buyAsset })], false);
await run("fund makers with SQDEMO", issuer, makers.map(maker => Operation.payment({ destination: maker.publicKey(), asset: buyAsset, amount: "2" })), false);

const contract = new Contract(contractId);
const a = (value: string) => Address.fromString(value).toScVal();
const u32 = (value: number) => nativeToScVal(value, { type: "u32" });
const u64 = (value: bigint) => nativeToScVal(value, { type: "u64" });
const i128 = (value: bigint) => nativeToScVal(value, { type: "i128" });
const u256 = (value: bigint) => nativeToScVal(value, { type: "u256" });
const id = u64(1n);
const call = (label: string, key: Keypair, name: string, ...args: ReturnType<typeof nativeToScVal>[]) =>
  run(label, key, [contract.call(name, id, ...args)]);
const read = async (operation = contract.call("get_rfq_view", id)) => {
  const account = await readRpc(() => rpcServer.getAccount(treasury.publicKey()));
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase }).addOperation(operation).setTimeout(30).build();
  const result = await readRpc(() => rpcServer.simulateTransaction(tx));
  if (!rpc.Api.isSimulationSuccess(result) || !result.result) throw new Error("RFQ state could not be read");
  return scValToNative(result.result.retval);
};

const amount = 10_000_000n;
const quotes = [10_000_000n, 10_100_000n, 10_200_000n];
const salts = makers.map(() => BigInt(`0x${randomBytes(31).toString("hex")}`));
await call("open three-maker RFQ", treasury, "open_rfq",
  a(treasury.publicKey()), a(sellToken), a(buyToken), i128(amount), i128(9_900_000n), i128(1_000_000n),
  a(sellToken), u64(55n), u64(55n), u64(180n), u32(0), u32(1_000), u32(1_000),
  nativeToScVal(makers.map(maker => a(maker.publicKey()))), a(oracle.publicKey()), u64(75n), u32(250));
const initial = await read();
log({ step: "RFQ windows", id: 1, commitEnd: initial.commit_end, revealEnd: initial.reveal_end, graceEnd: initial.grace_end });
for (const [index, maker] of makers.entries()) {
  const commitment = testnetCommitment({
    contractId, rfqId: 1n, maker: maker.publicKey(), sellToken, buyToken, sellAmount: amount, receiveAmount: quotes[index], salt: salts[index],
  });
  await call(`commit maker ${index + 1}`, maker, "commit", a(maker.publicKey()), u256(commitment));
}
await waitForLedger(initial.commit_end);
const results = [];
for (const [index, maker] of makers.entries()) {
  results.push(await call(`reveal maker ${index + 1}`, maker, "reveal",
    a(maker.publicKey()), i128(quotes[index] + (index === 2 ? 1n : 0n)), u256(salts[index])));
}
if (JSON.stringify(results) !== "[true,true,false]") throw new Error("Unexpected reveal classifications");
await waitForLedger(initial.reveal_end);
const winner = await call("finalize auction", treasury, "finalize");
if (winner !== makers[1].publicKey()) throw new Error("Unexpected winner");
await call("publish fresh demo reference", oracle, "publish_price", i128(quotes[1]), u64(await currentTime()));
await call("settle both legs", makers[1], "settle");
await call("refund honest loser", makers[0], "withdraw_refund", a(makers[0].publicKey()));
await call("refund invalid maker less penalty", makers[2], "withdraw_refund", a(makers[2].publicKey()));
const final = await read();
if (final.status !== 2 || final.winner !== winner || final.taker_escrow !== 0n) throw new Error("Final ledger state differs");
log({ step: "confirmed terminal state", contractId, status: "Settled", winner, receiveUnits: final.winner_receive, takerEscrow: final.taker_escrow });

const balance = (token: string, owner: string) => read(new Contract(token).call("balance", a(owner)));
const treasuryBuy = await balance(buyToken, treasury.publicKey());
const winnerBuy = await balance(buyToken, makers[1].publicKey());
const contractBuy = await balance(buyToken, contractId);
const contractSell = await balance(sellToken, contractId);
if (treasuryBuy !== quotes[1] || winnerBuy !== 20_000_000n - quotes[1] || contractBuy !== 0n || contractSell !== 0n) {
  throw new Error("Token balances differ from the expected settlement and refunds");
}
log({ step: "verified token balances", treasuryBuy, winnerBuy, contractBuy, contractSell });
