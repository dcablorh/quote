import fs from "node:fs";
import path from "node:path";
import { emptyLocalState, LocalLedger, type LocalState } from "@sealquote/stellar";
import type { Role } from "@sealquote/domain";
import { stateScope } from "./state-scope";

export interface Org {
  id: string;
  name: string;
  kind: "treasury" | "maker" | "protocol";
}

export interface Member {
  id: string;
  orgId: string;
  name: string;
  role: Role;
  title: string;
  accountId: string;
  address: string;
}

export interface Counterparty {
  id: string;
  orgId: string;
  name: string;
  address: string;
  status: "approved" | "pending";
}

export interface RiskLimit {
  orgId: string;
  assetId: string;
  maxExposure: string;
}

export interface AuditRecord {
  id: string;
  actorId: string;
  orgId: string;
  action: string;
  entityId: string;
  outcome: "ok" | "error";
  detail: string;
  timestamp: number;
}

export interface WebhookRecord {
  id: string;
  orgId: string;
  url: string;
  events: string[];
  secretMasked: string;
  createdAt: number;
}

export interface AppState {
  version: 1;
  ledger: LocalState;
  orgs: Org[];
  members: Member[];
  counterparties: Counterparty[];
  riskLimits: RiskLimit[];
  audit: AuditRecord[];
  webhooks: WebhookRecord[];
  idempotency: Record<string, { status: number; body: string; at: number }>;
  clockOffsetSeconds: number;
  seededAt: number;
}

export const ASSETS = [
  { id: "native", code: "XLM", label: "Stellar Lumens", decimals: 7 },
  { id: "USDC:LOCALSIM", code: "USDC", label: "USD Coin (local-sim test asset)", decimals: 7 },
  { id: "EURC:LOCALSIM", code: "EURC", label: "Euro Coin (local-sim test asset)", decimals: 7 },
];

const DATA_DIR = process.env.SEALQUOTE_DATA_DIR || (process.env.VERCEL ? "/tmp/sealquote-data" : ".data");
const STORE_FILE = path.join(DATA_DIR, "store.json");

let cache: AppState | null = null;

export function isLocalSim(): boolean {
  return (process.env.NEXT_PUBLIC_NETWORK || "local-sim") === "local-sim";
}

export function ledgerNow(state: AppState): number {
  const real = Math.floor(Date.now() / 1000);
  return isLocalSim() ? real + state.clockOffsetSeconds : real;
}

export function getLedger(state: AppState): LocalLedger {
  return new LocalLedger(state.ledger, () => ledgerNow(state));
}

export function seed(): AppState {
  const ledgerState = emptyLocalState("local-sim", "local-sim:sealquote-core");
  const ledger = new LocalLedger(ledgerState);
  ledger.ensureAccount({ id: "protocol:fees", orgId: "protocol", name: "Protocol fee account", role: "admin", address: "GFEESACCOUNT" });

  const orgs: Org[] = [
    { id: "org_meridian", name: "Meridian Treasury", kind: "treasury" },
    { id: "org_northwind", name: "Northwind Markets", kind: "maker" },
    { id: "org_helios", name: "Helios Liquidity", kind: "maker" },
    { id: "org_cobalt", name: "Cobalt Desk", kind: "maker" },
    { id: "protocol", name: "SealQuote Protocol", kind: "protocol" },
  ];

  const members: Member[] = [
    { id: "mem_ada", orgId: "org_meridian", name: "Ada Mensah", role: "admin", title: "Operations Admin", accountId: "acct_meridian", address: "GDEMOTAKER00000000000000000000000000000000000000000ADA" },
    { id: "mem_dana", orgId: "org_meridian", name: "Dana Okafor", role: "trader", title: "Treasury Trader", accountId: "acct_meridian", address: "GDEMOTAKER0000000000000000000000000000000000000000DANA" },
    { id: "mem_ravi", orgId: "org_meridian", name: "Ravi Shah", role: "risk", title: "Risk Officer", accountId: "acct_meridian", address: "GDEMOTAKER0000000000000000000000000000000000000000DANA" },
    { id: "mem_mina", orgId: "org_meridian", name: "Mina Torres", role: "approver", title: "Approver", accountId: "acct_meridian", address: "GDEMOTAKER0000000000000000000000000000000000000000DANA" },
    { id: "mem_alex", orgId: "org_northwind", name: "Alex Chen", role: "maker", title: "Market Maker — Northwind", accountId: "acct_northwind", address: "GDEMOMAKER0NORTHWIND0000000000000000000000000000000ALEX" },
    { id: "mem_hana", orgId: "org_helios", name: "Hana Ito", role: "maker", title: "Market Maker — Helios", accountId: "acct_helios", address: "GDEMOMAKER000HELIOS000000000000000000000000000000000HANA" },
    { id: "mem_cole", orgId: "org_cobalt", name: "Cole Mensah", role: "maker", title: "Market Maker — Cobalt", accountId: "acct_cobalt", address: "GDEMOMAKER000COBALT000000000000000000000000000000000COLE" },
  ];

  ledger.ensureAccount({ id: "acct_meridian", orgId: "org_meridian", name: "Meridian Treasury vault", role: "trader", address: "GDEMOTAKER..." });
  ledger.ensureAccount({ id: "acct_northwind", orgId: "org_northwind", name: "Northwind vault", role: "maker", address: "GDEMOMAKER0NORTHWIND..." });
  ledger.ensureAccount({ id: "acct_helios", orgId: "org_helios", name: "Helios vault", role: "maker", address: "GDEMOMAKER000HELIOS..." });
  ledger.ensureAccount({ id: "acct_cobalt", orgId: "org_cobalt", name: "Cobalt vault", role: "maker", address: "GDEMOMAKER000COBALT..." });

  ledger.fund("acct_meridian", "native", "250000");
  ledger.fund("acct_meridian", "USDC:LOCALSIM", "150000");
  ledger.fund("acct_meridian", "EURC:LOCALSIM", "150000");
  for (const acct of ["acct_northwind", "acct_helios", "acct_cobalt"]) {
    ledger.fund(acct, "native", "150000");
    ledger.fund(acct, "USDC:LOCALSIM", "300000");
    ledger.fund(acct, "EURC:LOCALSIM", "300000");
  }

  const counterparties: Counterparty[] = [
    { id: "cp_northwind", orgId: "org_meridian", name: "Northwind Markets", address: "GDEMOMAKER0NORTHWIND...", status: "approved" },
    { id: "cp_helios", orgId: "org_meridian", name: "Helios Liquidity", address: "GDEMOMAKER000HELIOS...", status: "approved" },
    { id: "cp_cobalt", orgId: "org_meridian", name: "Cobalt Desk", address: "GDEMOMAKER000COBALT...", status: "approved" },
    { id: "cp_meridian", orgId: "org_northwind", name: "Meridian Treasury", address: "GDEMOTAKER...", status: "approved" },
    { id: "cp_meridian_helios", orgId: "org_helios", name: "Meridian Treasury", address: "GDEMOTAKER...", status: "approved" },
    { id: "cp_meridian_cobalt", orgId: "org_cobalt", name: "Meridian Treasury", address: "GDEMOTAKER...", status: "approved" },
  ];

  return {
    version: 1,
    ledger: ledgerState,
    orgs,
    members,
    counterparties,
    riskLimits: [
      { orgId: "org_meridian", assetId: "native", maxExposure: "200000" },
      { orgId: "org_meridian", assetId: "USDC:LOCALSIM", maxExposure: "200000" },
      { orgId: "org_meridian", assetId: "EURC:LOCALSIM", maxExposure: "200000" },
      { orgId: "org_northwind", assetId: "USDC:LOCALSIM", maxExposure: "250000" },
      { orgId: "org_helios", assetId: "USDC:LOCALSIM", maxExposure: "250000" },
      { orgId: "org_cobalt", assetId: "USDC:LOCALSIM", maxExposure: "250000" },
    ],
    audit: [],
    webhooks: [],
    idempotency: {},
    clockOffsetSeconds: 0,
    seededAt: Math.floor(Date.now() / 1000),
  };
}

export function loadState(): AppState {
  const scope = stateScope.getStore();
  if (scope) return scope.state;
  if (cache) return cache;
  try {
    if (fs.existsSync(STORE_FILE)) {
      cache = JSON.parse(fs.readFileSync(STORE_FILE, "utf8")) as AppState;
      return cache;
    }
  } catch {
    // fall through to reseed on corrupt file
  }
  cache = seed();
  saveState(cache);
  return cache;
}

/** Read the most recently persisted snapshot for server-rendered local demo pages.
 * Separate Next route bundles may have independent module caches. This is a
 * read-only snapshot; never use it for a mutation or as cross-instance storage.
 * Atomic rename in saveState ensures readers see the old or new complete file.
 * A malformed file fails closed here instead of reseeding demo state.
 */
export function loadViewState(): AppState {
  const scope = stateScope.getStore();
  if (scope) return scope.state;
  try {
    return JSON.parse(fs.readFileSync(STORE_FILE, "utf8")) as AppState;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    // Normal first visit: initialize the isolated local demo via existing seed.
    return loadState();
  }
}

export function saveState(state: AppState): void {
  const scope = stateScope.getStore();
  if (scope?.backend === "postgres") {
    // Written once, by the surrounding transaction, while the row lock is held.
    scope.state = state;
    scope.dirty = true;
    return;
  }
  cache = state;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${STORE_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), "utf8");
  fs.renameSync(tmp, STORE_FILE);
}

/** Test helper: reset the in-memory cache so a fresh file is read. */
export function resetCacheForTests(): void {
  cache = null;
}

export function addAudit(state: AppState, entry: Omit<AuditRecord, "id" | "timestamp">): void {
  state.audit.push({
    ...entry,
    id: `aud_${state.audit.length + 1}`,
    timestamp: ledgerNow(state),
  });
  if (state.audit.length > 500) state.audit.splice(0, state.audit.length - 500);
}
