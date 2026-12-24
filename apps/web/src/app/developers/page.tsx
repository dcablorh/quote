import { Badge, Card, Notice } from "@sealquote/ui";
import { WebhookForm } from "@/components/WebhookForm";
import { shortHash, utc } from "@/lib/format";
import { can } from "@sealquote/domain";
import { pageActor } from "@/server/http";
import { getEvents, getNetworkInfo, requireActor } from "@/server/service";
import { loadState } from "@/server/store";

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
  ["GET", "/api/risk", "Exposure, limits, exceptions and pause state"],
  ["GET", "/api/analytics", "Execution metrics and trade confirmations"],
];

const PROTOCOL = [
  {
    cap: "CAP-75 / BN254 Poseidon",
    status: "implemented (local-sim + domain)",
    detail: "Commitments use Poseidon10 over the BN254 scalar field with domain separation and canonical field encoding. Cross-language vector checked in docs/COMPATIBILITY.md.",
    tone: "positive" as const,
  },
  {
    cap: "CAP-82 checked arithmetic",
    status: "implemented (domain)",
    detail: "All settlement math uses integer i128-bounded checked arithmetic with explicit floor rounding and overflow tests.",
    tone: "positive" as const,
  },
  {
    cap: "Soroban contract",
    status: "written, not compiled in this environment",
    detail: "contracts/sealquote contains the Rust contract mirror of the state machine. No Rust toolchain was available locally, so contract build/tests are unverified.",
    tone: "warning" as const,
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

export default async function DevelopersPage() {
  const state = loadState();
  const actor = requireActor(await pageActor());
  const info = getNetworkInfo(state);
  const events = getEvents(state, actor, Math.max(0, state.ledger.ledgerSequence - 30)).slice(-30).reverse();
  const webhooks = state.webhooks.filter((w) => w.orgId === actor.orgId);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[32px] font-semibold leading-10 tracking-tight">Developers</h1>
        <p className="text-sm text-[var(--muted)]">API surface, ledger events and Stellar 2026 protocol feature status.</p>
      </div>

      <Card title="Environment">
        <div className="grid gap-2 text-sm sm:grid-cols-2">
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
              This build runs on the local-sim adapter. No Stellar testnet transactions have been submitted from this environment; testnet deployment is recorded as blocked in docs/BUILD_STATUS.md.
            </Notice>
          </div>
        ) : null}
      </Card>

      <Card title="HTTP API">
        <div className="overflow-x-auto">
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
