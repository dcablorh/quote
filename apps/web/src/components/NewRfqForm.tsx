"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Card, Field, Input, Notice, Select } from "@sealquote/ui";
import { assetLabel, formatUnits } from "@/lib/format";
import { displayRisk, formatRiskAmount, maxSellUnits } from "@/lib/risk-format";
import { parseAmount, type RfqTicket } from "@sealquote/domain";
import { initialRfqDraft, restoreRfqDraft, validateRfqDraft, type Draft, type AssetOption, type MakerOption } from "@/lib/rfq-draft";
export type { AssetOption, MakerOption } from "@/lib/rfq-draft";
import { ConfirmDialog } from "./ConfirmDialog";

type SavedReview = { payload: string; key: string };
const newSubmissionKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()));

export function NewRfqForm({ makers, assets, referencePrice, draftScope, sessionReady, actorId }: {
  makers: MakerOption[]; assets: AssetOption[]; referencePrice: string; draftScope: string; sessionReady: boolean; actorId: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => initialRfqDraft(makers));
  const draftRef = useRef(draft);
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<RfqTicket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [storageState, setStorageState] = useState<"loading" | "ready" | "saved" | "restored" | "unavailable">("loading");
  const storageKey = `sealquote:rfq-draft:v1:${draftScope}`;
  const submission = useRef<SavedReview | null>(null);
  const changed = useRef(false);
  const storageReady = useRef(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw);
        const restored = restoreRfqDraft(saved?.draft, initialRfqDraft(makers));
        if (restored) {
          draftRef.current = restored;
          setDraft(restored);
          if (typeof saved?.submission?.payload === "string" && typeof saved?.submission?.key === "string" &&
              saved.submission.key.length <= 128) submission.current = saved.submission;
          changed.current = true;
          setStorageState("restored");
        } else {
          sessionStorage.removeItem(storageKey);
          setStorageState("ready");
        }
      } else setStorageState("ready");
      storageReady.current = true;
    } catch {
      storageReady.current = false;
      setStorageState("unavailable");
    }
  // This form is keyed by member/org/network/session; never load a different member's draft.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  function persist(next: Draft) {
    if (!storageReady.current) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({ draft: next, submission: submission.current }));
      setStorageState("saved");
    } catch {
      storageReady.current = false;
      setStorageState("unavailable");
    }
  }

  useEffect(() => {
    function beforeUnload(event: BeforeUnloadEvent) {
      if (changed.current && !storageReady.current) {
        event.preventDefault();
        event.returnValue = true;
      }
    }
    // Next Link navigation normally preserves the draft; if storage is blocked,
    // warn on a deliberate navigation away instead of silently discarding it.
    function beforeLink(event: MouseEvent) {
      if (storageReady.current || !changed.current || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (link && (!link.target || link.target === "_self") && new URL(link.href, location.href).pathname !== location.pathname &&
          !window.confirm("This browser cannot save the draft. Leave this request and lose your changes?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", beforeLink, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", beforeLink, true);
    };
  }, []);

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    const next = { ...draftRef.current, [key]: value };
    draftRef.current = next;
    changed.current = true;
    setDraft(next);
    setFieldErrors((errors) => ({ ...errors, [key === "eligibleMakerIds" ? "makers" : key]: "" }));
    persist(next);
  }

  function discardDraft() {
    const reset = initialRfqDraft(makers);
    try {
      sessionStorage.removeItem(storageKey);
      if (storageReady.current) setStorageState("ready");
    } catch { storageReady.current = false; setStorageState("unavailable"); }
    changed.current = false;
    submission.current = null;
    draftRef.current = reset;
    setDraft(reset);
    setFieldErrors({});
    setError(null);
  }

  const sellAsset = assets.find((a) => a.id === draft.sellAssetId);
  const feePreview = /^\d+(\.\d{1,7})?$/.test(draft.minReceive) && /^\d+$/.test(draft.feeBps) && Number(draft.feeBps) <= 500
    ? (() => {
        try {
          const units = parseAmount(draft.minReceive);
          return formatUnits((units * BigInt(draft.feeBps)) / 10000n);
        } catch {
          return "—";
        }
      })()
    : "—";
  const netPreview = feePreview !== "—"
    ? (() => {
        try {
          const units = parseAmount(draft.minReceive);
          return formatUnits(units - ((units * BigInt(draft.feeBps)) / 10000n));
        } catch { return "—"; }
      })()
    : "—";
  const totalLockSeconds = [draft.commitWindowSeconds, draft.revealWindowSeconds, draft.graceWindowSeconds].every((value) => /^\d+$/.test(value) && Number.isSafeInteger(Number(value)))
    ? Number(draft.commitWindowSeconds) + Number(draft.revealWindowSeconds) + Number(draft.graceWindowSeconds) : null;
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
    const validated = validateRfqDraft(draft, assets, makers);
    setFieldErrors(validated.errors);
    if (!validated.ticket) {
      setError("Review the highlighted ticket fields before opening the RFQ.");
      return;
    }
    setReview(validated.ticket);
  }

  async function openRfq() {
    if (busy || !review || !sessionReady) return;
    const validated = validateRfqDraft(draft, assets, makers);
    if (!validated.ticket || JSON.stringify(validated.ticket) !== JSON.stringify(review)) {
      setReview(null);
      setFieldErrors(validated.errors);
      setError("These terms changed. Review the ticket again.");
      return;
    }
    const payload = JSON.stringify(review);
    if (submission.current?.payload !== payload) submission.current = { payload, key: newSubmissionKey() };
    persist(draft);
    setBusy(true);
    try {
      const res = await fetch("/api/rfqs", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": submission.current.key, "x-sealquote-actor": actorId },
        body: payload,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "Failed to create RFQ");
      discardDraft();
      setReview(null);
      router.push(`/rfqs/${data.id}`);
    } catch (e) {
      setReview(null);
      setError(e instanceof Error ? e.message : "Failed to create RFQ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="sq-ticket-form" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-sm">
        <p role="status" className="text-[var(--muted)]">
          {storageState === "unavailable" ? "Draft storage unavailable. Leaving or refreshing may lose your changes."
            : storageState === "restored" ? "Your draft was restored for this demo member."
            : storageState === "saved" ? "Draft saved in this browser tab." : "Drafts stay in this browser tab, scoped to this demo member."}
        </p>
        {(storageState === "saved" || storageState === "restored" || storageState === "unavailable") && <Button type="button" variant="ghost" onClick={discardDraft}>Discard draft</Button>}
      </div>
      <div className="sq-ticket-layout">
        <div className="sq-ticket-sections">
          <Card title="01 · Pair and size" className="sq-ticket-card">
            <div className="sq-ticket-fields">
              <Field label="Sell asset (locked by taker)" hint="The money you want to sell. The list shows how much you have available." error={fieldErrors.sellAssetId}>
                <Select value={draft.sellAssetId} onChange={(e) => set("sellAssetId", e.target.value)}>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {assetLabel(a.id)} — available {formatUnits(a.balance)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Buy asset" hint="The money you want to receive. It must be different from the money you sell." error={fieldErrors.buyAssetId}>
                <Select value={draft.buyAssetId} onChange={(e) => set("buyAssetId", e.target.value)}>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {assetLabel(a.id)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Exact sell quantity" hint={sellAsset ? `Amount of ${assetLabel(sellAsset.id)} to sell, in normal units (for example, 1000 means 1,000 ${assetLabel(sellAsset.id)}). Minimum 0.0000001; maximum right now ${formatUnits(maxSellUnits(sellAsset.balance, sellAsset.riskRemaining))} ${assetLabel(sellAsset.id)}. ${sellAsset.riskRemaining != null ? "This maximum is the smaller of your available balance and your remaining limit. " : ""}Up to 7 decimal places; no commas. This amount is fixed once you open the request.` : "Choose the asset you want to sell first."} error={fieldErrors.sellAmount}>
                <Input inputMode="decimal" value={draft.sellAmount} onChange={(e) => set("sellAmount", e.target.value)} />
              </Field>
              <Field label="Minimum receive (gross quote)" hint={`Total ${assetLabel(draft.buyAssetId)} you want for the whole amount you sell, before the fee. Offers below this are refused, and the fee is taken from the winning offer. Minimum 0.0000001, up to 7 decimal places; no commas.`} error={fieldErrors.minReceive}>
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
              <p className="mt-4 text-sm text-[var(--muted)]">Choose between 1 and 10 dealers for each request.</p>
            </fieldset>
          </Card>

          <Card title="03 · Windows, collateral and penalties" className="sq-ticket-card">
            <div className="sq-ticket-field-group"><h3>Time windows</h3><div className="sq-ticket-fields">
              <Field label="Commit window (s)" hint="30–3600 whole seconds. The default is 5 minutes, so one person can switch between dealers." error={fieldErrors.commitWindowSeconds}>
                <Input type="number" min={30} max={3600} value={draft.commitWindowSeconds} onChange={(e) => set("commitWindowSeconds", e.target.value)} />
              </Field>
              <Field label="Reveal window (s)" hint="30–3600 whole seconds. This starts after bidding closes, and dealers show their offers during this time." error={fieldErrors.revealWindowSeconds}>
                <Input type="number" min={30} max={3600} value={draft.revealWindowSeconds} onChange={(e) => set("revealWindowSeconds", e.target.value)} />
              </Field>
              <Field label="Grace window (s)" hint="10–3600 whole seconds. Time after dealers finish showing offers to choose the winner and complete the trade." error={fieldErrors.graceWindowSeconds}>
                <Input type="number" min={10} max={3600} value={draft.graceWindowSeconds} onChange={(e) => set("graceWindowSeconds", e.target.value)} />
              </Field>
              </div></div>
              <div className="sq-ticket-field-group"><h3>Collateral and penalties</h3><div className="sq-ticket-fields">
              <Field label="Maker collateral" hint={`Deposit each dealer locks when sending an offer, in ${assetLabel(draft.makerCollateralAssetId)}. Minimum 0.0000001, up to 7 decimal places; no commas.`} error={fieldErrors.makerCollateral}>
                <Input inputMode="decimal" value={draft.makerCollateral} onChange={(e) => set("makerCollateral", e.target.value)} />
              </Field>
              <Field label="Collateral asset" hint="The money each dealer uses for their deposit." error={fieldErrors.makerCollateralAssetId}>
                <Select value={draft.makerCollateralAssetId} onChange={(e) => set("makerCollateralAssetId", e.target.value)}>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {assetLabel(a.id)}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Non-reveal penalty (bps)" error={fieldErrors.nonRevealPenaltyBps} hint="0–5000 whole numbers. Share of the deposit lost if a dealer does not show a valid offer. 100 bps = 1%.">
                <Input type="number" min={0} max={5000} value={draft.nonRevealPenaltyBps} onChange={(e) => set("nonRevealPenaltyBps", e.target.value)} />
              </Field>
              <Field label="Winner default penalty (bps)" error={fieldErrors.winnerDefaultPenaltyBps} hint="0–5000 whole numbers. Share of the winner's deposit lost if the winning dealer fails to complete the trade. 100 bps = 1%.">
                <Input type="number" min={0} max={5000} value={draft.winnerDefaultPenaltyBps} onChange={(e) => set("winnerDefaultPenaltyBps", e.target.value)} />
              </Field>
              </div></div>
              <div className="sq-ticket-field-group"><h3>Execution fee</h3><div className="sq-ticket-fields">
              <Field label="Execution fee (bps)" error={fieldErrors.feeBps} hint="0–500 whole numbers. Fee taken from the winning offer. 100 bps = 1%, so 500 bps = 5%.">
                <Input type="number" min={0} max={500} value={draft.feeBps} onChange={(e) => set("feeBps", e.target.value)} />
              </Field>
            </div></div>
          </Card>

          <Card title="04 · Oracle risk guard" className="sq-ticket-card">
            <div className="sq-ticket-fields">
              <Field label="Max reference age (s)" hint="10–3600 whole seconds. The trade pauses if the reference price is older than this." error={fieldErrors.oracleMaxAgeSeconds}>
                <Input type="number" min={10} max={3600} value={draft.oracleMaxAgeSeconds} onChange={(e) => set("oracleMaxAgeSeconds", e.target.value)} />
              </Field>
              <Field label="Max deviation from reference (bps)" hint="1–5000 whole numbers. How far the winning offer after fees may differ from the reference price. 100 bps = 1%." error={fieldErrors.oracleMaxDeviationBps}>
                <Input type="number" min={1} max={5000} value={draft.oracleMaxDeviationBps} onChange={(e) => set("oracleMaxDeviationBps", e.target.value)} />
              </Field>
            </div>
            <p className="mt-2 text-[13px] text-[var(--muted)]">
              In local-sim the reference feed is a fixture price ({referencePrice}), not live market data. Settlement pauses if the feed goes stale or a quote deviates beyond the limit.
            </p>
          </Card>
        </div>

        <div className="sq-ticket-preview">
          <Card title="Review ticket">
            <p className="sq-kicker">Fixed sell quantity</p><p className="sq-ticket-preview-title num">{draft.sellAmount} {assetLabel(draft.sellAssetId)}</p><p className="mb-4 text-sm text-[var(--muted)]">Minimum gross receive {draft.minReceive} {assetLabel(draft.buyAssetId)} · {draft.eligibleMakerIds.length} makers</p>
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
                <dt className="text-[var(--muted)]">Net receive at minimum quote</dt>
                <dd className="num">{netPreview} {assetLabel(draft.buyAssetId)}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--muted)]">Reference receive estimate</dt>
                <dd className="num">
                  {referenceReceivePreview} {assetLabel(draft.buyAssetId)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--muted)]">Total lock duration</dt>
                <dd className="num">{totalLockSeconds === null ? "—" : `${totalLockSeconds}s`}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--muted)]">Taker available</dt>
                <dd className="num">{formatUnits(sellAsset?.balance ?? "0")} {assetLabel(draft.sellAssetId)}</dd>
              </div>
              {sellAsset?.risk ? (
                <>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--muted)]">Taker sell limit</dt>
                    <dd className="num">{displayRisk(sellAsset.risk, draft.sellAssetId).limit}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[var(--muted)]">Taker sell locked</dt>
                    <dd className="num">{displayRisk(sellAsset.risk, draft.sellAssetId).locked}</dd>
                  </div>
                </>
              ) : null}
              <div className="flex justify-between gap-2">
                <dt className="text-[var(--muted)]">Remaining exposure limit</dt>
                <dd className="num">{formatRiskAmount(sellAsset?.risk ? sellAsset.risk.remainingUnits : sellAsset?.riskRemaining, draft.sellAssetId, "No configured limit")}</dd>
              </div>
            </dl>
            <p className="mt-3 text-[13px] leading-[18px] text-[var(--muted)]">
              Opening freezes these terms and locks the taker sell asset. Deadlines start from the ledger clock, not the browser clock.
            </p>
          </Card>

          {error ? <Notice tone="negative">{error}</Notice> : null}
          <Button type="submit" variant="primary" loading={busy} disabled={storageState === "loading" || busy} className="w-full">
            Review RFQ
          </Button>
          <p className="text-[13px] leading-[18px] text-[var(--muted)]">
            This is an irreversible lock of the taker sell asset for the auction duration. Cancellation is only possible before the first commitment.
          </p>
        </div>
      </div>
      {review ? (
        <ConfirmDialog title="Open this sealed request?" description="Opening fixes these terms and locks the taker sell asset. Cancellation is only available before the first commitment." confirmLabel="Open RFQ and lock" onCancel={() => setReview(null)} onConfirm={openRfq} busy={busy} confirmDisabled={!sessionReady}>
          <dl className="space-y-2">
            {[
              ["Maximum sell lock", `${review.sellAmount} ${assetLabel(review.sellAssetId)}`],
              ["Minimum gross receive", `${review.minReceive} ${assetLabel(review.buyAssetId)}`],
              ["Eligible makers", review.eligibleMakerIds.map((id) => makers.find((maker) => maker.accountId === id)?.orgName ?? id).join(", ")],
              ["Maker collateral each", `${review.makerCollateral} ${assetLabel(review.makerCollateralAssetId)}`],
              ["Commit / reveal / grace", `${review.commitWindowSeconds}s / ${review.revealWindowSeconds}s / ${review.graceWindowSeconds}s`],
              ["Total windows", `${review.commitWindowSeconds + review.revealWindowSeconds + review.graceWindowSeconds}s`],
              ["Non-reveal penalty", `${review.nonRevealPenaltyBps} bps`],
              ["Winner default penalty", `${review.winnerDefaultPenaltyBps} bps`],
              ["Execution fee", `${review.feeBps} bps (fee at minimum quote: ${feePreview} ${assetLabel(review.buyAssetId)})`],
              ["Net receive at minimum quote", `${netPreview} ${assetLabel(review.buyAssetId)}`],
              ["Max reference age", `${review.oracleMaxAgeSeconds}s`],
              ["Max reference deviation", `${review.oracleMaxDeviationBps} bps`],
            ].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt>{label}</dt><dd className="num text-right">{value}</dd></div>)}
          </dl>
          <p className="mt-3 text-[var(--muted)]">Simulated funds in local-sim. The current network remains visible in the workspace header.</p>
          {!sessionReady && <p className="mt-3 text-[var(--muted)]">Activate this demo member from the workspace header before opening the RFQ.</p>}
        </ConfirmDialog>
      ) : null}
    </form>
  );
}
