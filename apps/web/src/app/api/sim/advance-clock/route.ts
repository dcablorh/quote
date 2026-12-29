import { routeState } from "@/server/request-state";
import { currentActor, fail, ok, readJson, withState } from "@/server/http";
import { advanceClock, errorResponse, requireActor } from "@/server/service";

async function handlePost(req: Request) {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    const body = await readJson(req);
    return ok(advanceClock(state, actor, Number(body.seconds ?? 0)));
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export const POST = routeState(handlePost, true);
