import { Pool, types, type PoolClient } from "pg";
import { seed, type AppState } from "./store";
import { stateScope, type StateScope } from "./state-scope";

export { stateScope, type StateScope };

/**
 * Shared Postgres storage for the hosted demo.
 *
 * Used only when DATABASE_URL is set. The whole demo state is kept as one JSON
 * document in a single row. Every change runs inside a transaction that first
 * locks that row (SELECT ... FOR UPDATE), so two server instances changing the
 * demo at the same time take turns instead of overwriting each other.
 */

export const STATE_ROW_ID = "demo";

export function usesPostgres(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

const poolKey = Symbol.for("sealquote.pgPool");
type GlobalWithPool = typeof globalThis & { [poolKey]?: Pool };

function pool(): Pool {
  const gg = globalThis as GlobalWithPool;
  if (!gg[poolKey]) {
    // Keep BIGINT (int8) as text; we only use it for the version counter.
    types.setTypeParser(20, (v) => v);
    const url = process.env.DATABASE_URL!.trim();
    const needsSsl = /sslmode=(require|verify-ca|verify-full)/.test(url) || /\.rlwy\.net|\.railway\.app/.test(url);
    gg[poolKey] = new Pool({
      connectionString: url.replace(/[?&]sslmode=[^&]*/g, (m) => (m.startsWith("?") ? "?" : "")).replace(/\?$/, ""),
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 15_000,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
    gg[poolKey]!.on("error", () => undefined);
  }
  return gg[poolKey]!;
}

let ready: Promise<void> | null = null;

/** Create the table if needed and insert the demo seed only when no row exists. Never overwrites. */
export function ensurePostgresReady(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const p = pool();
      await p.query(
        "CREATE TABLE IF NOT EXISTS sealquote_state (id text PRIMARY KEY, state jsonb NOT NULL, version bigint NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now())",
      );
      await p.query(
        "INSERT INTO sealquote_state (id, state) VALUES ($1, $2::jsonb) ON CONFLICT (id) DO NOTHING",
        [STATE_ROW_ID, JSON.stringify(seed())],
      );
    })().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

async function readSnapshot(): Promise<AppState> {
  await ensurePostgresReady();
  const r = await pool().query<{ state: AppState }>("SELECT state FROM sealquote_state WHERE id = $1", [STATE_ROW_ID]);
  if (!r.rows[0]) throw new Error("shared demo state is missing");
  return r.rows[0].state;
}

/** Run a read-only request against one shared snapshot. */
export async function withPostgresRead<T>(fn: () => Promise<T> | T): Promise<T> {
  const existing = stateScope.getStore();
  if (existing) return fn();
  const state = await readSnapshot();
  return stateScope.run({ state, write: false, dirty: false, backend: "postgres" }, async () => fn());
}

/** Run a change inside a transaction holding a row lock on the shared state. */
export async function withPostgresWrite<T>(fn: () => Promise<T> | T): Promise<T> {
  const existing = stateScope.getStore();
  if (existing) return fn();
  await ensurePostgresReady();
  const client: PoolClient = await pool().connect();
  try {
    await client.query("BEGIN");
    const r = await client.query<{ state: AppState }>(
      "SELECT state FROM sealquote_state WHERE id = $1 FOR UPDATE",
      [STATE_ROW_ID],
    );
    if (!r.rows[0]) throw new Error("shared demo state is missing");
    const scope: StateScope = { state: r.rows[0].state, write: true, dirty: false, backend: "postgres" };
    const result = await stateScope.run(scope, async () => fn());
    if (scope.dirty) {
      await client.query(
        "UPDATE sealquote_state SET state = $2::jsonb, version = version + 1, updated_at = now() WHERE id = $1",
        [STATE_ROW_ID, JSON.stringify(scope.state)],
      );
    }
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

/** Test helper: close the pool. */
export async function closePostgresPool(): Promise<void> {
  const gg = globalThis as GlobalWithPool;
  if (gg[poolKey]) {
    await gg[poolKey]!.end();
    gg[poolKey] = undefined;
  }
  ready = null;
}
