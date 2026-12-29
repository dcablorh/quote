import { AsyncLocalStorage } from "node:async_hooks";
import type { AppState } from "./store";

export interface StateScope {
  state: AppState;
  write: boolean;
  dirty: boolean;
  backend: "file" | "postgres";
}

const scopeKey = Symbol.for("sealquote.stateScope");
type GlobalWithScope = typeof globalThis & { [scopeKey]?: AsyncLocalStorage<StateScope> };
const g = globalThis as GlobalWithScope;
// Stored on globalThis so every server bundle shares the same request storage.
export const stateScope: AsyncLocalStorage<StateScope> = (g[scopeKey] ??= new AsyncLocalStorage<StateScope>());
