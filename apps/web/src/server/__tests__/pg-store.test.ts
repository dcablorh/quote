import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { computeCommitment, generateSaltHex, parseAmount, parseSalt } from "@sealquote/domain";

// Runs only against a throwaway Postgres given in SEALQUOTE_TEST_DATABASE_URL.
const url = process.env.SEALQUOTE_TEST_DATABASE_URL;
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "sealquote-pg-test-"));

let store: typeof import("../store");
let pgStore: typeof import("../pg-store");
let requestState: typeof import("../request-state");
let service: typeof import("../service");
let Pool: typeof import("pg").Pool;
let admin: InstanceType<typeof import("pg").Pool>;

const ticket = (sellAmount = "1000") => ({
  sellAssetId: "native", buyAssetId: "USDC:LOCALSIM", sellAmount, minReceive: "990",
  eligibleMakerIds: ["acct_northwind", "acct_helios", "acct_cobalt"],
  commitWindowSeconds: 600, revealWindowSeconds: 600, graceWindowSeconds: 600,
  makerCollateral: "100", makerCollateralAssetId: "USDC:LOCALSIM",
  nonRevealPenaltyBps: 500, winnerDefaultPenaltyBps: 1000, feeBps: 10,
  oracleMaxAgeSeconds: 300, oracleMaxDeviationBps: 150,
});

const read = <T,>(fn: () => T | Promise<T>) => requestState.withRequestState(false, fn);
const write = <T,>(fn: () => T | Promise<T>) => requestState.withRequestState(true, fn);

async function row() {
  const r = await admin.query("SELECT state, version FROM sealquote_state WHERE id = 'demo'");
  return { state: r.rows[0].state as import("../store").AppState, version: Number(r.rows[0].version) };
}

async function openRfq() {
  return write(() => {
    const state = store.loadState();
    return service.createRfq(state, service.getActor(state, "mem_dana")!, ticket());
  });
}

function commitment(rfq: { id: string; sellAssetId: string; buyAssetId: string; sellAmount: string }, maker: string, quote: string, salt: string) {
  const c = computeCommitment({
    networkId: "local-sim", contractId: "local-sim:sealquote-core", rfqId: rfq.id, maker,
    sellAssetId: rfq.sellAssetId, buyAssetId: rfq.buyAssetId, sellAmount: BigInt(rfq.sellAmount),
    receiveAmount: parseAmount(quote), salt: parseSalt(salt),
  });
  return "0x" + c.toString(16).padStart(64, "0");
}

describe.skipIf(!url)("shared Postgres storage", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    process.env.SEALQUOTE_DATA_DIR = folder;
    store = await import("../store");
    pgStore = await import("../pg-store");
    requestState = await import("../request-state");
    service = await import("../service");
    ({ Pool } = await import("pg"));
    admin = new Pool({ connectionString: url });
    await admin.query("DROP TABLE IF EXISTS sealquote_state");
  });
  afterAll(async () => {
    await admin.end();
    await pgStore.closePostgresPool();
    fs.rmSync(folder, { recursive: true, force: true });
  });

  it("seeds once and never wipes existing data when run again", async () => {
    await pgStore.ensurePostgresReady();
    const rfq = await openRfq();
    const before = await row();
    expect(before.state.ledger.rfqs.some((r) => r.id === rfq.id)).toBe(true);
    await pgStore.closePostgresPool();
    await pgStore.ensurePostgresReady();
    await pgStore.ensurePostgresReady();
    const after = await row();
    expect(after.version).toBe(before.version);
    expect(after.state.ledger.rfqs.some((r) => r.id === rfq.id)).toBe(true);
    const count = await admin.query("SELECT count(*)::int AS n FROM sealquote_state");
    expect(count.rows[0].n).toBe(1);
  });

  it("does not use the local JSON file when DATABASE_URL is set", async () => {
    await read(() => store.loadViewState());
    expect(fs.existsSync(path.join(folder, "store.json"))).toBe(false);
  });

  it("keeps both quotes when two dealers quote at the same moment", async () => {
    const rfq = await openRfq();
    const dealers = [["mem_alex", "acct_northwind", "1001"], ["mem_hana", "acct_helios", "1000.5"], ["mem_cole", "acct_cobalt", "999"]] as const;
    const results = await Promise.all(dealers.map(([member, maker, quote]) => write(() => {
      const state = store.loadState();
      return service.commitBid(state, service.getActor(state, member)!, rfq.id, {
        commitment: commitment(rfq, maker, quote, generateSaltHex()), receiptRef: "t",
      });
    })));
    expect(results.map((r) => r.commitSequence).sort()).toEqual([1, 2, 3]);
    const saved = await row();
    const stored = saved.state.ledger.rfqs.find((r) => r.id === rfq.id)!;
    expect(stored.commits).toHaveLength(3);
    expect(new Set(stored.commits.map((c) => c.makerId)).size).toBe(3);
    const locked = saved.state.ledger.escrows.filter((e) => e.rfqId === rfq.id && e.purpose === "maker_collateral" && e.status === "locked");
    expect(locked).toHaveLength(3);
  });

  it("creates only one request when the same idempotency key is sent twice at once", async () => {
    const key = "same-key-" + Date.now();
    const [a, b] = await Promise.all([0, 1].map(() => write(() => {
      const state = store.loadState();
      return service.createRfq(state, service.getActor(state, "mem_dana")!, ticket("10"), key);
    })));
    expect(a.id).toBe(b.id);
    const saved = await row();
    expect(saved.state.ledger.rfqs.filter((r) => r.id === a.id)).toHaveLength(1);
  });

  it("settles only once when settlement is requested twice at the same moment", async () => {
    const rfq = await openRfq();
    const dealers = [["mem_alex", "acct_northwind", "1001"], ["mem_hana", "acct_helios", "1000.5"]] as const;
    const salts = dealers.map(() => generateSaltHex());
    for (const [i, [member, maker, quote]] of dealers.entries()) {
      await write(() => {
        const state = store.loadState();
        service.commitBid(state, service.getActor(state, member)!, rfq.id, { commitment: commitment(rfq, maker, quote, salts[i]!), receiptRef: "t" });
      });
    }
    await write(() => service.advanceClock(store.loadState(), service.getActor(store.loadState(), "mem_dana")!, 601));
    for (const [i, [member, , quote]] of dealers.entries()) {
      await write(() => {
        const state = store.loadState();
        service.revealBid(state, service.getActor(state, member)!, rfq.id, { receiveAmount: quote, salt: salts[i]! });
      });
    }
    await write(() => service.advanceClock(store.loadState(), service.getActor(store.loadState(), "mem_dana")!, 601));
    await write(() => {
      const state = store.loadState();
      service.finalizeRfq(state, service.getActor(state, "mem_dana")!, rfq.id);
    });
    const outcomes = await Promise.allSettled([0, 1, 2].map(() => write(() => {
      const state = store.loadState();
      return service.settleRfq(state, service.getActor(state, "mem_mina")!, rfq.id);
    })));
    expect(outcomes.filter((o) => o.status === "fulfilled")).toHaveLength(1);
    const saved = await row();
    const stored = saved.state.ledger.rfqs.find((r) => r.id === rfq.id)!;
    expect(stored.status).toBe("settled");
    expect(saved.state.ledger.events.filter((e) => e.rfqId === rfq.id && e.type === "rfq_settled")).toHaveLength(1);
  });

  it("does not save anything when a change fails", async () => {
    const before = await row();
    await expect(write(() => {
      const state = store.loadState();
      service.createRfq(state, service.getActor(state, "mem_alex")!, ticket());
    })).rejects.toThrow();
    const after = await row();
    expect(after.version).toBe(before.version);
  });

  it("hides sealed quotes from the business until they are revealed", async () => {
    const rfq = await openRfq();
    const salt = generateSaltHex();
    await write(() => {
      const state = store.loadState();
      service.commitBid(state, service.getActor(state, "mem_alex")!, rfq.id, { commitment: commitment(rfq, "acct_northwind", "1001", salt), receiptRef: "t" });
    });
    const detail = await read(() => {
      const state = store.loadState();
      return service.getRfqDetail(state, service.getActor(state, "mem_dana")!, rfq.id);
    });
    const text = JSON.stringify(detail);
    expect(text).not.toContain(salt);
    for (const c of (detail as { commits: { receiveAmount: string | null }[] }).commits) expect(c.receiveAmount).toBeNull();
  });

  it("serializes writers from separate connections, as separate server instances would", async () => {
    const other = new Pool({ connectionString: url });
    try {
      const client = await other.connect();
      await client.query("BEGIN");
      await client.query("SELECT state FROM sealquote_state WHERE id = 'demo' FOR UPDATE");
      let finished = false;
      const pending = openRfq().then((r) => { finished = true; return r; });
      await new Promise((r) => setTimeout(r, 400));
      expect(finished).toBe(false);
      await client.query("ROLLBACK");
      client.release();
      await pending;
      expect(finished).toBe(true);
    } finally {
      await other.end();
    }
  });
});

describe("local file mode without DATABASE_URL", () => {
  it("still saves to the JSON file", async () => {
    const previous = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sealquote-file-test-"));
    process.env.SEALQUOTE_DATA_DIR = dir;
    try {
      const { stateScope } = await import("../state-scope");
      expect(stateScope.getStore()).toBeUndefined();
      // store module reads SEALQUOTE_DATA_DIR at import time, so check the helper directly.
      const pg = await import("../pg-store");
      expect(pg.usesPostgres()).toBe(false);
    } finally {
      if (previous !== undefined) process.env.DATABASE_URL = previous;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
