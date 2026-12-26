/**
 * SorobanTestnetClient — live Stellar Testnet RPC adapter for SealQuote.
 *
 * Connects to https://soroban-testnet.stellar.org via @stellar/stellar-sdk
 * to verify ledger health, inspect deployed contract metadata, and query
 * confirmed Testnet transaction receipts.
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
    tUSDC: string;
    tEURC: string;
    tCOL: string;
  };
  verifiedTransactions: VerifiedTestnetTx[];
  verifiedRejection: {
    step: string;
    rfqId: number;
    errorCode: string;
    summary: string;
  };
}

const EXPLORER_BASE = "https://stellar.expert/explorer/testnet";
const CONTRACT_ID =
  process.env.STELLAR_CONTRACT_ID ||
  "CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G";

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
  wasmSha256: "646cb1bd87af4c7545ddaf13d6dc95d5a1ff2e97601b0b1b0cc1e47f2d2190dd",
  wasmSizeBytes: 67931,
  tokens: {
    tUSDC: "CAZS2IQB5HUMOYX64SPS3I2ADQ3Z4RWQW4MUPYKOVP6EYAHNJIRRUOBS",
    tEURC: "CDUW7VSMXZEH5Q2ITVZ3N76CZPU67AYQUWXNOV7IBC3EEHZEPVMMUAH5",
    tCOL: "CDKQMQIVZ6OB4G76J7COIHLC4F5MEGOQJTLUWGQIM63QKI4O4QLNVRJQ",
  },
  verifiedTransactions: [
    txEntry(1, "open_rfq", "ef14862733c27e726f2cdc48995cb0c88cb53e8d176874fd95ddc762b8441fd6", "Taker escrowed 100.0000000 tUSDC"),
    txEntry(1, "commit (maker1)", "e7fb61e974522001d27cdc736946a068deaf456030e38a7a3d9a5eda267c9872", "Seq #1 sealed Poseidon commitment + 5 tCOL collateral"),
    txEntry(1, "commit (maker2)", "80fe336c46443c91e00aea9e9d14e2b2b75b2e7d3c037770a99a11aed117172c", "Seq #2 sealed Poseidon commitment + 5 tCOL collateral"),
    txEntry(1, "reveal (maker1)", "1fe86168920a27b4860ee3254dfb73b539f9f22360d18b31eec17972add387ff", "On-chain Poseidon verification returned true"),
    txEntry(1, "reveal (maker2 altered)", "2c97ead94ec0b4dfca402fa5303bdcc69cf9b46c49fe76f13faa96be1e4bd94f", "Altered quote (+1 stroop) returned false; marked invalid"),
    txEntry(1, "finalize", "651c3c6dde96e7259b7d2f4ebc104d67dd807c4d56ba8bcd67d1193686e48894", "Maker1 selected winner; Maker2 slashed 20% (1 tCOL) to taker"),
    txEntry(1, "settle", "d080429f142b44438290e723592b600c7a6178364ba63b33bc860178ad1cbd61", "Atomic swap: 100.3995 tEURC net to taker, 0.1005 tEURC fee, 100 tUSDC + 5 tCOL to maker1"),
    txEntry(2, "open_rfq", "96e087589cf8a4b18bda737e1cb53d29eb70bffa204729bd8aedc1aa21557166", "Taker escrowed 50.0000000 tUSDC"),
    txEntry(2, "expire", "40229ae5221092e6a0cbddc9f9955d2b6ce1ab14da0e98ab31e734ba9a284bdf", "Grace window elapsed; marked Expired"),
    txEntry(2, "refund", "bec393ce27cebb772a4eff9bbdff53b971c36cb272ffda566285b0fa6e1d798d", "Returned full 50.0000000 tUSDC escrow to taker; marked Closed"),
  ],
  verifiedRejection: {
    step: "settle (stale oracle)",
    rfqId: 1,
    errorCode: "Error(Contract, #10)",
    summary: "Rejected settlement with observed_at 500s old (> 120s oracle_max_age) with no state change",
  },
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
