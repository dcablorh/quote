/**
 * SorobanTestnetClient — live Stellar Testnet RPC adapter for SealQuote.
 *
 * Connects to https://soroban-testnet.stellar.org via @stellar/stellar-sdk
 * to verify ledger health, inspect deployed contract metadata, and query
 * confirmed Testnet transaction receipts.
 *
 * The deployment record below is the latest Stellar Testnet run (program
 * CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ, 20 confirmed
 * transactions). It matches README.md and docs/STELLAR_2026.md. The earlier
 * two-dealer run is kept in docs/STELLAR_PREVIOUS_DEPLOYMENT.md.
 */
import { rpc } from "@stellar/stellar-sdk";

export interface VerifiedTestnetTx {
  step: string;
  rfqId: number;
  txHash: string;
  summary: string;
  explorerUrl: string;
}

export interface TestnetDeploymentEvidence {
  network: "testnet";
  rpcUrl: string;
  explorerBaseUrl: string;
  contractId: string;
  contractExplorerUrl: string;
  wasmSha256: string;
  wasmSizeBytes: number;
  tokens: {
    /** Native XLM token contract used as the sell token in the latest run. */
    sellXlm: string;
    /** SQDEMO test token contract created for the latest run. */
    buySqdemo: string;
  };
  verifiedTransactions: VerifiedTestnetTx[];
  /** Plain note about what the recorded run ended with. */
  runOutcome: string;
}

const EXPLORER_BASE = "https://stellar.expert/explorer/testnet";

/** Latest SealQuote program on Stellar Testnet (see README.md). */
export const LATEST_TESTNET_CONTRACT_ID =
  "CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ";

const CONTRACT_ID =
  process.env.SEALQUOTE_TESTNET_CONTRACT_ID ||
  process.env.STELLAR_CONTRACT_ID ||
  LATEST_TESTNET_CONTRACT_ID;

function txEntry(rfqId: number, step: string, txHash: string, summary: string): VerifiedTestnetTx {
  return {
    rfqId,
    step,
    txHash,
    summary,
    explorerUrl: `${EXPLORER_BASE}/tx/${txHash}`,
  };
}

export const TESTNET_DEPLOYMENT: TestnetDeploymentEvidence = {
  network: "testnet",
  rpcUrl: process.env.STELLAR_RPC_URL || "https://soroban-testnet.stellar.org",
  explorerBaseUrl: EXPLORER_BASE,
  contractId: CONTRACT_ID,
  contractExplorerUrl: `${EXPLORER_BASE}/contract/${CONTRACT_ID}`,
  wasmSha256: "8f69a8e813a07abe7e16bc831c812ae20f4750d23764e51e13c037f4c3266af0",
  wasmSizeBytes: 30365,
  tokens: {
    sellXlm: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
    buySqdemo: "CAMGVE4QE24EU2PB5NVHDALABN3MQBWG6VCC3L2IINDLIGMVT5KDNY2Y",
  },
  verifiedTransactions: [
    txEntry(0, "upload program", "73cbb6934de26ff2b5d7b468608f9f93c824f58fbccdab86c793454b1c709d45", "Program uploaded (ledger 6455357, fee 75,841 stroops)"),
    txEntry(0, "deploy program", "6defcb67c4b7e187c5a6590435ea0d9999d41de9bdcd00198a95cfd6f6384d25", "Program deployed as CDGAQEBL...THHMJ (ledger 6455358, fee 14,953 stroops)"),
    txEntry(0, "create test token", "0dea06b00ecebb88df3be75996bf5a0e72e829a97e9940156a202f9fcd4928a8", "SQDEMO test token created (ledger 6455359, fee 51,711 stroops)"),
    txEntry(0, "dealer 1 trustline", "accd10aaa3b8eaaf7ecb6c7d37482e9dc053d2676dc793cbb67204d82d384ccd", "Dealer 1 allowed to hold SQDEMO (ledger 6455360, fee 100 stroops)"),
    txEntry(0, "dealer 2 trustline", "5b8cde18ca43488122334bf9617560ecc502ab0b0baa951ce2c28b9afb0ccf66", "Dealer 2 allowed to hold SQDEMO (ledger 6455361, fee 100 stroops)"),
    txEntry(0, "dealer 3 trustline", "ed6eabfbad590a8709fc38348af4c688a04889bb72d85288cb5ac0363b5ce893", "Dealer 3 allowed to hold SQDEMO (ledger 6455362, fee 100 stroops)"),
    txEntry(0, "treasury trustline", "159a5d569db900c3b52f6c046e29b5890523ed61110d2f518f4e3a5fb7f984a9", "Treasury allowed to hold SQDEMO (ledger 6455363, fee 100 stroops)"),
    txEntry(0, "fund dealers", "d795d669c5c08639339b10fbca9a6302505e342d69c7c6d16348541d82f2c785", "Dealers funded with SQDEMO (ledger 6455364, fee 300 stroops)"),
    txEntry(1, "open request", "740731de078f1c5f329cbd7bf28edc2b307bef9dc1521e2a2104e92be945fa96", "Treasury opened a three-dealer request and locked its money (ledger 6455365, fee 221,722 stroops)"),
    txEntry(1, "dealer 1 seals", "d1d6be51932677a2f0798e3c0d33b9b2f83a281310c5aa6109bb3387802dc7db", "Dealer 1 sealed an offer and locked a deposit (ledger 6455366, fee 64,109 stroops)"),
    txEntry(1, "dealer 2 seals", "641975af066ee7a2ddd61ee6fcd8faa178ebb0a32b11e561d311daa0bd34fddb", "Dealer 2 sealed an offer and locked a deposit (ledger 6455367, fee 52,362 stroops)"),
    txEntry(1, "dealer 3 seals", "79d2bdbe05d0b23fb789e4e8d22faee98f9e56e19a9f5333624f8b3dccf595a1", "Dealer 3 sealed an offer and locked a deposit (ledger 6455368, fee 52,382 stroops)"),
    txEntry(1, "dealer 1 opens", "68c6fe001041ffecc713e514eae1730ebfc6ca693843cbc1694a821c0fbf56f2", "Dealer 1 opened its sealed offer (ledger 6455378, fee 5,861 stroops)"),
    txEntry(1, "dealer 2 opens", "9719eb93040444a4bc7573252275f9f8cf145a6c9e17184cc9681284801e8066", "Dealer 2 opened its sealed offer (ledger 6455379, fee 5,859 stroops)"),
    txEntry(1, "dealer 3 opens", "17cb2a90d4ef12c715f11ac1c2571bb1afaeef2b08be37dfc06236c12f941d2c", "Dealer 3 opened its sealed offer (ledger 6455381, fee 5,861 stroops)"),
    txEntry(1, "pick the winner", "fd831193e668c3ee1bc22314f5965f45b762b9ba23c4966753791d2ac96e51e0", "Best offer chosen as winner (ledger 6455389, fee 8,746 stroops)"),
    txEntry(1, "publish fresh price", "91b041bb116e75ac0fcb61cadb294a01de6727c1c96938035c8ffe162d48cc9a", "Authorised signer published a fresh reference price (ledger 6455390, fee 4,020 stroops)"),
    txEntry(1, "settle both sides", "e831c914b694c4b49fd836fc398edfdfe004479dd6d3d7f66efa6f8fe5d15ca5", "Both sides of the trade happened together (ledger 6455391, fee 112,258 stroops)"),
    txEntry(1, "refund honest loser", "28d0fe3ced4418da550db2fa6b4d411d338d7d1d0d82880ebeb3d79b1ca1dcbd", "Honest losing dealer got its deposit back (ledger 6455392, fee 8,112 stroops)"),
    txEntry(1, "refund rejected dealer", "17d91f04659b636b41a4e883534965c45d48940bcacc3e4449a39e300ecb213b", "Rejected dealer got its deposit back minus the penalty (ledger 6455393, fee 10,821 stroops)"),
  ],
  runOutcome:
    "The run ended Settled with 0 left in the program. Total fees for all 20 steps: 695,318 stroops.",
};

export class SorobanTestnetClient {
  readonly rpcUrl: string;
  readonly contractId: string;
  private server: rpc.Server;

  constructor(
    rpcUrl = TESTNET_DEPLOYMENT.rpcUrl,
    contractId = TESTNET_DEPLOYMENT.contractId,
  ) {
    this.rpcUrl = rpcUrl;
    this.contractId = contractId;
    this.server = new rpc.Server(rpcUrl);
  }

  async getHealth(): Promise<{ status: string; latestLedger: number; oldestLedger: number }> {
    const h = await this.server.getHealth();
    return {
      status: h.status,
      latestLedger: h.latestLedger,
      oldestLedger: h.oldestLedger,
    };
  }

  async getTransactionStatus(txHash: string): Promise<{ status: string; ledger?: number }> {
    const tx = await this.server.getTransaction(txHash);
    return {
      status: tx.status,
      ledger: "ledger" in tx ? tx.ledger : undefined,
    };
  }
}
