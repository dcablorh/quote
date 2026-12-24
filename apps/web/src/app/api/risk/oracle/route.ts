import { currentActor, fail, ok, readJson, withState } from "@/server/http";
import { errorResponse, requireActor, setOracleFixture } from "@/server/service";

export async function POST(req: Request) {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    const body = await readJson(req);
    return ok(setOracleFixture(state, actor, String(body.price ?? "")));
  } catch (err) {
    return fail(err, errorResponse);
  }
}
