import { currentActor, fail, ok, withState } from "@/server/http";
import { errorResponse, getRisk, requireActor } from "@/server/service";

export async function GET() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok(getRisk(state, actor));
  } catch (err) {
    return fail(err, errorResponse);
  }
}
