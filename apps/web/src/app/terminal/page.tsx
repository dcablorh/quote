import { withRequestState } from "@/server/request-state";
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

async function TerminalPage({ searchParams }: { searchParams: Promise<{ rfq?: string }> }) {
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
    } catch {
      detailError = "This request couldn't be opened right now. Choose another request or try again.";
    }
  }
  const oracle = getOracle(state);
  const now = ledgerNow(state);
  const canCreate = can(actor.role, "rfq:create");
  const canSim = state.ledger.network === "local-sim" && ["admin", "trader", "maker", "risk"].includes(actor.role);

  return (
    <div className="space-y-6">
      <AutoRefresh />
      <WorkspaceHeading index="01" section="Trading / Requests" title="Trading terminal" description={`${actor.member.name} · ${actor.member.title}. Compare sealed requests, review ledger-confirmed phases and act when the window opens.`} action={canCreate?<WorkspaceLink href="/rfqs/new" primary>New RFQ</WorkspaceLink>:actor.role==="maker"?<WorkspaceLink href="/maker" primary>Open maker desk</WorkspaceLink>:undefined}/>

      <MetricStrip label="Visible request summary" items={[{label:"Visible requests",value:rfqs.length,note:"For your active role"},{label:"Open auctions",value:rfqs.filter(r=>r.status==="open").length,note:"Commit or reveal"},{label:"Finalized",value:rfqs.filter(r=>r.status==="finalized").length,note:"Awaiting ledger settlement"},{label:"Settled",value:rfqs.filter(r=>r.status==="settled").length,note:"Recorded outcomes"}]}/>
      <section className="sq-terminal-book" aria-label="Request book">
      <SectionLabel number="01" title="Request book" description={rfqs.length?"Select a request to inspect the terms, bids and permitted actions.":"Create a request when you're ready to invite eligible makers."}/>
      {rfqs.length===0 ? (
        canCreate ? <div className="sq-terminal-welcome sq-terminal-welcome-wide">
          <div><p className="sq-welcome-kicker">No RFQs yet</p><h3>Make your first sealed request.</h3><p>Set the amount and eligible makers. Compare verified reveals, then review settlement conditions.</p><Link href="/rfqs/new" className="sq-workspace-link sq-link-primary tap-target">Create an RFQ <span aria-hidden="true">→</span></Link></div>
          <ol aria-label="How to get started"><li><span>01</span><div><strong>Set the terms</strong><p>Choose the assets, exact size and eligible makers.</p></div></li><li><span>02</span><div><strong>Collect sealed quotes</strong><p>Offers stay private until the reveal window.</p></div></li><li><span>03</span><div><strong>Reveal and settle</strong><p>Compare eligible bids before settlement.</p></div></li></ol>
        </div> : <Card><EmptyState title="No RFQs yet" description="No requests are visible to your current role. Switch to a demo member or wait for eligible requests."/></Card>
      ) : <div className="sq-terminal-grid">
        <div className="space-y-4">
          <RfqBlotter rfqs={rfqs} selectedId={selectedId} canCreate={canCreate} now={now}/>
        </div>

        <div id="selected-rfq" className="min-w-0 scroll-mt-24">
          {detailError ? (
            <Notice tone="negative">{detailError}</Notice>
          ) : detail ? (
            <RfqDetailPanel rfq={detail} />
          ) : <Card title="Selected RFQ"><EmptyState title="No RFQ selected" description="Choose a request from the list to inspect its terms." /></Card>}
        </div>

      </div>}
      </section>
      <section className="sq-terminal-support" aria-label="Market and controls">
        <SectionLabel number="02" title="Market and controls" description="Check reference source, settlement rules and simulation controls."/>
        <div className="sq-support-grid">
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
      </section>
    </div>
  );
}

export default function TerminalPageWithState(...args: Parameters<typeof TerminalPage>) {
  return withRequestState(false, () => TerminalPage(...args));
}
