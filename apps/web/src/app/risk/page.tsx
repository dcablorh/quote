import { withRequestState } from "@/server/request-state";
import { WorkspaceHeading, MetricStrip, DecisionPanel, WorkspaceLink, SectionLabel, RatioBar } from "@/components/WorkspaceKit";
import { Badge, Card, Notice } from "@sealquote/ui";
import { AutoRefresh } from "@/components/AutoRefresh";
import { RiskControls } from "@/components/RiskControls";
import { SimControls } from "@/components/SimControls";
import { assetLabel, bpsToPct, utc } from "@/lib/format";
import { displayRisk } from "@/lib/risk-format";
import { can } from "@sealquote/domain";
import { pageActor } from "@/server/http";
import { getRisk, requireActor } from "@/server/service";
import { loadViewState } from "@/server/store";

export const dynamic = "force-dynamic";

async function RiskPage() {
  const state = loadViewState();
  const actor = requireActor(await pageActor());
  const risk = getRisk(state, actor);
  const canManage = can(actor.role, "risk:manage");
  const canSim = state.ledger.network === "local-sim" && canManage;
  const assets = ["native", "USDC:LOCALSIM", "EURC:LOCALSIM"].map((id) => ({
    id,
    label: id,
    balance: state.ledger.accounts.find((a) => a.id === actor.accountId)?.balances[id] ?? "0",
  }));

  return (
    <div className="space-y-4">
      <AutoRefresh intervalMs={8000} />
      <WorkspaceHeading index="05" section="Control / Risk" title="Risk desk" description="Review locked exposure, the freshness of the reference feed and exceptions that need intervention."/><MetricStrip items={[{label:"Reference price",value:risk.oracle.snapshot?.price??"—",note:risk.oracle.live?"Live source":"Fixture — not live"},{label:"Settlement pauses",value:risk.paused,tone:risk.paused?"warning":undefined,note:"Finalized requests"},{label:"Exceptions",value:risk.exceptionQueue.length,tone:risk.exceptionQueue.length?"negative":undefined,note:"Expiry, default or refund"},{label:"Exposure lines",value:risk.exposure.length,note:"Organization and asset"}]}/>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Card title="Reference feed">
          {risk.oracle.snapshot ? (
            <div className="space-y-2">
              <p className="mono text-2xl font-semibold">{risk.oracle.snapshot.price}</p>
              <div className="flex flex-wrap gap-2">
                {risk.oracle.live ? <Badge tone="positive">live</Badge> : <Badge tone="warning">fixture — not live</Badge>}
                <Badge tone={risk.oracle.ageSeconds !== null && risk.oracle.ageSeconds > risk.oracle.maxAgeSeconds ? "negative" : "neutral"}>
                  age {risk.oracle.ageSeconds ?? "—"}s / limit {risk.oracle.maxAgeSeconds}s
                </Badge>
              </div>
              <p className="text-[13px] leading-[18px] text-[var(--muted)]">{risk.oracle.disclosure}</p>
            </div>
          ) : (
            <Notice tone="negative">Reference feed unavailable. Settlement is paused.</Notice>
          )}
        </Card>
        <div className="lg:col-span-2"><DecisionPanel title="No reference means no settlement." description="The oracle guard can prevent settlement when the reference is stale or a revealed quote deviates beyond the auction's allowed limit. Expiry and refund paths remain available under the existing rules."><WorkspaceLink href="/terminal">Review requests</WorkspaceLink></DecisionPanel></div>
      </div>

      <SectionLabel number="01" title="Exposure by asset" description="The configured limit applies to taker sell reserves, matching the request creation guard. Maker collateral is tracked separately."/><Card title="Exposure">
        <div className="overflow-x-auto" role="region" aria-label="Exposure table" tabIndex={0}>
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <caption className="sr-only">Locked taker reserves and maker collateral by organization and asset</caption>
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-[13px] text-[var(--muted)]">
                <th scope="col" className="py-2 pr-3">Organization</th>
                <th scope="col" className="py-2 pr-3">Asset</th>
                <th scope="col" className="py-2 pr-3 text-right">Taker sell locked</th>
                <th scope="col" className="py-2 pr-3 text-right">Maker collateral locked</th>
                <th scope="col" className="py-2 pr-3 text-right">Taker sell limit</th>
                <th scope="col" className="py-2 pr-3 text-right">Remaining</th>
                <th scope="col" className="py-2">Utilization</th>
              </tr>
            </thead>
            <tbody>
              {risk.exposure.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-3 text-sm text-[var(--muted)]">
                    No locked exposure yet.
                  </td>
                </tr>
              ) : (
                risk.exposure.map((e) => (
                  <tr key={`${e.orgId}:${e.assetId}`} className="border-b border-[var(--border)] last:border-0">
                    <td className="py-2 pr-3">{state.orgs.find((o) => o.id === e.orgId)?.name ?? e.orgId}</td>
                    <td className="py-2 pr-3">{assetLabel(e.assetId)}</td>
                    <td className="num py-2 pr-3 text-right">{displayRisk(e).locked}</td>
                    <td className="num py-2 pr-3 text-right">{displayRisk(e).makerCollateralLocked}</td>
                    <td className="num py-2 pr-3 text-right">{e.limitBaseUnits === null ? "—" : displayRisk(e).limit}</td>
                    <td className="num py-2 pr-3 text-right">{e.remainingUnits === null ? "—" : displayRisk(e).remaining}</td>
                    <td className="num py-2">
                      {e.utilisationBps !== null ? (
                        <RatioBar value={e.utilisationBps} label={`Utilization ${bpsToPct(e.utilisationBps)}`}/>
                      ) : (
                        "no limit"
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <SectionLabel number="02" title="Intervention" description="Investigate exceptions and manage limits with your current role."/><div className="grid gap-4 lg:grid-cols-2">
        <Card title="Exceptions">
          {risk.exceptionQueue.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No exceptions. All RFQs are progressing normally.</p>
          ) : (
            <ul className="space-y-2">
              {risk.exceptionQueue.map((e) => (
                <li key={e.id} className="rounded-lg border border-[var(--border)] p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="mono">{e.id}</span>
                    <Badge tone="warning">{e.reason}</Badge>
                  </div>
                  <p className="mono mt-1 text-[13px] text-[var(--muted)]">grace ended {utc(e.graceEndsAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Controls">
          <RiskControls
            assets={assets}
            canManage={canManage}
            canSim={canSim}
            currentPrice={risk.oracle.snapshot?.price ?? "1.0"}
            limits={risk.exposure.filter((e) => e.orgId === actor.orgId && e.limitBaseUnits !== null).map((e) => ({ orgId: e.orgId, assetId: e.assetId, limitBaseUnits: e.limitBaseUnits as string }))}
            orgId={actor.orgId}
          />
          {!canManage ? <p className="text-sm text-[var(--muted)]">Risk limits are managed by risk officers, approvers and admins.</p> : null}
          {state.ledger.network === "local-sim" && canManage ? (
            <div className="mt-4 border-t border-[var(--border)] pt-3">
              <SimControls isLocalSim offsetSeconds={state.clockOffsetSeconds} />
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}

export default function RiskPageWithState(...args: Parameters<typeof RiskPage>) {
  return withRequestState(false, () => RiskPage(...args));
}
