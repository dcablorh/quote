import { withRequestState } from "@/server/request-state";
import { WorkspaceHeading, MetricStrip, DecisionPanel, WorkspaceLink, SectionLabel } from "@/components/WorkspaceKit";
import { Card, Notice } from "@sealquote/ui";
import { assetLabel, formatUnits } from "@/lib/format";
import { pageActor } from "@/server/http";
import { getBalances, requireActor } from "@/server/service";
import { loadViewState } from "@/server/store";

export const dynamic = "force-dynamic";

async function CollateralPage() {
  const state = loadViewState();
  const actor = requireActor(await pageActor());
  const data = getBalances(state, actor);
  const orgEscrows = state.ledger.escrows.filter((e) => state.ledger.rfqs.find((r) => r.id === e.rfqId)?.orgId === actor.orgId);

  return (
    <div className="space-y-4">
      <WorkspaceHeading index="04" section="Capital / Ledger" title="Collateral & balances" description={`The asset-by-asset position for ${actor.member.name}. Reserved balances are not available to spend.`} aside={<p className="sq-terminal-note"><strong>ACTIVE ACCOUNT</strong><span className="mono">{actor.accountId}</span><small>{actor.orgId}</small></p>}/><div className="sq-balance-grid">{data.assets.map(a=>{const total=BigInt(a.available)+BigInt(a.locked);const reserved=total>0n?Number(BigInt(a.locked)*10000n/total)/100:0;return <article key={a.assetId} className="sq-balance-card"><p className="sq-kicker">{assetLabel(a.assetId)}</p><p className="sq-balance-value num">{formatUnits(a.available)}</p><p className="sq-balance-caption">Available</p><div className="sq-balance-track" aria-hidden="true"><span style={{width:`${Math.min(100,Math.max(0,reserved))}%`}}/></div><div className="sq-balance-footer"><span>Reserved <strong className="num">{formatUnits(a.locked)}</strong></span><span>Total <strong className="num">{formatUnits(total)}</strong></span></div></article>})}</div>

      <SectionLabel number="01" title="Balance ledger" description="Exact integer-derived amounts. Assets are never added together across different currencies."/><Card title="Available and reserved balances">
        <div className="overflow-x-auto" role="region" aria-label="Asset balances table" tabIndex={0}>
          <table className="w-full min-w-[520px] border-collapse text-sm">
            <caption className="sr-only">Asset balances for the active account</caption>
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-[13px] text-[var(--muted)]">
                <th scope="col" className="py-2 pr-3">Asset</th>
                <th scope="col" className="py-2 pr-3 text-right">Available</th>
                <th scope="col" className="py-2 pr-3 text-right">Reserved (in escrow)</th>
                <th scope="col" className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.assets.map((a) => (
                <tr key={a.assetId} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2 pr-3">{assetLabel(a.assetId)}</td>
                  <td className="num py-2 pr-3 text-right">{formatUnits(a.available)}</td>
                  <td className="num py-2 pr-3 text-right">{formatUnits(a.locked)}</td>
                  <td className="num py-2 text-right">{formatUnits(BigInt(a.available) + BigInt(a.locked))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <SectionLabel number="02" title="Escrow book" description="A recorded history of the organization’s positions."/><Card title="Locked escrow positions">
        {orgEscrows.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No escrow positions recorded for your organization yet.</p>
        ) : (
          <div className="overflow-x-auto" role="region" aria-label="Escrow positions table" tabIndex={0}>
            <table className="w-full min-w-[680px] border-collapse text-sm">
              <caption className="sr-only">Escrow positions</caption>
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-[13px] text-[var(--muted)]">
                  <th scope="col" className="py-2 pr-3">RFQ</th>
                  <th scope="col" className="py-2 pr-3">Party</th>
                  <th scope="col" className="py-2 pr-3">Purpose</th>
                  <th scope="col" className="py-2 pr-3 text-right">Amount</th>
                  <th scope="col" className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {orgEscrows.map((e) => (
                  <tr key={e.id} className="border-b border-[var(--border)] last:border-0">
                    <td className="mono py-2 pr-3">{e.rfqId}</td>
                    <td className="mono py-2 pr-3">{e.partyId}</td>
                    <td className="py-2 pr-3">{e.purpose.replace(/_/g, " ")}</td>
                    <td className="num py-2 pr-3 text-right">
                      {formatUnits(e.amount)} {assetLabel(e.assetId)}
                    </td>
                    <td className="py-2">{e.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-3">
          <Notice tone="neutral">
            Reserved balances are held in ledger escrow and released only by atomic settlement, penalty rules or refunds. No partial release is possible.
          </Notice>
        </div>
      </Card>
    </div>
  );
}

export default function CollateralPageWithState(...args: Parameters<typeof CollateralPage>) {
  return withRequestState(false, () => CollateralPage(...args));
}
