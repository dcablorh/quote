import { routeState } from "@/server/request-state";
import { currentActor, fail, ok, withState } from "@/server/http";
import { errorResponse, requireActor, resetDemo } from "@/server/service";

async function handlePost() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    resetDemo(state, actor);
    return ok({ ok: true });
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export const POST = routeState(handlePost, true);
