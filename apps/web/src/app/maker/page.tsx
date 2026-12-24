import { Notice } from "@sealquote/ui";
import { AutoRefresh } from "@/components/AutoRefresh";
import { MakerConsole } from "@/components/MakerConsole";
import { pageActor } from "@/server/http";
import { getRfqDetail, requireActor, visibleRfqs } from "@/server/service";
import { loadState } from "@/server/store";

export const dynamic = "force-dynamic";

export default async function MakerPage() {
  const state = loadState();
  const actor = requireActor(await pageActor());
  if (actor.role !== "maker") {
    return (
      <div className="space-y-4">
        <h1 className="text-[32px] font-semibold leading-10 tracking-tight">Maker desk</h1>
        <Notice tone="warning">
          Your active role is {actor.role}. Switch to a maker member in the top bar to commit and reveal quotes. Makers only see RFQs where they are eligible.
        </Notice>
      </div>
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
      <div>
        <h1 className="text-[32px] font-semibold leading-10 tracking-tight">Maker desk</h1>
        <p className="text-sm text-[var(--muted)]">
          Commit a sealed quote during the commit window and reveal it after close. Salts stay in your browser.
        </p>
      </div>
      <MakerConsole
        rfqs={details}
        accountId={actor.accountId}
        makerName={actor.member.name}
        networkId={state.ledger.network}
        contractId={state.ledger.contractId}
      />
    </div>
  );
}
