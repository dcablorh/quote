import { withRequestState } from "@/server/request-state";
import { WorkspaceHeading, MetricStrip, DecisionPanel, WorkspaceLink, SectionLabel } from "@/components/WorkspaceKit";
import { Card, Notice } from "@sealquote/ui";
import { can } from "@sealquote/domain";
import { assetLabel, bpsToPct, formatUnits, shortHash, utc } from "@/lib/format";
import { pageActor } from "@/server/http";
import { getAnalytics, requireActor } from "@/server/service";
import { loadViewState } from "@/server/store";
import Link from "next/link";

export const dynamic = "force-dynamic";

async function AnalyticsPage() {
  const state = loadViewState();
  const actor = await pageActor();
  if (!actor) return <Notice tone="warning">Select a demo member to view analytics.</Notice>;
  requireActor(actor);
  if (!can(actor.role, "analytics:read")) return <Notice tone="warning">Execution analytics are available to treasury, operations and risk roles, not maker accounts. <Link href="/maker" className="underline">Go to the maker desk</Link>.</Notice>;
  let data;
  try {
    data = getAnalytics(state, actor);
  } catch {
    return <Notice tone="warning">Analytics are unavailable right now. Return to the trading terminal and try again.</Notice>;
  }
  const m = data.metrics;

  return (
    <div className="space-y-4">
      <WorkspaceHeading index="06" section="Execution / Reporting" title="Execution analytics" description="Compare request outcomes from recorded RFQ inputs. Failed trades never enter fill-price averages." action={<WorkspaceLink href="/terminal">View request book</WorkspaceLink>}/><div className="sq-analytics-hero"><div><p className="sq-kicker">Recorded fill rate</p><p className="sq-analytics-number num">{m.rfqsTotal>0?bpsToPct(m.fillRateBps):"—"}</p><p>{m.rfqsSettled} settled of {m.rfqsTotal} recorded requests</p><div className="sq-analytics-track" aria-hidden="true"><span style={{width:`${Math.max(0,Math.min(100,m.fillRateBps/100))}%`}}/></div></div><div><p className="sq-kicker">Execution quality</p><p className="sq-analytics-number num">{m.rfqsSettled>0?`${m.avgPriceImprovementBps} bps`:"—"}</p><p>Average improvement against the creation reference. {m.rfqsSettled===0?"Waiting for the first settled trade.":"Recorded settlements only."}</p></div></div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card title="Valid quotes per RFQ">
          <p className="num text-3xl font-semibold">{m.validQuotesPerRfq}</p>
          <p className="text-[13px] text-[var(--muted)]">Mean revealed quotes per auction</p>
        </Card>
        <Card title="Settlement failures">
          <p className="num text-3xl font-semibold">{m.settlementFailures}</p>
          <p className="text-[13px] text-[var(--muted)]">Winner defaults or refunded RFQs</p>
        </Card>
        <Card title="Fees collected">
          {Object.keys(m.totalFeesByAsset).length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No fees recorded yet.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {Object.entries(m.totalFeesByAsset).map(([asset, amount]) => (
                <li key={asset} className="num">
                  {formatUnits(amount)} {assetLabel(asset)}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <SectionLabel number="01" title="Execution ledger" description="Inspect settled trades with the exact fee, reference and ledger timestamp."/><Card title={`Settled trades (${data.trades.length})`}>
        {data.trades.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">
            No settled trades yet.{" "}
            {can(actor.role, "rfq:create") ? <><Link href="/rfqs/new" className="text-[var(--accent)] underline">Create an RFQ</Link>{" "}to produce execution evidence.</> : "Settled execution will appear here when available."}
          </p>
        ) : (
          <div className="overflow-x-auto" role="region" aria-label="Settled trades table" tabIndex={0}>
            <table className="w-full min-w-[900px] border-collapse text-sm">
              <caption className="sr-only">Settled trades</caption>
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-[13px] text-[var(--muted)]">
                  <th scope="col" className="py-2 pr-3">RFQ</th>
                  <th scope="col" className="py-2 pr-3">Pair</th>
                  <th scope="col" className="py-2 pr-3 text-right">Sell</th>
                  <th scope="col" className="py-2 pr-3 text-right">Net receive</th>
                  <th scope="col" className="py-2 pr-3 text-right">Fee</th>
                  <th scope="col" className="py-2 pr-3 text-right">Reference</th>
                  <th scope="col" className="py-2 pr-3 text-right">Improvement</th>
                  <th scope="col" className="py-2 pr-3">Settled</th>
                  <th scope="col" className="py-2">Tx</th>
                </tr>
              </thead>
              <tbody>
                {data.trades.map((t) => (
                  <tr key={t.rfqId} className="border-b border-[var(--border)] last:border-0">
                    <td className="mono py-2 pr-3">
                      <Link href={`/rfqs/${t.rfqId}`} className="underline">
                        {shortHash(t.rfqId, 10, 4)}
                      </Link>
                    </td>
                    <td className="py-2 pr-3">
                      {assetLabel(t.sellAssetId)} → {assetLabel(t.buyAssetId)}
                    </td>
                    <td className="num py-2 pr-3 text-right">{formatUnits(t.sellAmount)}</td>
                    <td className="num py-2 pr-3 text-right">{formatUnits(t.netReceive)}</td>
                    <td className="num py-2 pr-3 text-right">{formatUnits(t.fee)}</td>
                    <td className="num py-2 pr-3 text-right">
                      {t.referencePrice} <span className="text-[13px] text-[var(--muted)]">({t.referenceLive ? "live" : "fixture"})</span>
                    </td>
                    <td className="num py-2 pr-3 text-right">{t.improvementBps} bps</td>
                    <td className="mono py-2 pr-3 text-[13px] text-[var(--muted)]">{utc(t.settledAt)}</td>
                    <td className="mono py-2 text-[13px]" title={t.txHash}>
                      {shortHash(t.txHash, 8, 6)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-[13px] text-[var(--muted)]">{data.disclosure}</p>
      </Card>
    </div>
  );
}

export default function AnalyticsPageWithState(...args: Parameters<typeof AnalyticsPage>) {
  return withRequestState(false, () => AnalyticsPage(...args));
}
