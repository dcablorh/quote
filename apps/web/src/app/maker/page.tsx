import { withRequestState } from "@/server/request-state";
import { WorkspaceHeading, MetricStrip, DecisionPanel, WorkspaceLink, SectionLabel } from "@/components/WorkspaceKit";
import { Notice } from "@sealquote/ui";
import { AutoRefresh } from "@/components/AutoRefresh";
import { MakerConsole } from "@/components/MakerConsole";
import { AccessNotice } from "@/components/AccessNotice";
import { pageActor } from "@/server/http";
import { getRfqDetail, requireActor, visibleRfqs } from "@/server/service";
import { loadViewState } from "@/server/store";

export const dynamic = "force-dynamic";

async function MakerPage() {
  const state = loadViewState();
  const actor = requireActor(await pageActor());
  if (actor.role !== "maker") {
    return (
      <AccessNotice page="maker" role={actor.role} />
    );
  }

  const rfqIds = visibleRfqs(state, actor)
    .filter((r) => r.eligibleMakerIds.includes(actor.accountId))
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((r) => r.id);
  const details = rfqIds.flatMap((id) => {
    try {
      return [getRfqDetail(state, actor, id)];
    } catch {
      return [];
    }
  });

  return (
    <div className="space-y-4">
      <AutoRefresh intervalMs={6000} />
      <WorkspaceHeading index="03" section="Liquidity / Makers" title="Maker desk" description={`${actor.member.name} · Commit a sealed quote in the commit window and reveal it after close. Keep a local backup of your salt.`} action={<WorkspaceLink href="/terminal">View request book</WorkspaceLink>}/><MetricStrip items={[{label:"Eligible requests",value:details.length},{label:"Ready to commit",value:details.filter(r=>r.actions.canCommit).length},{label:"Ready to reveal",value:details.filter(r=>r.actions.canReveal).length}]}/>
      <MakerConsole
        key={actor.accountId}
        rfqs={details}
        accountId={actor.accountId}
        makerName={actor.member.name}
        networkId={state.ledger.network}
        contractId={state.ledger.contractId}
      />
    </div>
  );
}

export default function MakerPageWithState(...args: Parameters<typeof MakerPage>) {
  return withRequestState(false, () => MakerPage(...args));
}
