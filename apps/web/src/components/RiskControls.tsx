"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, Input, Notice, Select } from "@sealquote/ui";
import { assetLabel } from "@/lib/format";
import { formatRiskAmount, riskAmountInput } from "@/lib/risk-format";
import type { AssetOption } from "@/components/NewRfqForm";

export function RiskControls({
  assets,
  canManage,
  canSim,
  currentPrice,
  limits,
  orgId,
}: {
  assets: AssetOption[];
  canManage: boolean;
  canSim: boolean;
  currentPrice: string;
  limits: { orgId: string; assetId: string; limitBaseUnits: string }[];
  orgId: string;
}) {
  const router = useRouter();
  const [price, setPrice] = useState(currentPrice);
  const [assetId, setAssetId] = useState(assets[0]?.id ?? "native");
  const [maxExposure, setMaxExposure] = useState(() => riskAmountInput(limits.find((l) => l.assetId === assets[0]?.id)?.limitBaseUnits));
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "positive" | "negative"; text: string } | null>(null);

  if (!canManage && !canSim) return null;

  async function post(path: string, body: unknown, label: string) {
    setBusy(label);
    setMsg(null);
    try {
      const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "request failed");
      setMsg({ tone: "positive", text: "Saved. Ledger refreshed." });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "negative", text: e instanceof Error ? e.message : "request failed" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      {canSim ? (
        <div className="space-y-2">
          <p className="text-[13px] font-semibold">Local-sim oracle fixture</p>
          <p className="text-[13px] leading-[18px] text-[var(--muted)]">
            Sets the fixture reference price used by the simulation. It is labelled as a fixture and never presented as live market data.
          </p>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <Field label="Reference price (buy units per 1 sell unit)" hint="Sample price for the demo: how many units of the money received equal 1 unit sold. Enter more than 0, with up to 7 decimal places.">
              <Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
            </Field>
            <Button onClick={() => post("/api/risk/oracle", { price }, "oracle")} loading={busy === "oracle"} disabled={busy !== null}>
              Update fixture
            </Button>
          </div>
        </div>
      ) : null}

      {canManage ? (
        <div className="space-y-2">
          <p className="text-[13px] font-semibold">Exposure limit ({orgId})</p>
          <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
            <Field label="Asset">
              <Select value={assetId} onChange={(e) => { setAssetId(e.target.value); setMaxExposure(riskAmountInput(limits.find((l) => l.assetId === e.target.value)?.limitBaseUnits)); }}>
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {assetLabel(a.id)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Max taker sell exposure" hint={`Most ${assetLabel(assetId)} your organization can have locked across unfinished sales, in normal units. Minimum 0.0000001; use up to 7 decimal places and no commas.`}>
              <Input inputMode="decimal" value={maxExposure} onChange={(e) => setMaxExposure(e.target.value)} />
            </Field>
            <Button onClick={() => post("/api/risk/limit", { assetId, maxExposure }, "limit")} loading={busy === "limit"} disabled={busy !== null || !maxExposure.trim()}>
              Save limit
            </Button>
          </div>
          <p className="text-[13px] text-[var(--muted)]">
            Existing limits: {limits.length === 0 ? "none" : limits.map((l) => formatRiskAmount(l.limitBaseUnits, l.assetId)).join(" · ")}
          </p>
        </div>
      ) : null}

      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
    </div>
  );
}
