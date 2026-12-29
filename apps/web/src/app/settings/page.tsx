import { withRequestState } from "@/server/request-state";
import { WorkspaceHeading, MetricStrip, DecisionPanel, WorkspaceLink, SectionLabel } from "@/components/WorkspaceKit";
import { CopyValue } from "@/components/CopyValue";
import { Badge, Card, Notice } from "@sealquote/ui";
import { SettingsForms } from "@/components/SettingsForms";
import { assetLabel, formatUnits, utc } from "@/lib/format";
import { can } from "@sealquote/domain";
import { pageActor } from "@/server/http";
import { getAudit, getCounterparties, requireActor } from "@/server/service";
import { ASSETS, loadViewState } from "@/server/store";

export const dynamic = "force-dynamic";

async function SettingsPage() {
  const state = loadViewState();
  const actor = requireActor(await pageActor());
  const counterparties = getCounterparties(state, actor);
  const canManage = can(actor.role, "settings:manage");
  const org = state.orgs.find((o) => o.id === actor.orgId);
  const members = state.members.filter((m) => m.orgId === actor.orgId);
  let audit: ReturnType<typeof getAudit> = [];
  try {
    audit = getAudit(state, actor);
  } catch {
    audit = [];
  }

  return (
    <div className="space-y-4">
      <WorkspaceHeading index="07" section="Access / Configuration" title="Desk settings" description="Inspect the organization, role boundaries, approved counterparties, assets and network configuration."/><MetricStrip items={[{label:"Desk members",value:members.length,note:"Current organization"},{label:"Approved counterparties",value:counterparties.filter(c=>c.status==="approved").length},{label:"Pending review",value:counterparties.filter(c=>c.status==="pending").length}]}/>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Organization">
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--muted)]">Name</dt>
              <dd>{org?.name ?? actor.orgId}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--muted)]">Type</dt>
              <dd>{org?.kind ?? "—"}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--muted)]">Organization ID</dt>
              <dd className="mono">{actor.orgId}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--muted)]">Network</dt>
              <dd>
                <Badge tone={state.ledger.network === "local-sim" ? "warning" : "accent"}>
                  {state.ledger.network === "local-sim" ? "LOCAL-SIM (simulated ledger)" : "TESTNET"}
                </Badge>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--muted)]">Contract</dt>
              <dd><CopyValue value={state.ledger.contractId} label="Copy contract identifier"/></dd>
            </div>
          </dl>
          <div className="mt-3">
            <Notice tone="neutral">
              Demo authentication uses a seeded member directory and a session cookie. It is not production authentication and must be replaced before any real deployment.
            </Notice>
          </div>
        </Card>

        <Card title="Members and roles">
          <ul className="space-y-2">
            {members.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] p-3 text-sm">
                <div>
                  <p className="font-medium">{m.name}</p>
                  <p className="text-[13px] text-[var(--muted)]">{m.title}</p>
                </div>
                <Badge tone="accent">{m.role}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <SectionLabel number="01" title="Counterparty directory" description="Review approved and pending participants; changes respect the active role."/><Card title="Counterparties">
        <SettingsForms counterparties={counterparties} canManage={canManage} />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Supported assets">
          <div className="overflow-x-auto" role="region" aria-label="Supported assets table" tabIndex={0}>
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Supported assets</caption>
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-[13px] text-[var(--muted)]">
                  <th scope="col" className="py-2 pr-3">Asset ID</th>
                  <th scope="col" className="py-2 pr-3">Decimals</th>
                  <th scope="col" className="py-2 text-right">Your available</th>
                </tr>
              </thead>
              <tbody>
                {ASSETS.map((a) => (
                  <tr key={a.id} className="border-b border-[var(--border)] last:border-0">
                    <td className="py-2 pr-3">
                      <p>{assetLabel(a.id)}</p>
                      <p className="mono text-[13px] text-[var(--muted)]">{a.id}</p>
                    </td>
                    <td className="num py-2 pr-3">{a.decimals}</td>
                    <td className="num py-2 text-right">
                      {formatUnits(state.ledger.accounts.find((acct) => acct.id === actor.accountId)?.balances[a.id] ?? "0")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[13px] text-[var(--muted)]">
            Local-sim assets are labelled as test assets. Wallets, issuers and asset eligibility for testnet must be configured before testnet deployment.
          </p>
        </Card>

        <Card title="Audit log">
          {audit.length === 0 ? (
            <p className="text-sm text-[var(--muted)]">No audit events recorded for your organization yet.</p>
          ) : (
            <ul className="max-h-[320px] space-y-2 overflow-y-auto pr-1">
              {audit
                .slice()
                .reverse()
                .slice(0, 30)
                .map((a) => (
                  <li key={a.id} className="rounded-lg border border-[var(--border)] p-2 text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="mono">{a.action}</span>
                      <Badge tone={a.outcome === "ok" ? "positive" : "negative"}>{a.outcome}</Badge>
                    </div>
                    <p className="mono mt-1 text-[var(--muted)]">
                      {a.entityId} · {utc(a.timestamp)}
                    </p>
                    <p className="text-[var(--muted)]">{a.detail}</p>
                  </li>
                ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function SettingsPageWithState(...args: Parameters<typeof SettingsPage>) {
  return withRequestState(false, () => SettingsPage(...args));
}
