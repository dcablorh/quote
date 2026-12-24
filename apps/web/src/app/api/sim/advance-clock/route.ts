import { currentActor, fail, ok, readJson, withState } from "@/server/http";
import { advanceClock, errorResponse, requireActor } from "@/server/service";

export async function POST(req: Request) {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    const body = await readJson(req);
    return ok(advanceClock(state, actor, Number(body.seconds ?? 0)));
  } catch (err) {
    return fail(err, errorResponse);
  }
}
