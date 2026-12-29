import { routeState } from "@/server/request-state";
import { currentActor, fail, ok, readJson, withState } from "@/server/http";
import { errorResponse, requireActor, setOracleFixture } from "@/server/service";

async function handlePost(req: Request) {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    const body = await readJson(req);
    return ok(setOracleFixture(state, actor, String(body.price ?? "")));
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export const POST = routeState(handlePost, true);
