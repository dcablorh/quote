import { withRequestState } from "@/server/request-state";
import { WorkspaceHeading, MetricStrip, SectionLabel, WorkspaceLink } from "@/components/WorkspaceKit";
import { Badge, Card, Notice } from "@sealquote/ui";
import { WebhookForm } from "@/components/WebhookForm";
import { shortHash, utc } from "@/lib/format";
import { can } from "@sealquote/domain";
import { CIRCLE_STELLAR_TESTNET_USDC, CIRCLE_STELLAR_TESTNET_USDC_ISSUER, TESTNET_DEPLOYMENT } from "@sealquote/stellar";
import { pageActor } from "@/server/http";
import { getEvents, getNetworkInfo, requireActor } from "@/server/service";
import { loadViewState } from "@/server/store";

export const dynamic = "force-dynamic";

const ENDPOINTS = [
  ["GET", "/api/rfqs", "List RFQs visible to the active member"],
  ["POST", "/api/rfqs", "Create an RFQ (supports Idempotency-Key header)"],
  ["GET", "/api/rfqs/:id", "RFQ detail with sealed commitments and ledger events"],
  ["POST", "/api/rfqs/:id/commit", "Maker submits a Poseidon commitment"],
  ["POST", "/api/rfqs/:id/reveal", "Maker reveals quote and salt inside the reveal window"],
  ["POST", "/api/rfqs/:id/finalize", "Select winner after reveal close"],
  ["POST", "/api/rfqs/:id/settle", "Atomic two-leg settlement with oracle guard"],
  ["POST", "/api/rfqs/:id/expire", "Expire an open RFQ and return escrow"],
  ["POST", "/api/rfqs/:id/default", "Slash defaulting winner after grace"],
  ["POST", "/api/rfqs/:id/refund", "Release escrow and close a refundable RFQ"],
  ["GET", "/api/balances", "Available and reserved balances"],
  ["GET", "/api/events?since=N", "Cursor-based ledger events"],
  ["GET", "/api/oracle", "Reference feed snapshot and guard limits"],
  ["GET", "/api/risk", "Exposure, limits, remaining amounts, exceptions and pause state"],
  ["GET", "/api/analytics", "Execution metrics and trade confirmations"],
  ["GET", "/api/testnet", "Live Stellar Testnet RPC health, contract ID, and verified tx hashes"],
];

const PROTOCOL = [
  {
    cap: "CAP-75 / BN254 Poseidon",
    status: "verified (TS + Soroban Testnet)",
    detail: "Two-level circomlib BN254 Poseidon (poseidon5 + poseidon5 -> poseidon2) matching soroban-poseidon v30 bit-for-bit. Cross-language vector verified in Rust, TypeScript, and on-chain compute_commitment.",
    tone: "positive" as const,
  },
  {
    cap: "CAP-82 checked arithmetic",
    status: "verified (TS + Soroban)",
    detail: "All settlement, fee, and slashing math uses checked i128 integer floor division with exact conservation verified in unit tests and Testnet settlement.",
    tone: "positive" as const,
  },
  {
    cap: "Soroban contract",
    status: "deployed & verified on Testnet",
    detail: `Latest program: ${TESTNET_DEPLOYMENT.wasmSizeBytes.toLocaleString("en-US")} bytes WASM; ${TESTNET_DEPLOYMENT.verifiedTransactions.length} recorded Testnet transactions covering deployment, commitments, reveals, finalization, atomic settlement and refunds. See the evidence table below.`,
    tone: "positive" as const,
  },
  {
    cap: "CAP-88 millisecond timestamps",
    status: "blocked",
    detail: "Ledger timestamps are whole seconds. Millisecond indexing is not implemented and the UI labels second precision.",
    tone: "neutral" as const,
  },
  {
    cap: "CAP-71 delegated authorization",
    status: "blocked (P1)",
    detail: "Not implemented. Makers authorize with their own account key in the future testnet adapter.",
    tone: "neutral" as const,
  },
  {
    cap: "CAP-87 ML-DSA approval",
    status: "blocked (P1)",
    detail: "Not implemented; no institutional mandate signing exists in this build.",
    tone: "neutral" as const,
  },
];

async function DevelopersPage() {
  const state = loadViewState();
  const actor = requireActor(await pageActor());
  const info = getNetworkInfo(state);
  const events = getEvents(state, actor, Math.max(0, state.ledger.ledgerSequence - 30)).slice(-30).reverse();
  const webhooks = state.webhooks.filter((w) => w.orgId === actor.orgId);

  return (
    <div className="sq-developer-page min-w-0 space-y-4">
      <WorkspaceHeading index="08" section="Protocol / Evidence" title="Developers" description="Read the API, inspect recorded ledger evidence and distinguish verified protocol capabilities from blocked work." action={<WorkspaceLink href="/testnet" primary>Open Testnet console</WorkspaceLink>}/><MetricStrip items={[{label:"Recorded Testnet transactions",value:TESTNET_DEPLOYMENT.verifiedTransactions.length,note:"Documented deployment evidence"},{label:"WASM size",value:TESTNET_DEPLOYMENT.wasmSizeBytes.toLocaleString("en-US"),note:"Bytes, pinned program"},{label:"HTTP endpoints",value:ENDPOINTS.length,note:"Documented API surface"}]}/>

      <Card title="Environment">
        <div className="grid min-w-0 gap-2 text-sm sm:grid-cols-2">
          <p>
            <span className="text-[var(--muted)]">Network:</span> <span className="mono">{info.network}</span>{" "}
            {info.isLocalSim ? <Badge tone="warning">simulated ledger</Badge> : <Badge tone="accent">testnet</Badge>}
          </p>
          <p>
            <span className="text-[var(--muted)]">Contract:</span> <span className="mono">{info.contractId}</span>
          </p>
          <p>
            <span className="text-[var(--muted)]">Reference feed:</span> <span className="mono">{info.oracleSource}</span>{" "}
            {info.oracleLive ? <Badge tone="positive">live</Badge> : <Badge tone="warning">fixture — not live</Badge>}
          </p>
          <p>
            <span className="text-[var(--muted)]">Ledger time:</span> <span className="mono">{utc(info.now)}</span> (second precision)
          </p>
        </div>
        {info.isLocalSim ? (
          <div className="mt-3">
            <Notice tone="warning">
              The interactive desk runs on the local-sim adapter with a fixture reference price for instant multi-role demos. The latest program on the Stellar test network is listed below. The wallet console uses that same program and a reference price signed by the chosen signer.
            </Notice>
          </div>
        ) : null}
      </Card>

      <SectionLabel number="01" title="Recorded deployment" description="Follow the specific transaction evidence without confusing it with local simulation."/><Card title="Latest Stellar Testnet Program">
        <div className="grid min-w-0 gap-2 text-sm sm:grid-cols-2">
          <p>
            <span className="text-[var(--muted)]">Contract ID:</span>{" "}
            <a
              href={TESTNET_DEPLOYMENT.contractExplorerUrl}
              target="_blank"
              rel="noreferrer"
              className="mono underline"
            >
              {TESTNET_DEPLOYMENT.contractId}
            </a>
          </p>
          <p>
            <span className="text-[var(--muted)]">WASM SHA-256:</span>{" "}
            <span className="mono">{shortHash(TESTNET_DEPLOYMENT.wasmSha256, 12, 8)}</span> ({TESTNET_DEPLOYMENT.wasmSizeBytes} B)
          </p>
          <p>
            <span className="text-[var(--muted)]">Testnet RPC:</span>{" "}
            <span className="mono">{TESTNET_DEPLOYMENT.rpcUrl}</span>
          </p>
          <p>
            <span className="text-[var(--muted)]">SAC Tokens:</span>{" "}
            <span className="mono">XLM {TESTNET_DEPLOYMENT.tokens.sellXlm}</span><br /><span className="mono">Circle Testnet USDC (new auctions): {CIRCLE_STELLAR_TESTNET_USDC}</span><br /><span className="mono">Circle issuer: {CIRCLE_STELLAR_TESTNET_USDC_ISSUER}</span><br /><span className="mono">Historical SQDEMO (not USDC): {TESTNET_DEPLOYMENT.tokens.buySqdemo}</span>
          </p>
        </div>
        <div className="mt-3 max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="Recorded transactions, horizontally scrollable">
          <table className="w-full min-w-[680px] border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-[var(--muted)]">
                <th className="py-1.5 pr-3">RFQ</th>
                <th className="py-1.5 pr-3">Step</th>
                <th className="py-1.5 pr-3">Transaction</th>
                <th className="py-1.5">Verified Result</th>
              </tr>
            </thead>
            <tbody>
              {TESTNET_DEPLOYMENT.verifiedTransactions.map((tx) => (
                <tr key={tx.txHash} className="border-b border-[var(--border)] last:border-0">
                  <td className="mono py-1.5 pr-3">{tx.rfqId === 0 ? "setup" : `#${tx.rfqId}`}</td>
                  <td className="mono py-1.5 pr-3">{tx.step}</td>
                  <td className="mono py-1.5 pr-3">
                    <a href={tx.explorerUrl} target="_blank" rel="noreferrer" className="underline">
                      {shortHash(tx.txHash, 10, 8)}
                    </a>
                  </td>
                  <td className="py-1.5 text-[var(--muted)]">{tx.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">
          {TESTNET_DEPLOYMENT.runOutcome} The earlier two-dealer run is kept in <span className="mono">docs/STELLAR_PREVIOUS_DEPLOYMENT.md</span>.
        </p>
      </Card>

      <SectionLabel number="02" title="Integration reference" description="Review endpoints, events and the current protocol feature record."/><Card title="HTTP API">
        <div className="max-w-full overflow-x-auto" tabIndex={0} role="region" aria-label="API endpoint table, horizontally scrollable">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <caption className="sr-only">API endpoints</caption>
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-[13px] text-[var(--muted)]">
                <th scope="col" className="py-2 pr-3">Method</th>
                <th scope="col" className="py-2 pr-3">Path</th>
                <th scope="col" className="py-2">Purpose</th>
              </tr>
            </thead>
            <tbody>
              {ENDPOINTS.map(([method, path, purpose]) => (
                <tr key={`${method} ${path}`} className="border-b border-[var(--border)] last:border-0">
                  <td className="mono py-2 pr-3">{method}</td>
                  <td className="mono py-2 pr-3">{path}</td>
                  <td className="py-2">{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[13px] leading-[18px] text-[var(--muted)]">
          In /api/risk, each exposure row's locked, makerCollateralLocked, limitBaseUnits and remainingUnits values are whole numbers in the smallest units of the asset (10,000,000 = 1 token). The limit value on that row, and maxExposure in the limits list, are the same saved limit written as a normal token amount. A null limit or remaining amount means no limit is set.
        </p>
        <p className="mt-3 text-[13px] leading-[18px] text-[var(--muted)]">
          All mutations require an authenticated member session, tenant membership and a role permission. Errors return {"{ error: { code, message } }"} with typed codes. Writes accept an Idempotency-Key header to prevent duplicate RFQ creation.
        </p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Protocol feature panel">
          <ul className="space-y-3">
            {PROTOCOL.map((p) => (
              <li key={p.cap} className="rounded-lg border border-[var(--border)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{p.cap}</span>
                  <Badge tone={p.tone}>{p.status}</Badge>
                </div>
                <p className="mt-1 text-[13px] leading-[18px] text-[var(--muted)]">{p.detail}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-[var(--muted)]">
            Full evidence table: <span className="mono">docs/STELLAR_2026.md</span> and <span className="mono">docs/COMPATIBILITY.md</span>.
          </p>
        </Card>

        <div className="space-y-4">
          <Card title="Webhook subscriptions">
            <WebhookForm canManage={can(actor.role, "api:manage")} />
            {webhooks.length > 0 ? (
              <ul className="mt-3 space-y-2">
                {webhooks.map((w) => (
                  <li key={w.id} className="rounded-lg border border-[var(--border)] p-3 text-[13px]">
                    <p className="mono break-all">{w.url}</p>
                    <p className="text-[var(--muted)]">
                      events: {w.events.join(", ")} · secret {w.secretMasked}
                    </p>
                  </li>
                ))}
              </ul>
            ) : null}
            <p className="mt-3 text-[13px] leading-[18px] text-[var(--muted)]">
              Webhook signing keys are not stored in this build and outbound delivery with HMAC verification is a P1 item.
            </p>
          </Card>

          <Card title="Recent ledger events">
            {events.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No ledger events yet.</p>
            ) : (
              <ul className="max-h-[260px] space-y-1 overflow-y-auto pr-1">
                {events.map((e) => (
                  <li key={e.id} className="mono flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] py-1 text-[13px] last:border-0">
                    <span>
                      #{e.ledgerSequence} {e.type}
                    </span>
                    <span className="text-[var(--muted)]" title={e.txHash}>
                      {shortHash(e.txHash, 8, 6)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function DevelopersPageWithState(...args: Parameters<typeof DevelopersPage>) {
  return withRequestState(false, () => DevelopersPage(...args));
}
