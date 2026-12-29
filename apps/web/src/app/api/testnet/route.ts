import { routeState } from "@/server/request-state";
import { ok } from "@/server/http";
import { SorobanTestnetClient, TESTNET_DEPLOYMENT } from "@sealquote/stellar";

export const dynamic = "force-dynamic";

async function handleGet() {
  const client = new SorobanTestnetClient();
  let rpcHealth: { status: string; latestLedger: number; oldestLedger: number } | { status: "unreachable"; error: string };
  try {
    rpcHealth = await client.getHealth();
  } catch (err) {
    rpcHealth = {
      status: "unreachable",
      error: err instanceof Error ? err.message : "RPC request failed",
    };
  }
  return ok({
    deployment: TESTNET_DEPLOYMENT,
    rpcHealth,
  });
}

export const GET = routeState(handleGet, false);
