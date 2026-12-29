"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { computeCommitment, generateSaltHex, parseSalt, parseAmount } from "@sealquote/domain";
import { Badge, Button, Card, EmptyState, Field, Input, Notice, StatusBadge } from "@sealquote/ui";
import { assetLabel, countdown, formatUnits, shortHash, utc } from "@/lib/format";
import type { RfqDetail } from "@/lib/types";

import { isRecordedReceipt, storageKey, submitWithReceipt, validMakerAmount, type LocalReceipt } from "@/lib/maker-receipt";

function saveBackup(receipt:LocalReceipt){
  const url=URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)],{type:"application/json"}));
  const link=document.createElement("a");link.href=url;link.download=`sealquote-receipt-${receipt.rfqId}.json`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function MakerConsole({ rfqs, accountId, makerName, networkId, contractId }: { rfqs: RfqDetail[]; accountId: string; makerName: string; networkId: string; contractId: string }) {
  const router = useRouter();
  const [receipts, setReceipts] = useState<Record<string, LocalReceipt>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const found: Record<string, LocalReceipt> = {};
    for (const r of rfqs) {
      try {
        const raw = window.localStorage.getItem(storageKey(r.id, accountId));
        if (raw) found[r.id] = JSON.parse(raw) as LocalReceipt;
      } catch {
        // ignore corrupted local receipt
      }
    }
    setReceipts(found);
    setLoaded(true);
  }, [rfqs, accountId]);

  if (!loaded) {
    return (
      <Card title="Loading local commitments">
        <p className="text-sm text-[var(--muted)]">Reading saved receipts from this browser…</p>
      </Card>
    );
  }

  const openForAction = rfqs.filter((r) => r.actions.canCommit || r.actions.canReveal);
  const past = rfqs.filter((r) => !r.actions.canCommit && !r.actions.canReveal);

  return (
    <div className="space-y-4">
      {error ? <Notice tone="negative">{error}</Notice> : null}
      <Notice tone="warning">
        <strong>Salt backup warning.</strong> Your salt is generated and stored only in this browser (localStorage). SealQuote never receives it until you reveal.
        If you clear browser storage or switch devices without a backup, your bid cannot be revealed and the non-reveal penalty applies. Download a backup below.
      </Notice>

      <Card title={`Action required (${openForAction.length})`}>
        {openForAction.length === 0 ? (
          <EmptyState title="Nothing to commit or reveal" description="Eligible RFQs appear here during their commit or reveal windows." />
        ) : (
          <div className="space-y-4">
            {openForAction.map((rfq) => (
              <MakerRfqCard
                key={rfq.id}
                rfq={rfq}
                accountId={accountId}
                networkId={networkId}
                contractId={contractId}
                receipt={receipts[rfq.id]}
                busy={busy}
                setBusy={setBusy}
                setError={setError}
                onReceipt={(receipt) => {
                  setReceipts((prev) => ({ ...prev, [rfq.id]: receipt }));
                }}
                onDone={() => router.refresh()}
              />
            ))}
          </div>
        )}
      </Card>

      <Card title={`Eligible RFQ history (${past.length})`}>
        {past.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No past RFQs yet.</p>
        ) : (
          <ul className="space-y-2">
            {past.map((rfq) => {
              const mine = rfq.commits.find((c) => c.makerId === accountId);
              return (
                <li key={rfq.id}>
                  <div className="rounded-lg border border-[var(--border)] p-3 hover:border-[var(--accent)]"><Link href={`/rfqs/${rfq.id}`} className="block">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="mono text-sm font-semibold">
                        {assetLabel(rfq.sellAssetId)} → {assetLabel(rfq.buyAssetId)} · {formatUnits(rfq.sellAmount)}
                      </span>
                      <span className="flex items-center gap-2">
                        {mine ? <StatusBadge status={mine.status} /> : <Badge tone="neutral">not committed</Badge>}
                        <StatusBadge status={rfq.status} />
                      </span>
                    </div>
                    <p className="mono mt-1 text-[13px] text-[var(--muted)]">
                      {rfq.id} · {mine?.status === "revealed" ? `revealed ${formatUnits(mine.receiveAmount)}` : "—"}
                    </p>
                  </Link>
                  {receipts[rfq.id] && mine?.status==="committed"?<div className="mt-3 flex flex-wrap items-center gap-2"><Button type="button" onClick={()=>saveBackup(receipts[rfq.id])}>Download backup</Button><span className="text-[12px] text-[var(--muted)]">Keep the salt private until reveal.</span></div>:null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <p className="text-[13px] text-[var(--muted)]">Acting as {makerName} on {networkId}.</p>
    </div>
  );
}

function MakerRfqCard({
  rfq,
  accountId,
  networkId,
  contractId,
  receipt,
  busy,
  setBusy,
  setError,
  onReceipt,
  onDone,
}: {
  rfq: RfqDetail;
  accountId: string;
  networkId: string;
  contractId: string;
  receipt?: LocalReceipt;
  busy: string | null;
  setBusy: (v: string | null) => void;
  setError: (v: string | null) => void;
  onReceipt: (r: LocalReceipt) => void;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(receipt?.receiveAmount ?? "");
  const [saltInput, setSaltInput] = useState("");
  const [showSalt, setShowSalt] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const mine = rfq.commits.find((c) => c.makerId === accountId);
  const deadline = rfq.phase === "COMMIT" ? rfq.commitEndsAt : rfq.revealEndsAt;

  const saltForReveal = receipt?.salt ?? saltInput;
  const amountForReveal = receipt?.receiveAmount ?? amount;
  const amountForCommit = receipt?.receiveAmount ?? amount;
  const validCommitAmount = useMemo(() => validMakerAmount(amountForCommit), [amountForCommit]);

  function downloadBackup() {if(receipt) saveBackup(receipt);}

  async function doCommit() {
    setLocalError(null);
    setError(null);
    if (!validCommitAmount) {
      setLocalError("Enter an amount greater than zero, with up to 7 decimal places and no commas.");
      return;
    }
    try {
      const salt = receipt?.salt ?? generateSaltHex();
      const units = parseAmount(amountForCommit);
      const commitment = computeCommitment({
        networkId: rfq.network,
        contractId: rfq.contractId,
        rfqId: rfq.id,
        maker: accountId,
        sellAssetId: rfq.sellAssetId,
        buyAssetId: rfq.buyAssetId,
        sellAmount: BigInt(rfq.sellAmount),
        receiveAmount: units,
        salt: parseSalt(salt),
      });
      const commitmentStr = "0x" + commitment.toString(16).padStart(64, "0");
      if (receipt && (receipt.rfqId !== rfq.id || receipt.makerId !== accountId || receipt.commitment !== commitmentStr)) {
        throw new Error("The saved private receipt does not match this request. No commit was sent.");
      }
      const nextReceipt = receipt ?? { rfqId: rfq.id, makerId: accountId, salt, receiveAmount: amountForCommit, commitment: commitmentStr, createdAt: Math.floor(Date.now() / 1000) };
      setBusy(`commit-${rfq.id}`);
      const persistAndSubmit = () => submitWithReceipt(window.localStorage, nextReceipt, async () => {
        const res = await fetch(`/api/rfqs/${rfq.id}/commit`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-sealquote-account": accountId },
          body: JSON.stringify({ commitment: commitmentStr, receiptRef: `receipt:${rfq.id}:${accountId}` }),
        });
        const data = await res.json();
        if (res.status === 409) {
          const check = await fetch(`/api/rfqs/${rfq.id}`, { cache: "no-store" });
          if (check.ok && isRecordedReceipt(nextReceipt, await check.json())) return;
        }
        if (!res.ok) throw new Error(data?.error?.message ?? "commit failed");
      }, () => onReceipt(nextReceipt));
      const receiptLock = storageKey(rfq.id, accountId);
      if (navigator.locks) await navigator.locks.request(receiptLock, persistAndSubmit);
      else await persistAndSubmit();
      onDone();
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "commit failed");
    } finally {
      setBusy(null);
    }
  }

  async function doReveal() {
    setLocalError(null);
    setError(null);
    if (!/^\d+(\.\d{1,7})?$/.test(amountForReveal)) {
      setLocalError("Enter the receive amount you committed.");
      return;
    }
    if (!/^0x[0-9a-fA-F]{1,62}$/.test(saltForReveal)) {
      setLocalError("Salt is missing or malformed. Paste your backed-up salt.");
      return;
    }
    setBusy(`reveal-${rfq.id}`);
    try {
      const res = await fetch(`/api/rfqs/${rfq.id}/reveal`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-sealquote-account": accountId },
        body: JSON.stringify({ receiveAmount: amountForReveal, salt: saltForReveal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "reveal failed");
      onDone();
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "reveal failed");
    } finally {
      setBusy(null);
    }
  }

  const deriving = useMemo(() => {
    if (!receipt) return null;
    try {
      return computeCommitment({
        networkId,
        contractId,
        rfqId: rfq.id,
        maker: accountId,
        sellAssetId: rfq.sellAssetId,
        buyAssetId: rfq.buyAssetId,
        sellAmount: BigInt(rfq.sellAmount),
        receiveAmount: toUnits(receipt.receiveAmount),
        salt: parseSalt(receipt.salt),
      }).toString(16);
    } catch {
      return null;
    }
  }, [receipt, networkId, contractId, rfq, accountId]);

  return (
    <article className="sq-maker-card rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="sq-maker-pair mono text-base font-semibold">
            {assetLabel(rfq.sellAssetId)} → {assetLabel(rfq.buyAssetId)} · {formatUnits(rfq.sellAmount)}
          </h3>
          <p className="mono text-[13px] text-[var(--muted)]">
            {rfq.id} · min receive {formatUnits(rfq.minReceive)} {assetLabel(rfq.buyAssetId)} · fee {rfq.feeBps} bps
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="accent">{rfq.phase==="COMMIT"?"Ready to commit":rfq.phase==="REVEAL"?"Ready to reveal":rfq.phase}</Badge>
          {mine ? <StatusBadge status={mine.status} /> : null}
        </div>
      </header>
      <p className="mono mt-2 text-[13px] text-[var(--muted)]">
        Deadline {utc(deadline)} ({countdown(deadline, rfq.now)}) · collateral {formatUnits(rfq.makerCollateral)} {assetLabel(rfq.makerCollateralAssetId)}
      </p>

      {rfq.actions.canCommit ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <Field label={`Receive amount (${assetLabel(rfq.buyAssetId)})`} hint={`Total ${assetLabel(rfq.buyAssetId)} you will give for ${formatUnits(rfq.sellAmount)} ${assetLabel(rfq.sellAssetId)}, before the fee. Minimum required by this request: ${formatUnits(rfq.minReceive)} ${assetLabel(rfq.buyAssetId)}. Up to 7 decimal places; no commas.`} error={localError}>
            <Input inputMode="decimal" value={amountForCommit} onChange={(e) => setAmount(e.target.value)} disabled={Boolean(receipt)} placeholder="e.g. 1002.5" />
          </Field>
          <Button variant="primary" onClick={doCommit} loading={busy === `commit-${rfq.id}`} disabled={busy !== null || !validCommitAmount}>
            {receipt ? "Retry saved commitment" : "Generate salt & commit"}
          </Button>
          {receipt && <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><Button variant="secondary" onClick={downloadBackup}>Download private backup</Button><span className="text-[13px] text-[var(--muted)]">Your quote and salt are saved before submission. If the result was uncertain, refresh or retry only this exact commitment.</span></div>}
        </div>
      ) : null}

      {rfq.actions.canReveal ? (
        <div className="mt-3 space-y-3">
          {!receipt ? (
            <Notice tone="warning">
              No local receipt found for this RFQ on this browser. Paste your backed-up salt and amount to reveal. Without it the commitment cannot be reproduced.
            </Notice>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={`Receive amount (${assetLabel(rfq.buyAssetId)})`}>
              <Input inputMode="decimal" value={amountForReveal} onChange={(e) => setAmount(e.target.value)} disabled={Boolean(receipt)} />
            </Field>
            <Field label="Salt" hint={receipt ? "Loaded from local receipt." : "0x-prefixed hex salt from your backup."}>
              {receipt ? (
                <Input type={showSalt ? "text" : "password"} value={receipt.salt} readOnly aria-label="Local salt (hidden)" />
              ) : (
                <Input value={saltInput} onChange={(e) => setSaltInput(e.target.value.trim())} placeholder="0x…" />
              )}
            </Field>
          </div>
          {receipt ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={() => setShowSalt((v) => !v)}>
                {showSalt ? "Hide salt" : "Show salt"}
              </Button>
              <Button variant="secondary" onClick={downloadBackup}>
                Download backup
              </Button>
              <Button
                variant="ghost"
                onClick={() => navigator.clipboard?.writeText(receipt.salt)}
                aria-label="Copy salt"
              >
                Copy salt
              </Button>
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" onClick={doReveal} loading={busy === `reveal-${rfq.id}`} disabled={busy !== null}>
              Reveal quote
            </Button>
            <span className="mono text-[13px] text-[var(--muted)]">
              commitment {shortHash(mine?.commitment, 10, 6)}
              {receipt && deriving && mine?.commitment && "0x" + deriving.padStart(64, "0") === mine.commitment ? " · local receipt matches commitment" : ""}
            </span>
          </div>
          <p className="text-[13px] leading-[18px] text-[var(--muted)]">
            Revealing publishes your price and salt on the ledger. Quotes become public after reveal. Reveal is only accepted inside the ledger reveal window.
          </p>
        </div>
      ) : null}

      {!rfq.actions.canCommit && !rfq.actions.canReveal ? (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--muted)]">
          <span>
            {mine ? `Commitment ${shortHash(mine.commitment, 10, 6)} · status ${mine.status}` : "Not eligible to act in the current phase."}
          </span>
          <Link href={`/rfqs/${rfq.id}`} className="text-[var(--accent)] underline">
            View ledger details
          </Link>
        </div>
      ) : null}
    </article>
  );
}

function toUnits(amount: string): bigint {
  const [whole, frac = ""] = amount.split(".");
  return BigInt(whole + frac.padEnd(7, "0").slice(0, 7));
}
