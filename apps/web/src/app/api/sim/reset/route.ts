import { currentActor, fail, ok, withState } from "@/server/http";
import { errorResponse, requireActor, resetDemo } from "@/server/service";

export async function POST() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    resetDemo(state, actor);
    return ok({ ok: true });
  } catch (err) {
    return fail(err, errorResponse);
  }
}
