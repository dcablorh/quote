import { routeState } from "@/server/request-state";
import { currentActor, fail, ok, withState } from "@/server/http";
import { errorResponse, getAudit, requireActor } from "@/server/service";

async function handleGet() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok({ audit: getAudit(state, actor) });
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export const GET = routeState(handleGet, false);
