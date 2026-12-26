import Link from "next/link";
import { Badge, Card, EmptyState, Notice, StatusBadge } from "@sealquote/ui";
import { AutoRefresh } from "@/components/AutoRefresh";
import { RfqDetailPanel } from "@/components/RfqDetailPanel";
import { SimControls } from "@/components/SimControls";
import { assetLabel, countdown, formatUnits, utc } from "@/lib/format";
import { pageActor } from "@/server/http";
import { getOracle, getRfqDetail, listRfqSummaries, requireActor } from "@/server/service";
import { ledgerNow, loadState } from "@/server/store";

export const dynamic = "force-dynamic";

export default async function TerminalPage({ searchParams }: { searchParams: Promise<{ rfq?: string }> }) {
  const state = loadState();
  const actor = requireActor(await pageActor());
  const rfqs = listRfqSummaries(state, actor);
  const sp = await searchParams;
  const selectedId = sp.rfq && rfqs.some((r) => r.id === sp.rfq) ? sp.rfq : rfqs[0]?.id;
  let detail = null;
  let detailError: string | null = null;
  if (selectedId) {
    try {
      detail = getRfqDetail(state, actor, selectedId);
    } catch (e) {
      detailError = e instanceof Error ? e.message : "Failed to load RFQ";
    }
  }
  const oracle = getOracle(state);
  const now = ledgerNow(state);
  const canSim = state.ledger.network === "local-sim" && ["admin", "trader", "maker", "risk"].includes(actor.role);

  return (
    <div className="space-y-6">
      <AutoRefresh />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[32px] font-semibold leading-10 tracking-tight">Trading terminal</h1>
          <p className="text-sm text-[var(--muted)]">
            {actor.member.name} · {actor.member.title}. Ledger-confirmed phase, UTC deadlines and sealed bids.
          </p>
        </div>
        <Link
          href="/rfqs/new"
          className="tap-target inline-flex items-center rounded-lg border border-transparent bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-ink)]"
        >
          New RFQ
        </Link>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-[minmax(200px,0.75fr)_minmax(0,1.8fr)] min-[86.25rem]:grid-cols-[270px_minmax(0,1fr)_250px]">
        <div className="space-y-4">
          <Card title={`RFQ blotter (${rfqs.length})`}>
            {rfqs.length === 0 ? (
              <EmptyState
                title="No RFQs yet"
                description="Create the first sealed-bid RFQ to invite makers to commit quotes."
                action={
                  <Link href="/rfqs/new" className="text-sm text-[var(--accent)] underline">
                    Create an RFQ
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-2">
                {rfqs.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/terminal?rfq=${r.id}#selected-rfq`}
                      aria-current={r.id === selectedId ? "true" : undefined}
                      className={`block rounded-lg border p-3 transition-colors duration-150 ${
                        r.id === selectedId ? "border-[var(--accent)] bg-[var(--surface-2)]" : "border-[var(--border)] hover:border-[var(--accent)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="mono text-sm font-semibold">
                          {assetLabel(r.sellAssetId)} → {assetLabel(r.buyAssetId)}
                        </span>
                        <StatusBadge status={r.status} />
                      </div>
                      <p className="num mt-1 text-[13px] text-[var(--muted)]">
                        {formatUnits(r.sellAmount)} {assetLabel(r.sellAssetId)} · min {formatUnits(r.minReceive)}
                      </p>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[13px] text-[var(--muted)]">
                        <Badge tone="neutral">{r.phase}</Badge>
                        <span className="mono">
                          {r.commitCount} commits · {r.revealedCount} reveals
                        </span>
                      </div>
                      <p className="mono mt-1 text-[13px] text-[var(--muted)]">
                        {r.status === "open" ? `ends ${countdown(r.phase === "COMMIT" ? r.commitEndsAt : r.phase === "REVEAL" ? r.revealEndsAt : r.graceEndsAt, now)}` : utc(r.graceEndsAt)}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div id="selected-rfq" className="min-w-0 scroll-mt-24">
          {detailError ? (
            <Notice tone="negative">{detailError}</Notice>
          ) : detail ? (
            <RfqDetailPanel rfq={detail} />
          ) : (
            <Card title="Selected RFQ">
              <EmptyState title="No RFQ selected" description="Select an RFQ from the blotter or create a new one." />
            </Card>
          )}
        </div>

        <div className="grid gap-4 md:col-span-2 md:grid-cols-2 min-[86.25rem]:col-span-1 min-[86.25rem]:grid-cols-1">
          <Card title="Reference feed">
            {oracle.snapshot ? (
              <div className="space-y-2">
                <p className="mono text-2xl font-semibold">{oracle.snapshot.price}</p>
                <p className="text-[13px] text-[var(--muted)]">
                  {assetLabel(detail?.sellAssetId ?? "native")} → {assetLabel(detail?.buyAssetId ?? "USDC:LOCALSIM")} · {oracle.snapshot.source}
                </p>
                <div className="flex flex-wrap gap-2">
                  {oracle.live ? <Badge tone="positive">live</Badge> : <Badge tone="warning">fixture — not live</Badge>}
                  <Badge tone={oracle.ageSeconds !== null && oracle.ageSeconds > oracle.maxAgeSeconds ? "negative" : "neutral"}>
                    age {oracle.ageSeconds ?? "—"}s / {oracle.maxAgeSeconds}s
                  </Badge>
                </div>
                <p className="text-[13px] leading-[18px] text-[var(--muted)]">{oracle.disclosure}</p>
              </div>
            ) : (
              <Notice tone="negative">Reference feed unavailable. Settlement will pause until a fresh snapshot is available.</Notice>
            )}
          </Card>
          <Card title="Quote & risk policy">
            <ul className="space-y-2 text-[13px] leading-[18px] text-[var(--muted)]">
              <li>Bids stay sealed until the reveal window. Revealed quotes become public.</li>
              <li>Winner: highest net receive, then earliest commit, then maker ID.</li>
              <li>Stale or deviating reference feed pauses settlement; refunds stay available.</li>
              <li>Non-reveal and winner-default penalties are fixed in the ticket before funds lock.</li>
            </ul>
          </Card>
          {state.ledger.network === "local-sim" && canSim ? (
            <Card title="Simulation controls">
              <SimControls isLocalSim offsetSeconds={state.clockOffsetSeconds} />
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
