import { routeState } from "@/server/request-state";
import { currentActor, fail, ok, readJson, withState } from "@/server/http";
import { addCounterparty, errorResponse, getCounterparties, requireActor } from "@/server/service";

async function handleGet() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok({ counterparties: getCounterparties(state, actor) });
  } catch (err) {
    return fail(err, errorResponse);
  }
}

async function handlePost(req: Request) {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok(addCounterparty(state, actor, await readJson(req)), 201);
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export const GET = routeState(handleGet, false);
export const POST = routeState(handlePost, true);
