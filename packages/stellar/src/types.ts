import type { OracleSnapshot } from "@sealquote/domain";

export type NetworkId = "local-sim" | "testnet";

export interface LedgerEvent {
  id: string;
  network: NetworkId;
  contractId: string;
  txHash: string;
  ledgerSequence: number;
  eventIndex: number;
  type:
    | "rfq_opened"
    | "collateral_locked"
    | "bid_committed"
    | "bid_revealed"
    | "bid_reveal_rejected"
    | "rfq_finalized"
    | "rfq_settled"
    | "rfq_expired"
    | "rfq_defaulted"
    | "rfq_refunded"
    | "oracle_paused"
    | "oracle_snapshot";
  rfqId: string | null;
  timestamp: number;
  payload: Record<string, string | number | boolean | null>;
}

export interface LedgerAdapter {
  readonly network: NetworkId;
  readonly contractId: string;
  /** Authoritative ledger close time in seconds. */
  ledgerTime(): number;
  listEvents(sinceSequence?: number): LedgerEvent[];
  oracleSnapshot(rfqId: string | null): OracleSnapshot | null;
}

export class LedgerError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
  ) {
    super(message);
    this.name = "LedgerError";
  }
}
