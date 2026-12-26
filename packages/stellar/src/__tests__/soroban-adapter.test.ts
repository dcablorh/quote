import { describe, expect, it } from "vitest";
import { SorobanTestnetClient, TESTNET_DEPLOYMENT } from "../soroban-adapter";

describe("SorobanTestnetClient & deployment evidence", () => {
  it("exposes valid Stellar Testnet contract ID and 10 verified transactions", () => {
    expect(TESTNET_DEPLOYMENT.network).toBe("testnet");
    expect(TESTNET_DEPLOYMENT.contractId).toMatch(/^C[A-Z2-7]{55}$/);
    expect(TESTNET_DEPLOYMENT.wasmSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(TESTNET_DEPLOYMENT.verifiedTransactions).toHaveLength(10);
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
