import { currentActor, fail, ok, readJson, withState } from "@/server/http";
import { errorResponse, requireActor, setRiskLimit } from "@/server/service";

export async function POST(req: Request) {
  try {
    const state = withState();
    const actor = requireActor(await currentActor());
    const body = await readJson(req);
    return ok(setRiskLimit(state, actor, { assetId: String(body.assetId ?? ""), maxExposure: String(body.maxExposure ?? ""), orgId: body.orgId ? String(body.orgId) : undefined }));
  } catch (err) {
    return fail(err, errorResponse);
  }
}
