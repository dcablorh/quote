import { routeState } from "@/server/request-state";
import { currentActor, fail, ok, withState } from "@/server/http";
import { approveCounterparty, errorResponse, requireActor } from "@/server/service";

async function handlePost(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok(approveCounterparty(state, actor, id));
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export const POST = routeState(handlePost, true);
