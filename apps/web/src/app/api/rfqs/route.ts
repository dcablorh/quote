import { currentActor, fail, ok, readJson, withState } from "@/server/http";
import { createRfq, errorResponse, listRfqSummaries, requireActor } from "@/server/service";

export async function GET() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok({ rfqs: listRfqSummaries(state, actor) });
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export async function POST(req: Request) {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    const body = await readJson(req);
    const key = req.headers.get("idempotency-key") ?? undefined;
    const result = createRfq(state, actor, body, key);
    return ok(result, 201);
  } catch (err) {
    return fail(err, errorResponse);
  }
}
