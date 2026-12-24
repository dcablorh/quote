import { currentActor, fail, ok, withState } from "@/server/http";
import { errorResponse, getBalances, requireActor } from "@/server/service";

export async function GET() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok(getBalances(state, actor));
  } catch (err) {
    return fail(err, errorResponse);
  }
}
