import { withRequestState } from "@/server/request-state";
import { WorkspaceHeading, WorkspaceLink } from "@/components/WorkspaceKit";
import Link from "next/link";
import { Notice } from "@sealquote/ui";
import { NewRfqForm } from "@/components/NewRfqForm";
import { currentActor, pageActor } from "@/server/http";
import { getOracle, requireActor, getTakerSellExposure } from "@/server/service";
import { loadViewState } from "@/server/store";
import { can } from "@sealquote/domain";

export const dynamic = "force-dynamic";

async function NewRfqPage() {
  const state = loadViewState();
  const authenticated = await currentActor();
  const actor = authenticated ?? await pageActor();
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
  const riskFor = (id: string) => {
    const e = getTakerSellExposure(state, actor.orgId, id);
    const risk = {
      locked: e.locked.toString(),
      limitBaseUnits: e.limitUnits?.toString() ?? null,
      remainingUnits: e.remainingUnits?.toString() ?? null,
    };
    return { riskRemaining: risk.remainingUnits, risk };
  };
  const assets = ["native", "USDC:LOCALSIM", "EURC:LOCALSIM"].map((id) => ({
    id,
    label: id,
    balance: state.ledger.accounts.find((a) => a.id === actor.accountId)?.balances[id] ?? "0",
    ...riskFor(id),
  }));
  const counterpartyNames = new Set(
    state.counterparties.filter((c) => c.orgId === actor.orgId && c.status === "approved").map((c) => c.name),
  );
  const makers = state.members
    .filter((m) => m.role === "maker" && counterpartyNames.has(state.orgs.find((o) => o.id === m.orgId)?.name ?? ""))
    .map((m) => ({ accountId: m.accountId, name: m.name, orgName: state.orgs.find((o) => o.id === m.orgId)?.name ?? m.orgId }));

  const draftScope = `${actor.member.id}:${actor.orgId}:${state.ledger.network}:${state.ledger.contractId}:${Boolean(authenticated)}`;
  return (
    <div className="space-y-4">
      <WorkspaceHeading index="02" section="Trading / Create" title="New sealed-bid RFQ" description="Build the auction ticket in four clear sections. Review the exact size, maker eligibility and lock terms before opening." action={<WorkspaceLink href="/terminal">Back to terminal</WorkspaceLink>}/>
      {!authenticated && <Notice tone="warning">You can preview a request now. Activate your demo member before opening one; preview drafts are kept separate from active-member drafts.</Notice>}
      {makers.length === 0 ? (
        <Notice tone="warning">No approved maker counterparties are registered for {actor.orgId}. Add them in Settings first.</Notice>
      ) : (
        <NewRfqForm key={draftScope} draftScope={draftScope} actorId={actor.member.id} sessionReady={Boolean(authenticated)} makers={makers} assets={assets} referencePrice={oracle.snapshot?.price ?? "1.0"} />
      )}
    </div>
  );
}

export default function NewRfqPageWithState(...args: Parameters<typeof NewRfqPage>) {
  return withRequestState(false, () => NewRfqPage(...args));
}
