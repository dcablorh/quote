import { routeState } from "@/server/request-state";
import { currentActor, fail, ok, readJson, withState } from "@/server/http";
import { addWebhook, errorResponse, requireActor } from "@/server/service";
import { webhookSchema } from "@sealquote/domain";

async function handleGet() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok({ webhooks: state.webhooks.filter((w) => w.orgId === actor.orgId) });
  } catch (err) {
    return fail(err, errorResponse);
  }
}

async function handlePost(req: Request) {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    const parsed = webhookSchema.safeParse(await readJson(req));
    if (!parsed.success) return fail(parsed.error, () => ({ status: 422, body: { error: { code: "VALIDATION", message: "invalid webhook subscription" } } }));
    return ok(addWebhook(state, actor, parsed.data), 201);
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export const GET = routeState(handleGet, false);
export const POST = routeState(handlePost, true);
