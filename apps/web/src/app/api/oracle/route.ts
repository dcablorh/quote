import { routeState } from "@/server/request-state";
import { currentActor, fail, ok, withState } from "@/server/http";
import { errorResponse, getOracle, requireActor } from "@/server/service";

async function handleGet() {
  try {
    const state = withState();
    requireActor(await currentActor());
    return ok(getOracle(state));
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export const GET = routeState(handleGet, false);
