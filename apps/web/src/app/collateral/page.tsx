import { Card, Notice } from "@sealquote/ui";
import { assetLabel, formatUnits } from "@/lib/format";
import { pageActor } from "@/server/http";
import { getBalances, requireActor } from "@/server/service";
import { loadState } from "@/server/store";

export const dynamic = "force-dynamic";

export default async function CollateralPage() {
  const state = loadState();
  const actor = requireActor(await pageActor());
  const data = getBalances(state, actor);
  const orgEscrows = state.ledger.escrows.filter((e) => state.ledger.rfqs.find((r) => r.id === e.rfqId)?.orgId === actor.orgId);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[32px] font-semibold leading-10 tracking-tight">Collateral & balances</h1>
        <p className="text-sm text-[var(--muted)]">
          {actor.member.name} · {actor.orgId} · account <span className="mono">{actor.accountId}</span>
        </p>
      </div>

      <Card title="Available and reserved balances">
        <div className="overflow-x-auto">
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

      <Card title="Locked escrow positions">
        {orgEscrows.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No escrow positions recorded for your organization yet.</p>
        ) : (
          <div className="overflow-x-auto">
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
