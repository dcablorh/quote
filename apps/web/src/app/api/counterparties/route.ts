import { currentActor, fail, ok, readJson, withState } from "@/server/http";
import { addCounterparty, errorResponse, getCounterparties, requireActor } from "@/server/service";

export async function GET() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok({ counterparties: getCounterparties(state, actor) });
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export async function POST(req: Request) {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok(addCounterparty(state, actor, await readJson(req)), 201);
  } catch (err) {
    return fail(err, errorResponse);
  }
}
