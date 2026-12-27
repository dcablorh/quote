import { MetricStrip, SectionLabel } from "./WorkspaceKit";
import { CopyValue } from "./CopyValue";
import { Badge, Card, DataRow, Notice, PhaseTimeline, StatusBadge, formatUtc } from "@sealquote/ui";
import { RfqActions } from "./RfqActions";
import { assetLabel, bpsToPct, countdown, formatUnits, shortHash, utc } from "@/lib/format";
import type { RfqDetail } from "@/lib/types";

const PHASE_TONE: Record<string, "accent" | "warning" | "neutral" | "positive"> = {
  COMMIT: "accent",
  REVEAL: "warning",
  GRACE: "warning",
  EXPIRED: "neutral",
  CLOSED: "positive",
};

export function RfqDetailPanel({ rfq, title = "RFQ detail" }: { rfq: RfqDetail; title?: string }) {
  const phaseIndex = rfq.phase === "COMMIT" ? 0 : rfq.phase === "REVEAL" ? 1 : rfq.phase === "GRACE" ? 2 : 3;
  const steps = [
    { key: "commit", label: "Commit", deadline: rfq.commitEndsAt, active: phaseIndex === 0 && rfq.status === "open", done: phaseIndex > 0 || rfq.status !== "open" },
    { key: "reveal", label: "Reveal", deadline: rfq.revealEndsAt, active: phaseIndex === 1 && rfq.status === "open", done: phaseIndex > 1 && rfq.status === "open" },
    { key: "settle", label: "Settlement window", deadline: rfq.graceEndsAt, active: phaseIndex === 2 && rfq.status === "finalized", done: ["settled", "closed", "expired", "refundable"].includes(rfq.status) },
  ];
  const nextDeadline = rfq.status === "finalized" ? rfq.graceEndsAt : phaseIndex === 0 ? rfq.commitEndsAt : phaseIndex === 1 ? rfq.revealEndsAt : rfq.graceEndsAt;
  const canSeeQuotes = ["REVEAL", "GRACE", "EXPIRED", "CLOSED"].includes(rfq.phase);

  return (
    <div className="@container sq-rfq-detail space-y-6">
      <Card
        title={title}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={rfq.status} />
            <Badge tone={PHASE_TONE[rfq.phase] ?? "neutral"}>{rfq.phase}</Badge>
          </div>
        }
      >
        <div className="sq-rfq-heading flex flex-wrap items-start justify-between gap-3"><div><p className="sq-kicker">Fixed-size exchange</p><h3>{assetLabel(rfq.sellAssetId)} <span aria-hidden="true">→</span> {assetLabel(rfq.buyAssetId)}</h3><p className="mono text-[13px] text-[var(--muted)]">{rfq.id}</p></div><div className="sq-deadline"><p className="sq-kicker">Ledger deadline</p><strong className="num">{countdown(nextDeadline,rfq.now)}</strong><p className="mono text-[11px] text-[var(--muted)]">{utc(nextDeadline)}</p></div></div><div className="sq-rfq-values"><div><span>Sell amount</span><strong className="num">{formatUnits(rfq.sellAmount)} {assetLabel(rfq.sellAssetId)}</strong></div><div><span>Minimum receive</span><strong className="num">{formatUnits(rfq.minReceive)} {assetLabel(rfq.buyAssetId)}</strong></div></div>

        <div className="mt-4">
          <PhaseTimeline steps={steps} />
        </div>

        {rfq.oracleGuard.ok === false ? (
          <div className="mt-3">
            <Notice tone="warning">
              Settlement paused: {rfq.oracleGuard.code} — {rfq.oracleGuard.message}. Refund stays available after the grace window.
            </Notice>
          </div>
        ) : null}
        {rfq.cancelReason ? (
          <div className="mt-3">
            <Notice tone="neutral">Cancelled: {rfq.cancelReason}</Notice>
          </div>
        ) : null}
      </Card>

      <div className="grid gap-4 @[42rem]:grid-cols-2">
        <Card title="Terms">
          <dl>
            <DataRow label="Sell (taker locks)">
              <span className="num">{formatUnits(rfq.sellAmount)} {assetLabel(rfq.sellAssetId)}</span>
            </DataRow>
            <DataRow label="Minimum receive">
              <span className="num">{formatUnits(rfq.minReceive)} {assetLabel(rfq.buyAssetId)}</span>
            </DataRow>
            <DataRow label="Execution fee (taker)">{bpsToPct(rfq.feeBps)} of buy leg</DataRow>
            <DataRow label="Maker collateral">
              <span className="num">{formatUnits(rfq.makerCollateral)} {assetLabel(rfq.makerCollateralAssetId)}</span>
            </DataRow>
            <DataRow label="Non-reveal penalty">{bpsToPct(rfq.nonRevealPenaltyBps)} of collateral</DataRow>
            <DataRow label="Winner default penalty">{bpsToPct(rfq.winnerDefaultPenaltyBps)} of collateral</DataRow>
            <DataRow label="Eligible makers">{rfq.eligibleMakerIds.length}</DataRow>
            <DataRow label="Oracle max age">{rfq.oracleMaxAgeSeconds}s</DataRow>
            <DataRow label="Oracle max deviation">{bpsToPct(rfq.oracleMaxDeviationBps)}</DataRow>
          </dl>
        </Card>

        <Card title="Reference feed & fees">
          <dl>
            <DataRow label="Creation reference">
              <span className="mono">{rfq.creationOracle.price} ({rfq.creationOracle.source})</span>
            </DataRow>
            <DataRow label="Feed type">
              {rfq.creationOracle.live ? <Badge tone="positive">live</Badge> : <Badge tone="warning">fixture — not live</Badge>}
            </DataRow>
            <DataRow label="Current reference">
              {rfq.currentOracle ? (
                <span className="mono">
                  {rfq.currentOracle.price} · age {Math.max(0, rfq.now - rfq.currentOracle.observedAt)}s
                </span>
              ) : (
                "unavailable"
              )}
            </DataRow>
            <DataRow label="Network / ledger">
              <span className="mono">{rfq.network}</span>
            </DataRow>
            <DataRow label="Contract">
              <span className="mono" title={rfq.contractId}>{shortHash(rfq.contractId, 12, 8)}</span>
            </DataRow>
          </dl>
          {rfq.settlement ? (
            <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
              <p className="mb-1 text-[13px] font-semibold">Settlement receipt</p>
              <dl>
                <DataRow label="Net receive">
                  <span className="num">{formatUnits(rfq.settlement.netReceive)} {assetLabel(rfq.buyAssetId)}</span>
                </DataRow>
                <DataRow label="Fee disclosed">
                  <span className="num">{formatUnits(rfq.settlement.fee)} {assetLabel(rfq.buyAssetId)}</span>
                </DataRow>
                <DataRow label="Settled at">{utc(rfq.settlement.settledAt)}</DataRow>
                <DataRow label="Ledger sequence">
                  <span className="mono">{rfq.settlement.ledgerSequence}</span>
                </DataRow>
                <DataRow label="Tx hash">
                  <CopyValue value={rfq.settlement.txHash} label="Copy settlement transaction hash"/>
                </DataRow>
              </dl>
            </div>
          ) : null}
        </Card>
      </div>

      <Card title={`Bids (${rfq.commitCount} committed, ${rfq.revealedCount} revealed)`}><div className="sq-bid-visibility"><span className="sq-bid-seal" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M3 6h18v12H3z M3 6l9 7 9-7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span><div><strong>{canSeeQuotes?"Reveal window reached":"Quotes are sealed"}</strong><p>{canSeeQuotes?"Only valid revealed bids display their amounts.":"Commitments are visible; bid amounts stay private until reveal."}</p></div></div>
        {rfq.commits.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No commitments yet. Makers can commit while the commit window is open.</p>
        ) : (
          <div className="overflow-x-auto" role="region" aria-label="Bid ledger table" tabIndex={0}>
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <caption className="sr-only">Commitments and revealed bids</caption>
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-[13px] text-[var(--muted)]">
                  <th scope="col" className="py-2 pr-3">#</th>
                  <th scope="col" className="py-2 pr-3">Maker</th>
                  <th scope="col" className="py-2 pr-3">Status</th>
                  <th scope="col" className="py-2 pr-3">Commitment</th>
                  <th scope="col" className="py-2 pr-3 text-right">Receive ({assetLabel(rfq.buyAssetId)})</th>
                  <th scope="col" className="py-2 text-right">Net after fee</th>
                </tr>
              </thead>
              <tbody>
                {rfq.commits.map((c) => {
                  const revealed = c.status === "revealed" && c.receiveAmount;
                  const net = revealed ? BigInt(c.receiveAmount as string) - (BigInt(c.receiveAmount as string) * BigInt(rfq.feeBps)) / 10000n : null;
                  return (
                    <tr key={`${c.makerId}-${c.commitSequence}`} className="border-b border-[var(--border)] last:border-0">
                      <td className="mono py-2 pr-3">{c.commitSequence}</td>
                      <td className="py-2 pr-3">
                        <span className="mono">{c.makerId}</span>
                        {c.isWinner ? <span className="ml-2"><Badge tone="positive">winner</Badge></span> : null}
                      </td>
                      <td className="py-2 pr-3"><StatusBadge status={c.status} /></td>
                      <td className="mono py-2 pr-3" title={c.commitment}>{shortHash(c.commitment, 8, 6)}</td>
                      <td className="num py-2 pr-3 text-right">
                        {revealed ? formatUnits(c.receiveAmount) : canSeeQuotes ? "—" : "sealed"}
                      </td>
                      <td className="num py-2 text-right">{net !== null ? formatUnits(net) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {rfq.commits.some((c) => c.status === "not_revealed" || c.status === "invalid_reveal") ? (
          <div className="mt-3">
            <Notice tone="warning">
              Invalid or missing reveals are classified and penalized.
              {rfq.commits
                .filter((c) => c.invalidReason)
                .map((c) => ` ${c.makerId}: ${c.invalidReason}`)
                .join(";")}
            </Notice>
          </div>
        ) : null}
        {rfq.penaltyLedger.length > 0 ? (
          <div className="mt-3">
            <p className="mb-1 text-[13px] font-semibold">Penalties applied</p>
            <ul className="space-y-1 text-[13px]">
              {rfq.penaltyLedger.map((p, i) => (
                <li key={i} className="mono">
                  {p.makerId}: {formatUnits(p.amount)} {assetLabel(rfq.makerCollateralAssetId)} — {p.reason}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>

      {rfq.ranking.length > 0 ? (
        <Card title="Revealed ranking">
          <ol className="space-y-1">
            {rfq.ranking.map((r, i) => (
              <li key={r.makerId} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-sm">
                <span className="mono">
                  #{i + 1} {r.makerId} {r.isWinner ? <Badge tone="positive">selected</Badge> : null}
                </span>
                <span className="num">
                  net {formatUnits(r.netReceive)} {assetLabel(rfq.buyAssetId)} · commit seq {r.commitSequence}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[13px] text-[var(--muted)]">
            Ranking: highest net receive, then earliest commit sequence, then maker ID. Reveal order does not affect the result.
          </p>
        </Card>
      ) : null}

      <Card title="Available actions">
        <RfqActions rfq={rfq} />
        {!rfq.actions.canCancel && !rfq.actions.canFinalize && !rfq.actions.canSettle && !rfq.actions.canExpire && !rfq.actions.canMarkDefault && !rfq.actions.canRefund ? (
          <p className="text-[13px] text-[var(--muted)]">
            No actions are available to your role in the current phase. Deadlines are enforced by the ledger clock, never the browser clock.
          </p>
        ) : null}
      </Card>

      <Card title="Ledger evidence">
        {rfq.events.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No ledger events yet.</p>
        ) : (
          <div className="overflow-x-auto" role="region" aria-label="Ledger evidence table" tabIndex={0}>
            <table className="w-full min-w-[620px] border-collapse text-sm">
              <caption className="sr-only">Ledger events for this RFQ</caption>
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-[13px] text-[var(--muted)]">
                  <th scope="col" className="py-2 pr-3">Sequence</th>
                  <th scope="col" className="py-2 pr-3">Event</th>
                  <th scope="col" className="py-2 pr-3">Time</th>
                  <th scope="col" className="py-2">Tx hash</th>
                </tr>
              </thead>
              <tbody>
                {rfq.events.map((e) => (
                  <tr key={e.id} className="border-b border-[var(--border)] last:border-0">
                    <td className="mono py-2 pr-3">{e.ledgerSequence}</td>
                    <td className="mono py-2 pr-3">{e.type}</td>
                    <td className="mono py-2 pr-3 text-[13px] text-[var(--muted)]">{utc(e.timestamp)}</td>
                    <td className="mono py-2 text-[13px]" title={e.txHash}>{shortHash(e.txHash, 12, 8)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-[13px] text-[var(--muted)]">
          Network <span className="mono">{rfq.network}</span>. {rfq.network === "local-sim" ? "These hashes are local-sim ledger events, not Stellar transactions." : "Testnet evidence."}
        </p>
      </Card>
    </div>
  );
}
