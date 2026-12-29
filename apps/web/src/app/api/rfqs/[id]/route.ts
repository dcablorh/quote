import { routeState } from "@/server/request-state";
import { currentActor, fail, ok, withState } from "@/server/http";
import { errorResponse, getRfqDetail, requireActor } from "@/server/service";

async function handleGet(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok(getRfqDetail(state, actor, id));
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export const GET = routeState(handleGet, false);
