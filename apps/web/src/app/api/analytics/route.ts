import { currentActor, fail, ok, withState } from "@/server/http";
import { errorResponse, getAnalytics, requireActor } from "@/server/service";

export async function GET() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok(getAnalytics(state, actor));
  } catch (err) {
    return fail(err, errorResponse);
  }
}
