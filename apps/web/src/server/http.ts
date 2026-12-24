import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getActor, type Actor } from "./service";
import { loadState, type AppState } from "./store";

export const SESSION_COOKIE = "sq_session";

export async function currentActor(): Promise<Actor | null> {
  const store = await cookies();
  const memberId = store.get(SESSION_COOKIE)?.value;
  return getActor(loadState(), memberId);
}

/** Page-only helper: falls back to the seeded treasury trader when no session cookie is set. */
export async function pageActor(): Promise<Actor | null> {
  const actor = await currentActor();
  if (actor) return actor;
  return getActor(loadState(), "mem_dana");
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function ok(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function fail(err: unknown, mapper: (e: unknown) => { status: number; body: { error: { code: string; message: string } } }): NextResponse {
  const mapped = mapper(err);
  return NextResponse.json(mapped.body, { status: mapped.status });
}

export function withState(): AppState {
  return loadState();
}
