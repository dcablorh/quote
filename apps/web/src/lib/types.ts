export interface RfqSummary {
  id: string;
  sellAssetId: string;
  buyAssetId: string;
  sellAmount: string;
  minReceive: string;
  status: string;
  phase: string;
  openedAt: number;
  commitEndsAt: number;
  revealEndsAt: number;
  graceEndsAt: number;
  commitCount: number;
  revealedCount: number;
  winnerMakerId: string | null;
  winnerReceiveAmount: string | null;
  takerOrgId: string;
  eligibleMakerIds: string[];
  feeBps: number;
  makerCollateral: string;
  makerCollateralAssetId: string;
  network: string;
  contractId: string;
}

export interface RfqCommit {
  makerId: string;
  commitment: string;
  commitSequence: number;
  committedAt: number;
  status: string;
  receiveAmount: string | null;
  revealedAt: number | null;
  invalidReason: string | null;
  isWinner: boolean;
}

export interface RfqEvent {
  id: string;
  type: string;
  txHash: string;
  ledgerSequence: number;
  eventIndex: number;
  network: string;
  contractId: string;
  rfqId: string | null;
  timestamp: number;
  payload: Record<string, string | number | boolean | null>;
}

export interface RfqDetail extends RfqSummary {
  now: number;
  createdAt: number;
  takerId: string;
  nonRevealPenaltyBps: number;
  winnerDefaultPenaltyBps: number;
  oracleMaxAgeSeconds: number;
  oracleMaxDeviationBps: number;
  creationOracle: { price: string; decimals: number; source: string; observedAt: number; live: boolean };
  currentOracle: { price: string; decimals: number; source: string; observedAt: number; live: boolean } | null;
  cancelReason: string | null;
  closedAt: number | null;
  settlement: {
    txHash: string;
    ledgerSequence: number;
    settledAt: number;
    receiveAmount: string;
    fee: string;
    netReceive: string;
    referencePrice: string;
  } | null;
  penaltyLedger: { makerId: string; amount: string; reason: string; recipientId: string }[];
  oracleGuard: { ok: true } | { ok: false; code: string; message: string };
  ranking: { makerId: string; receiveAmount: string; netReceive: string; commitSequence: number; revealedAt: number | null; isWinner: boolean }[];
  commits: RfqCommit[];
  escrows: { id: string; partyId: string; assetId: string; amount: string; purpose: string; status: string; releasedTo: string | null }[];
  events: RfqEvent[];
  actions: Record<string, boolean>;
}

export interface MemberView {
  id: string;
  orgId: string;
  name: string;
  role: string;
  title: string;
  accountId: string;
  address: string;
}
