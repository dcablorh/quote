import { describe, expect, it } from "vitest";
import { LATEST_TESTNET_CONTRACT_ID, SorobanTestnetClient, TESTNET_DEPLOYMENT } from "../soroban-adapter";

describe("SorobanTestnetClient & deployment evidence", () => {
  it("exposes valid Stellar Testnet contract ID and 20 verified transactions", () => {
    expect(TESTNET_DEPLOYMENT.network).toBe("testnet");
    expect(TESTNET_DEPLOYMENT.contractId).toMatch(/^C[A-Z2-7]{55}$/);
    if (!process.env.SEALQUOTE_TESTNET_CONTRACT_ID && !process.env.STELLAR_CONTRACT_ID) {
      expect(TESTNET_DEPLOYMENT.contractId).toBe(LATEST_TESTNET_CONTRACT_ID);
    }
    expect(LATEST_TESTNET_CONTRACT_ID).toBe("CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ");
    expect(TESTNET_DEPLOYMENT.wasmSha256).toBe("8f69a8e813a07abe7e16bc831c812ae20f4750d23764e51e13c037f4c3266af0");
    expect(TESTNET_DEPLOYMENT.wasmSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(TESTNET_DEPLOYMENT.verifiedTransactions).toHaveLength(20);
    for (const tx of TESTNET_DEPLOYMENT.verifiedTransactions) {
      expect(tx.txHash).toMatch(/^[0-9a-f]{64}$/);
      expect(tx.explorerUrl).toContain(tx.txHash);
    }
  });

  it("constructs a SorobanTestnetClient bound to the Testnet RPC and contract", () => {
    const client = new SorobanTestnetClient();
    expect(client.rpcUrl).toContain("soroban-testnet.stellar.org");
    expect(client.contractId).toBe(TESTNET_DEPLOYMENT.contractId);
  });
});
