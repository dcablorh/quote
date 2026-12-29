"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Notice } from "@sealquote/ui";

export function SimControls({ isLocalSim, offsetSeconds }: { isLocalSim: boolean; offsetSeconds: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isLocalSim) return null;

  async function advance(seconds: number) {
    setBusy(`advance-${seconds}`);
    setError(null);
    try {
      const res = await fetch("/api/sim/advance-clock", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ seconds }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "failed to advance clock");
      setMessage(`Ledger clock advanced by ${seconds}s (offset ${data.offsetSeconds}s).`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "failed to advance clock");
    } finally {
      setBusy(null);
    }
  }

  async function reset() {
    if (!window.confirm("Reset the local-sim ledger, balances and RFQs? This cannot be undone.")) return;
    setBusy("reset");
    setError(null);
    try {
      const res = await fetch("/api/sim/reset", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "reset failed");
      setMessage("Local-sim ledger reset.");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "reset failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-[13px] leading-[18px] text-[var(--muted)]">
        Local-sim ledger clock. Advancing time advances only this simulated ledger, not Stellar. Current offset: {offsetSeconds}s.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => advance(60)} loading={busy === "advance-60"} disabled={busy !== null}>
          +60s
        </Button>
        <Button onClick={() => advance(180)} loading={busy === "advance-180"} disabled={busy !== null}>
          +3m
        </Button>
        <Button onClick={() => advance(300)} loading={busy === "advance-300"} disabled={busy !== null}>
          +5m
        </Button>
        <Button variant="danger" onClick={reset} loading={busy === "reset"} disabled={busy !== null}>
          Reset demo
        </Button>
      </div>
      {message ? <Notice tone="positive">{message}</Notice> : null}
      {error ? <Notice tone="negative">{error}</Notice> : null}
    </div>
  );
}
