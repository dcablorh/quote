import { routeState } from "@/server/request-state";
import { currentActor, fail, ok, withState } from "@/server/http";
import { errorResponse, getEvents, requireActor } from "@/server/service";

async function handleGet(req: Request) {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    const since = Number(new URL(req.url).searchParams.get("since") ?? 0) || 0;
    const events = getEvents(state, actor, since);
    return ok({ events, cursor: events.length ? events[events.length - 1].ledgerSequence : since });
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export const GET = routeState(handleGet, false);
