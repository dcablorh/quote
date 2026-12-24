import Link from "next/link";
import { Notice } from "@sealquote/ui";
import { NewRfqForm } from "@/components/NewRfqForm";
import { pageActor } from "@/server/http";
import { getOracle, requireActor } from "@/server/service";
import { loadState } from "@/server/store";
import { can } from "@sealquote/domain";

export const dynamic = "force-dynamic";

export default async function NewRfqPage() {
  const state = loadState();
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
      <div>
        <h1 className="text-[32px] font-semibold leading-10 tracking-tight">New sealed-bid RFQ</h1>
        <p className="text-sm text-[var(--muted)]">
          Fix the pair, size, eligible makers, deadlines, collateral and penalties before any funds move.
        </p>
      </div>
      {makers.length === 0 ? (
        <Notice tone="warning">No approved maker counterparties are registered for {actor.orgId}. Add them in Settings first.</Notice>
      ) : (
        <NewRfqForm makers={makers} assets={assets} referencePrice={oracle.snapshot?.price ?? "1.0"} />
      )}
    </div>
  );
}
