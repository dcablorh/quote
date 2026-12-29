import { routeState } from "@/server/request-state";
import { ok, withState } from "@/server/http";
import { getNetworkInfo } from "@/server/service";

async function handleGet() {
  return ok(getNetworkInfo(withState()));
}

export const GET = routeState(handleGet, false);
