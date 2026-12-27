"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Notice } from "@sealquote/ui";
import type { RfqDetail } from "@/lib/types";
import { ConfirmDialog } from "./ConfirmDialog";
import { assetLabel, formatUnits } from "@/lib/format";

const CONFIG: { key: string; label: string; confirm: string; variant: "primary" | "secondary" | "danger" }[] = [
  { key: "cancel", label: "Cancel RFQ", confirm: "Cancel this RFQ and release the taker escrow? This is irreversible.", variant: "danger" },
  { key: "finalize", label: "Finalize auction", confirm: "Finalize the auction now? The winner is selected from revealed bids and non-reveal penalties are applied.", variant: "primary" },
  { key: "settle", label: "Settle atomically", confirm: "Settle both legs now? The winner pays the buy asset and receives the escrowed sell asset in one atomic transaction.", variant: "primary" },
  { key: "expire", label: "Expire RFQ", confirm: "Expire this RFQ and return escrowed funds (non-reveal penalties apply)? This is irreversible.", variant: "secondary" },
  { key: "default", label: "Mark winner default", confirm: "Mark the winner as defaulted? The default penalty is taken from collateral and escrow is refunded.", variant: "danger" },
  { key: "refund", label: "Refund & close", confirm: "Release remaining escrow and close this RFQ? This is irreversible.", variant: "primary" },
];

export function RfqActions({ rfq }: { rfq: RfqDetail }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [review,setReview]=useState<string|null>(null);
  const flag: Record<string, boolean> = {
    cancel: rfq.actions.canCancel,
    finalize: rfq.actions.canFinalize,
    settle: rfq.actions.canSettle,
    expire: rfq.actions.canExpire,
    default: rfq.actions.canMarkDefault,
    refund: rfq.actions.canRefund,
  };
  const available = CONFIG.filter((c) => flag[c.key]);
  if (available.length === 0) return null;
  const reviewing=available.find(c=>c.key===review);

  async function run(cfg: (typeof CONFIG)[number]) {
    setBusy(cfg.key);
    setError(null);
    setOk(null);
    try {
      const res = await fetch(`/api/rfqs/${rfq.id}/${cfg.key}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(cfg.key === "cancel" ? { reason: "cancelled by requesting desk" } : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "action failed");
      setReview(null);
      setOk(`${cfg.label} completed.`);
      router.refresh();
    } catch (e) {
      setReview(null);
      setError(e instanceof Error ? e.message : "action failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {available.map((cfg) => (
          <Button key={cfg.key} variant={cfg.variant} onClick={() => setReview(cfg.key)} loading={busy === cfg.key} disabled={busy !== null}>
            {cfg.label}
          </Button>
        ))}
      </div>
      {ok ? <Notice tone="positive">{ok}</Notice> : null}
      {error ? <Notice tone="negative">{error}</Notice> : null}
      {reviewing?<ConfirmDialog title={reviewing.label} description={reviewing.confirm} confirmLabel={reviewing.label} onCancel={()=>setReview(null)} onConfirm={()=>run(reviewing)} busy={busy!==null} danger={reviewing.variant==="danger"}><p className="mono">{rfq.id}</p><p className="mt-2 font-semibold num">{formatUnits(rfq.sellAmount)} {assetLabel(rfq.sellAssetId)} → {assetLabel(rfq.buyAssetId)}</p><p className="mt-2">Network: {rfq.network}</p><p className="mono mt-1 text-[var(--muted)]">Contract {rfq.contractId}</p></ConfirmDialog>:null}
    </div>
  );
}
