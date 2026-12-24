"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, Input, Notice } from "@sealquote/ui";

export function WebhookForm({ canManage }: { canManage: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "positive" | "negative"; text: string } | null>(null);
  if (!canManage) return <p className="text-[13px] text-[var(--muted)]">Only admins can register webhook endpoints.</p>;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/webhooks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, events: ["rfq.finalized", "rfq.settled", "rfq.refunded"] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "failed to register webhook");
      setUrl("");
      setMsg({ tone: "positive", text: "Webhook subscription saved. Delivery is not yet implemented in this build." });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "negative", text: e instanceof Error ? e.message : "failed to register webhook" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="HTTPS endpoint">
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com/webhooks/sealquote" />
      </Field>
      <Button type="submit" loading={busy} disabled={busy}>
        Register webhook
      </Button>
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
    </form>
  );
}
