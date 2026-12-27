import { RfqBlotter } from "@/components/RfqBlotter";
import { WorkspaceHeading, MetricStrip, DecisionPanel, WorkspaceLink, SectionLabel } from "@/components/WorkspaceKit";
import Link from "next/link";
import { Badge, Card, EmptyState, Notice, StatusBadge } from "@sealquote/ui";
import { can } from "@sealquote/domain";
import { AutoRefresh } from "@/components/AutoRefresh";
import { RfqDetailPanel } from "@/components/RfqDetailPanel";
import { SimControls } from "@/components/SimControls";
import { assetLabel, countdown, formatUnits, utc } from "@/lib/format";
import { pageActor } from "@/server/http";
import { getOracle, getRfqDetail, listRfqSummaries, requireActor } from "@/server/service";
import { ledgerNow, loadViewState } from "@/server/store";

export const dynamic = "force-dynamic";

export default async function TerminalPage({ searchParams }: { searchParams: Promise<{ rfq?: string }> }) {
  const state = loadViewState();
  const actor = requireActor(await pageActor());
  const rfqs = listRfqSummaries(state, actor);
  const sp = await searchParams;
  const selectedId = sp.rfq && rfqs.some((r) => r.id === sp.rfq) ? sp.rfq : rfqs[0]?.id;
  let detail = null;
  let detailError: string | null = null;
  if (selectedId) {
    try {
      detail = getRfqDetail(state, actor, selectedId);
    } catch (e) {
      detailError = e instanceof Error ? e.message : "Failed to load RFQ";
    }
  }
  const oracle = getOracle(state);
  const now = ledgerNow(state);
  const canCreate = can(actor.role, "rfq:create");
  const canSim = state.ledger.network === "local-sim" && ["admin", "trader", "maker", "risk"].includes(actor.role);

  return (
    <div className="space-y-6">
      <AutoRefresh />
      <WorkspaceHeading index="01" section="Trading / Requests" title="Trading terminal" description={`${actor.member.name} · ${actor.member.title}. Compare sealed requests, review ledger-confirmed phases and act when the window opens.`} action={canCreate?<WorkspaceLink href="/rfqs/new" primary>New RFQ</WorkspaceLink>:actor.role==="maker"?<WorkspaceLink href="/maker" primary>Open maker desk</WorkspaceLink>:undefined} aside={<p className="sq-terminal-note"><strong>REQUEST FOR QUOTE</strong><span>Private until reveal.<br/>Deterministic by design.</span></p>}/>

      <MetricStrip label="Visible request summary" items={[{label:"Visible requests",value:rfqs.length,note:"For your active role"},{label:"Open auctions",value:rfqs.filter(r=>r.status==="open").length,note:"Commit or reveal"},{label:"Finalized",value:rfqs.filter(r=>r.status==="finalized").length,note:"Awaiting ledger settlement"},{label:"Settled",value:rfqs.filter(r=>r.status==="settled").length,note:"Recorded outcomes"}]}/>
      <SectionLabel number="01" title="Request book" description="Select a request to inspect the terms, bid record and permitted actions."/><div className="grid items-start gap-5 md:grid-cols-[minmax(200px,0.75fr)_minmax(0,1.8fr)] min-[86.25rem]:grid-cols-[270px_minmax(0,1fr)_250px]">
        <div className="space-y-4">
          <RfqBlotter rfqs={rfqs} selectedId={selectedId} canCreate={canCreate} now={now}/>
        </div>

        <div id="selected-rfq" className="min-w-0 scroll-mt-24">
          {detailError ? (
            <Notice tone="negative">{detailError}</Notice>
          ) : detail ? (
            <RfqDetailPanel rfq={detail} />
          ) : (
            <Card title="Selected RFQ">
              {canCreate ? <div className="sq-terminal-welcome">
                <p className="sq-welcome-kicker">GET STARTED</p>
                <h3>Make your first sealed request.</h3>
                <p>Set the amount and eligible makers. Compare verified reveals, then review settlement conditions.</p>
                <ol><li><span>01</span> Set the terms</li><li><span>02</span> Collect sealed quotes</li><li><span>03</span> Reveal and settle</li></ol>
                <Link href="/rfqs/new" className="tap-target inline-flex items-center gap-3 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)]">Create an RFQ <span aria-hidden="true">→</span></Link>
              </div> : <EmptyState title="No RFQ selected" description="Select an available request from the blotter. Your current role cannot create a new request." />}
            </Card>
          )}
        </div>

        <div className="grid gap-4 md:col-span-2 md:grid-cols-2 min-[86.25rem]:col-span-1 min-[86.25rem]:grid-cols-1">
          <Card title="Reference feed">
            {oracle.snapshot ? (
              <div className="space-y-2">
                <p className="mono text-2xl font-semibold">{oracle.snapshot.price}</p>
                <p className="text-[13px] text-[var(--muted)]">
                  {assetLabel(detail?.sellAssetId ?? "native")} → {assetLabel(detail?.buyAssetId ?? "USDC:LOCALSIM")} · {oracle.snapshot.source}
                </p>
                <div className="flex flex-wrap gap-2">
                  {oracle.live ? <Badge tone="positive">live</Badge> : <Badge tone="warning">fixture — not live</Badge>}
                  <Badge tone={oracle.ageSeconds !== null && oracle.ageSeconds > oracle.maxAgeSeconds ? "negative" : "neutral"}>
                    age {oracle.ageSeconds ?? "—"}s / {oracle.maxAgeSeconds}s
                  </Badge>
                </div>
                <p className="text-[13px] leading-[18px] text-[var(--muted)]">{oracle.disclosure}</p>
              </div>
            ) : (
              <Notice tone="negative">Reference feed unavailable. Settlement will pause until a fresh snapshot is available.</Notice>
            )}
          </Card>
          <Card title="Quote & risk policy">
            <ul className="space-y-2 text-[13px] leading-[18px] text-[var(--muted)]">
              <li>Bids stay sealed until the reveal window. Revealed quotes become public.</li>
              <li>Winner: highest net receive, then earliest commit, then maker ID.</li>
              <li>Stale or deviating reference feed pauses settlement; refunds stay available.</li>
              <li>Non-reveal and winner-default penalties are fixed in the ticket before funds lock.</li>
            </ul>
          </Card>
          {state.ledger.network === "local-sim" && canSim ? (
            <Card title="Simulation controls">
              <SimControls isLocalSim offsetSeconds={state.clockOffsetSeconds} />
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
