import { currentActor, fail, ok, withState } from "@/server/http";
import { errorResponse, getOracle, requireActor } from "@/server/service";

export async function GET() {
  try {
    const state = withState();
    requireActor(await currentActor());
    return ok(getOracle(state));
  } catch (err) {
    return fail(err, errorResponse);
  }
}
