import { ok, withState } from "@/server/http";
import { getNetworkInfo } from "@/server/service";

export async function GET() {
  return ok(getNetworkInfo(withState()));
}
