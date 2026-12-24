import { currentActor, fail, ok, withState } from "@/server/http";
import { errorResponse, getAudit, requireActor } from "@/server/service";

export async function GET() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok({ audit: getAudit(state, actor) });
  } catch (err) {
    return fail(err, errorResponse);
  }
}
