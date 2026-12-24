import { currentActor, fail, ok, readJson, withState } from "@/server/http";
import { addWebhook, errorResponse, requireActor } from "@/server/service";
import { webhookSchema } from "@sealquote/domain";

export async function GET() {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    return ok({ webhooks: state.webhooks.filter((w) => w.orgId === actor.orgId) });
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export async function POST(req: Request) {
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
