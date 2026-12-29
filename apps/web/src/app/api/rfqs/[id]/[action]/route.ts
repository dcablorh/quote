import { routeState } from "@/server/request-state";
import { DomainError } from "@sealquote/domain";
import { currentActor, fail, ok, readJson, withState } from "@/server/http";
import {
  cancelRfq,
  commitBid,
  defaultRfq,
  errorResponse,
  expireRfq,
  finalizeRfq,
  refundRfq,
  requireActor,
  revealBid,
  settleRfq,
} from "@/server/service";

async function handlePost(req: Request, ctx: { params: Promise<{ id: string; action: string }> }) {
  try {
    const { id, action } = await ctx.params;
    const state = withState();
    const actor = requireActor(await currentActor());
    const expectedAccount = req.headers.get("x-sealquote-account");
    if ((action === "commit" || action === "reveal") && expectedAccount !== null && expectedAccount !== actor.accountId) {
      throw new DomainError("FORBIDDEN", "The active maker changed. Reopen this request as the intended maker; no quote was sent.", 403);
    }
    const body = await readJson(req);
    switch (action) {
      case "commit":
        return ok(commitBid(state, actor, id, { commitment: String(body.commitment ?? ""), receiptRef: String(body.receiptRef ?? "") }));
      case "reveal":
        return ok(revealBid(state, actor, id, { receiveAmount: String(body.receiveAmount ?? ""), salt: String(body.salt ?? "") }));
      case "finalize":
        return ok(finalizeRfq(state, actor, id));
      case "settle":
        return ok(settleRfq(state, actor, id));
      case "expire":
        return ok(expireRfq(state, actor, id));
      case "default":
        return ok(defaultRfq(state, actor, id));
      case "refund":
        return ok(refundRfq(state, actor, id));
      case "cancel":
        return ok(cancelRfq(state, actor, id, String(body.reason ?? "")));
      default:
        return fail(new Error("unknown action"), () => ({ status: 404, body: { error: { code: "NOT_FOUND", message: `unknown action ${action}` } } }));
    }
  } catch (err) {
    return fail(err, errorResponse);
  }
}

export const POST = routeState(handlePost, true);
