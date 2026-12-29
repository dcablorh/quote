import { stateScope } from "./state-scope";
import { usesPostgres, withPostgresRead, withPostgresWrite } from "./pg-store";

/**
 * Wrap a route handler or page so all state reads and writes during that
 * request use one consistent snapshot.
 *
 * - Without DATABASE_URL: local JSON file mode, unchanged.
 * - With DATABASE_URL: reads load the shared row; writes lock the shared row
 *   inside a transaction and save once at the end.
 */
export async function withRequestState<T>(write: boolean, fn: () => Promise<T> | T): Promise<T> {
  if (stateScope.getStore()) return fn();
  if (!usesPostgres()) {
    // File mode keeps its existing behaviour; no scope is needed.
    return fn();
  }
  return write ? withPostgresWrite(fn) : withPostgresRead(fn);
}

type AnyHandler<A extends unknown[], R> = (...args: A) => Promise<R> | R;

/** Route handler wrapper: GET is read-only, other methods take the write lock. */
export function routeState<A extends unknown[], R>(handler: AnyHandler<A, R>, write: boolean): (...args: A) => Promise<R> {
  return (...args: A) => withRequestState(write, () => handler(...args));
}
