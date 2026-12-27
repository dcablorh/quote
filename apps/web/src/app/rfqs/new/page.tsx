import { WorkspaceHeading, MetricStrip, DecisionPanel, WorkspaceLink, SectionLabel } from "@/components/WorkspaceKit";
import Link from "next/link";
import { Notice } from "@sealquote/ui";
import { NewRfqForm } from "@/components/NewRfqForm";
import { pageActor } from "@/server/http";
import { getOracle, requireActor } from "@/server/service";
import { loadViewState } from "@/server/store";
import { can } from "@sealquote/domain";

export const dynamic = "force-dynamic";

export default async function NewRfqPage() {
  const state = loadViewState();
  const actor = await pageActor();
  if (!actor) return <Notice tone="warning">Select a demo member to continue.</Notice>;
  requireActor(actor);
  if (!can(actor.role, "rfq:create")) {
    return (
      <Notice tone="negative">
        Your role ({actor.role}) cannot create RFQs.{" "}
        <Link href="/terminal" className="underline">
          Return to the terminal
        </Link>
      </Notice>
    );
  }
  const oracle = getOracle(state);
  const assets = ["native", "USDC:LOCALSIM", "EURC:LOCALSIM"].map((id) => ({
    id,
    label: id,
    balance: state.ledger.accounts.find((a) => a.id === actor.accountId)?.balances[id] ?? "0",
  }));
  const counterpartyNames = new Set(
    state.counterparties.filter((c) => c.orgId === actor.orgId && c.status === "approved").map((c) => c.name),
  );
  const makers = state.members
    .filter((m) => m.role === "maker" && counterpartyNames.has(state.orgs.find((o) => o.id === m.orgId)?.name ?? ""))
    .map((m) => ({ accountId: m.accountId, name: m.name, orgName: state.orgs.find((o) => o.id === m.orgId)?.name ?? m.orgId }));

  return (
    <div className="space-y-4">
      <WorkspaceHeading index="02" section="Trading / Create" title="New sealed-bid RFQ" description="Build the auction ticket in four clear sections. Review the exact size, maker eligibility and lock terms before opening." action={<WorkspaceLink href="/terminal">Back to terminal</WorkspaceLink>}/><div className="sq-ticket-steps" aria-label="Ticket sections"><span><b>01</b> Pair & amount</span><span><b>02</b> Makers</span><span><b>03</b> Windows & collateral</span><span><b>04</b> Review</span></div>
      {makers.length === 0 ? (
        <Notice tone="warning">No approved maker counterparties are registered for {actor.orgId}. Add them in Settings first.</Notice>
      ) : (
        <NewRfqForm makers={makers} assets={assets} referencePrice={oracle.snapshot?.price ?? "1.0"} />
      )}
    </div>
  );
}
