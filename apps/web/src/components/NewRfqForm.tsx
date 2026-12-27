"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, Card, Field, Input, Notice, Select } from "@sealquote/ui";
import { assetLabel, formatUnits } from "@/lib/format";
import { parseAmount } from "@sealquote/domain";
import { ConfirmDialog } from "./ConfirmDialog";

export interface MakerOption {
  accountId: string;
  name: string;
  orgName: string;
}

export interface AssetOption {
  id: string;
  label: string;
  balance: string;
}

interface Draft {
  sellAssetId: string;
  buyAssetId: string;
  sellAmount: string;
  minReceive: string;
  eligibleMakerIds: string[];
  commitWindowSeconds: number;
  revealWindowSeconds: number;
  graceWindowSeconds: number;
  makerCollateral: string;
  makerCollateralAssetId: string;
  nonRevealPenaltyBps: number;
  winnerDefaultPenaltyBps: number;
  feeBps: number;
  oracleMaxAgeSeconds: number;
  oracleMaxDeviationBps: number;
}

const preset = (seconds: number) => seconds;

export function NewRfqForm({ makers, assets, referencePrice }: { makers: MakerOption[]; assets: AssetOption[]; referencePrice: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({
    sellAssetId: "native",
    buyAssetId: "USDC:LOCALSIM",
    sellAmount: "1000",
    minReceive: "990",
    eligibleMakerIds: makers.slice(0, 3).map((m) => m.accountId),
    commitWindowSeconds: 60,
    revealWindowSeconds: 60,
    graceWindowSeconds: 120,
    makerCollateral: "100",
    makerCollateralAssetId: "USDC:LOCALSIM",
    nonRevealPenaltyBps: 500,
    winnerDefaultPenaltyBps: 1000,
    feeBps: 10,
    oracleMaxAgeSeconds: 300,
    oracleMaxDeviationBps: 150,
  });
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const idempotencyKey = useMemo(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now())), []);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function validate(): boolean {
    const errs: Record<string, string> = {};
    try { parseAmount(draft.sellAmount); } catch { errs.sellAmount = "Enter a positive amount with at most 7 decimals."; }
    try { parseAmount(draft.minReceive); } catch { errs.minReceive = "Enter a positive minimum receive with at most 7 decimals."; }
    try { parseAmount(draft.makerCollateral); } catch { errs.makerCollateral = "Enter positive maker collateral."; }
    if (draft.sellAssetId === draft.buyAssetId) errs.buyAssetId = "Buy asset must differ from sell asset.";
    if (draft.eligibleMakerIds.length === 0 || draft.eligibleMakerIds.length > 10) errs.makers = "Select one to ten eligible makers.";
    if (draft.commitWindowSeconds < 30) errs.commitWindowSeconds = "Commit window must be at least 30 seconds.";
    if (draft.revealWindowSeconds < 30) errs.revealWindowSeconds = "Reveal window must be at least 30 seconds.";
    if (draft.graceWindowSeconds < 10) errs.graceWindowSeconds = "Grace window must be at least 10 seconds.";
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  const sellAsset = assets.find((a) => a.id === draft.sellAssetId);
  const feePreview = /^\d+(\.\d{1,7})?$/.test(draft.minReceive)
    ? (() => {
        try {
          const units = parseAmount(draft.minReceive);
          return formatUnits((units * BigInt(draft.feeBps)) / 10000n);
        } catch {
          return "—";
        }
      })()
    : "—";
  const totalLockSeconds = draft.commitWindowSeconds + draft.revealWindowSeconds + draft.graceWindowSeconds;
  const referenceReceivePreview = /^\d+(\.\d{1,7})?$/.test(draft.sellAmount) && /^\d+(\.\d{1,7})?$/.test(referencePrice)
    ? (() => {
        try {
          const sell = parseAmount(draft.sellAmount);
          const price = parseAmount(referencePrice);
          return formatUnits((sell * price) / 10_000_000n);
        } catch {
          return "—";
        }
      })()
    : "—";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!validate()) { setError("Review the highlighted ticket fields before opening the RFQ."); return; }
    setReview(true);
  }

  async function openRfq() {
    setBusy(true);
    try {
      const res = await fetch("/api/rfqs", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
        body: JSON.stringify(draft),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to create RFQ");
      setReview(false);
      router.push(`/rfqs/${data.id}`);
    } catch (e) {
      setReview(false);
      setError(e instanceof Error ? e.message : "Failed to create RFQ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="sq-ticket-form" noValidate>
      <div className="sq-ticket-layout">
        <div className="sq-ticket-sections">
          <Card title="01 · Pair and size" className="sq-ticket-card">
            <div className="sq-ticket-fields">
              <Field label="Sell asset (locked by taker)" error={fieldErrors.sellAssetId}>
                <Select value={draft.sellAssetId} onChange={(e) => set("sellAssetId", e.target.value)}>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {assetLabel(a.id)} — available {formatUnits(a.balance)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Buy asset" error={fieldErrors.buyAssetId}>
                <Select value={draft.buyAssetId} onChange={(e) => set("buyAssetId", e.target.value)}>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {assetLabel(a.id)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Exact sell quantity" hint="Integer base units at 7 decimals. Fixed for the auction." error={fieldErrors.sellAmount}>
                <Input inputMode="decimal" value={draft.sellAmount} onChange={(e) => set("sellAmount", e.target.value)} />
              </Field>
              <Field label="Minimum receive" hint="Quotes below this amount are ineligible." error={fieldErrors.minReceive}>
                <Input inputMode="decimal" value={draft.minReceive} onChange={(e) => set("minReceive", e.target.value)} />
              </Field>
            </div>
          </Card>

          <Card title="02 · Eligible makers" className="sq-ticket-card">
            <fieldset>
              <legend className="sr-only">Eligible makers</legend>
              <div className="sq-ticket-fields sq-maker-choices">
                {makers.map((m) => {
                  const checked = draft.eligibleMakerIds.includes(m.accountId);
                  return (
                    <label key={m.accountId} className="sq-maker-choice tap-target flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-sm">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          set(
                            "eligibleMakerIds",
                            e.target.checked ? [...draft.eligibleMakerIds, m.accountId] : draft.eligibleMakerIds.filter((id) => id !== m.accountId),
                          );
                        }}
                      />
                      <span>
                        {m.orgName} <span className="mono text-[13px] text-[var(--muted)]">({m.name})</span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {fieldErrors.makers ? (
                <p role="alert" className="mt-2 text-[13px] text-[var(--negative)]">
                  {fieldErrors.makers}
                </p>
              ) : null}
              <p className="mt-4 text-sm text-[var(--muted)]">Maker cap is 10 per RFQ to bound execution cost.</p>
            </fieldset>
          </Card>

          <Card title="03 · Windows, collateral and penalties" className="sq-ticket-card">
            <div className="sq-ticket-field-group"><h3>Time windows</h3><div className="sq-ticket-fields">
              <Field label="Commit window (s)" error={fieldErrors.commitWindowSeconds}>
                <Input type="number" min={30} max={3600} value={draft.commitWindowSeconds} onChange={(e) => set("commitWindowSeconds", preset(Number(e.target.value)))} />
              </Field>
              <Field label="Reveal window (s)" error={fieldErrors.revealWindowSeconds}>
                <Input type="number" min={30} max={3600} value={draft.revealWindowSeconds} onChange={(e) => set("revealWindowSeconds", preset(Number(e.target.value)))} />
              </Field>
              <Field label="Grace window (s)" error={fieldErrors.graceWindowSeconds}>
                <Input type="number" min={10} max={3600} value={draft.graceWindowSeconds} onChange={(e) => set("graceWindowSeconds", preset(Number(e.target.value)))} />
              </Field>
              </div></div>
              <div className="sq-ticket-field-group"><h3>Collateral and penalties</h3><div className="sq-ticket-fields">
              <Field label="Maker collateral" error={fieldErrors.makerCollateral}>
                <Input inputMode="decimal" value={draft.makerCollateral} onChange={(e) => set("makerCollateral", e.target.value)} />
              </Field>
              <Field label="Collateral asset">
                <Select value={draft.makerCollateralAssetId} onChange={(e) => set("makerCollateralAssetId", e.target.value)}>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {assetLabel(a.id)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Non-reveal penalty (bps)" hint="0–5000">
                <Input type="number" min={0} max={5000} value={draft.nonRevealPenaltyBps} onChange={(e) => set("nonRevealPenaltyBps", Number(e.target.value))} />
              </Field>
              <Field label="Winner default penalty (bps)" hint="0–5000">
                <Input type="number" min={0} max={5000} value={draft.winnerDefaultPenaltyBps} onChange={(e) => set("winnerDefaultPenaltyBps", Number(e.target.value))} />
              </Field>
              </div></div>
              <div className="sq-ticket-field-group"><h3>Execution fee</h3><div className="sq-ticket-fields">
              <Field label="Execution fee (bps)" hint="0–500">
                <Input type="number" min={0} max={500} value={draft.feeBps} onChange={(e) => set("feeBps", Number(e.target.value))} />
              </Field>
            </div></div>
          </Card>

          <Card title="04 · Oracle risk guard" className="sq-ticket-card">
            <div className="sq-ticket-fields">
              <Field label="Max reference age (s)">
                <Input type="number" min={10} max={3600} value={draft.oracleMaxAgeSeconds} onChange={(e) => set("oracleMaxAgeSeconds", Number(e.target.value))} />
              </Field>
              <Field label="Max deviation from reference (bps)">
                <Input type="number" min={1} max={5000} value={draft.oracleMaxDeviationBps} onChange={(e) => set("oracleMaxDeviationBps", Number(e.target.value))} />
              </Field>
            </div>
            <p className="mt-2 text-[13px] text-[var(--muted)]">
              In local-sim the reference feed is a fixture price ({referencePrice}), not live market data. Settlement pauses if the feed goes stale or a quote deviates beyond the limit.
            </p>
          </Card>
        </div>

        <div className="sq-ticket-preview">
          <Card title="Review ticket">
            <p className="sq-kicker">Fixed sell quantity</p><p className="sq-ticket-preview-title num">{draft.sellAmount} {assetLabel(draft.sellAssetId)}</p><p className="mb-4 text-sm text-[var(--muted)]">Minimum receive {draft.minReceive} {assetLabel(draft.buyAssetId)} · {draft.eligibleMakerIds.length} makers</p>
            <dl className="sq-review-terms text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--muted)]">Taker reserve</dt>
                <dd className="num">
                  {draft.sellAmount} {assetLabel(draft.sellAssetId)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--muted)]">Maker collateral each</dt>
                <dd className="num">
                  {draft.makerCollateral} {assetLabel(draft.makerCollateralAssetId)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--muted)]">Fee at minimum receive</dt>
                <dd className="num">
                  {feePreview} {assetLabel(draft.buyAssetId)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--muted)]">Reference receive estimate</dt>
                <dd className="num">
                  {referenceReceivePreview} {assetLabel(draft.buyAssetId)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--muted)]">Total lock duration</dt>
                <dd className="num">{totalLockSeconds}s</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--muted)]">Taker available</dt>
                <dd className="num">{formatUnits(sellAsset?.balance ?? "0")}</dd>
              </div>
            </dl>
            <p className="mt-3 text-[13px] leading-[18px] text-[var(--muted)]">
              Opening freezes these terms and locks the taker sell asset. Deadlines start from the ledger clock, not the browser clock.
            </p>
          </Card>

          {error ? <Notice tone="negative">{error}</Notice> : null}
          <Button type="submit" variant="primary" loading={busy} className="w-full">
            Review RFQ
          </Button>
          <p className="text-[13px] leading-[18px] text-[var(--muted)]">
            This is an irreversible lock of the taker sell asset for the auction duration. Cancellation is only possible before the first commitment.
          </p>
        </div>
      </div>
      {review?<ConfirmDialog title="Open this sealed request?" description="Opening fixes these terms and locks the taker sell asset. You can cancel only before the first commitment." confirmLabel="Open RFQ and lock" onCancel={()=>setReview(false)} onConfirm={openRfq} busy={busy}><dl className="space-y-2"><div className="flex justify-between gap-3"><dt>Maximum sell lock</dt><dd className="num font-semibold">{draft.sellAmount} {assetLabel(draft.sellAssetId)}</dd></div><div className="flex justify-between gap-3"><dt>Minimum receive</dt><dd className="num">{draft.minReceive} {assetLabel(draft.buyAssetId)}</dd></div><div className="flex justify-between gap-3"><dt>Eligible makers</dt><dd>{draft.eligibleMakerIds.length}</dd></div><div className="flex justify-between gap-3"><dt>Total windows</dt><dd className="num">{totalLockSeconds}s</dd></div><div className="flex justify-between gap-3"><dt>Execution fee</dt><dd>{draft.feeBps} bps</dd></div></dl><p className="mt-3 text-[var(--muted)]">Simulated funds in local-sim. The current network remains visible in the workspace header.</p></ConfirmDialog>:null}
    </form>
  );
}
