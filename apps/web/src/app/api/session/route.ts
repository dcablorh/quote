import { routeState } from "@/server/request-state";
import { NextResponse } from "next/server";
import { loadState } from "@/server/store";
import { getActor } from "@/server/service";
import { SESSION_COOKIE, readJson } from "@/server/http";
import { cookies } from "next/headers";

async function handleGet() {
  const state = loadState();
  const store = await cookies();
  const actor = getActor(state, store.get(SESSION_COOKIE)?.value);
  return NextResponse.json({
    actor: actor ? { memberId: actor.member.id, name: actor.member.name, role: actor.role, orgId: actor.orgId, accountId: actor.accountId, title: actor.member.title } : null,
    members: state.members.map((m) => ({
      id: m.id,
      name: m.name,
      role: m.role,
      title: m.title,
      orgId: m.orgId,
      orgName: state.orgs.find((o) => o.id === m.orgId)?.name ?? m.orgId,
    })),
    orgs: state.orgs,
  });
}

async function handlePost(req: Request) {
  const state = loadState();
  const body = await readJson(req);
  const memberId = typeof body.memberId === "string" ? body.memberId : "";
  const actor = getActor(state, memberId);
  if (!actor) return NextResponse.json({ error: { code: "NOT_FOUND", message: "unknown member" } }, { status: 404 });
  const res = NextResponse.json({
    actor: { memberId: actor.member.id, name: actor.member.name, role: actor.role, orgId: actor.orgId, accountId: actor.accountId, title: actor.member.title },
  });
  res.cookies.set(SESSION_COOKIE, actor.member.id, {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}

async function handleDelete() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}

export const GET = routeState(handleGet, false);
export const POST = routeState(handlePost, true);
export const DELETE = routeState(handleDelete, true);
