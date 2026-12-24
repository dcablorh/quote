#!/usr/bin/env node
// Smoke test against a running server (default http://localhost:3100).
// Verifies sessions, network metadata and RFQ listing endpoints respond.
const BASE = process.env.SEALQUOTE_BASE_URL || "http://localhost:3100";

async function main() {
  const net = await fetch(`${BASE}/api/network`);
  if (!net.ok) throw new Error(`/api/network ${net.status}`);
  const info = await net.json();
  console.log(`network=${info.network} contract=${info.contractId} oracle=${info.oracleSource} live=${info.oracleLive}`);

  const login = await fetch(`${BASE}/api/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ memberId: "mem_dana" }),
  });
  if (!login.ok) throw new Error(`/api/session ${login.status}`);
  const cookie = (login.headers.get("set-cookie") || "").split(";")[0];
  if (!cookie) throw new Error("no session cookie returned");

  const rfqs = await fetch(`${BASE}/api/rfqs`, { headers: { cookie } });
  if (!rfqs.ok) throw new Error(`/api/rfqs ${rfqs.status}`);
  const list = await rfqs.json();
  console.log(`authenticated as mem_dana; visible rfqs=${list.rfqs.length}`);

  const unauth = await fetch(`${BASE}/api/rfqs`);
  if (unauth.status !== 401) throw new Error(`unauthenticated access should be 401, got ${unauth.status}`);
  console.log("smoke: ok");
}

main().catch((err) => {
  console.error(`smoke failed: ${err.message}`);
  process.exit(1);
});
