"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Field, Input, Notice } from "@sealquote/ui";

interface Counterparty {
  id: string;
  name: string;
  address: string;
  status: string;
}

export function SettingsForms({ counterparties, canManage }: { counterparties: Counterparty[]; canManage: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "positive" | "negative"; text: string } | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy("add");
    setMsg(null);
    try {
      const res = await fetch("/api/counterparties", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, address }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "failed to add counterparty");
      setName("");
      setAddress("");
      setMsg({ tone: "positive", text: "Counterparty registered as pending approval." });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "negative", text: e instanceof Error ? e.message : "failed to add counterparty" });
    } finally {
      setBusy(null);
    }
  }

  async function approve(id: string) {
    setBusy(id);
    setMsg(null);
    try {
      const res = await fetch(`/api/counterparties/${id}/approve`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message ?? "approval failed");
      setMsg({ tone: "positive", text: "Counterparty approved." });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "negative", text: e instanceof Error ? e.message : "approval failed" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {counterparties.length === 0 ? (
          <li className="text-sm text-[var(--muted)]">No counterparties registered for your organization.</li>
        ) : (
          counterparties.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] p-3 text-sm">
              <div>
                <p className="font-medium">{c.name}</p>
                <p className="mono text-[13px] text-[var(--muted)]">{c.address}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={c.status === "approved" ? "positive" : "warning"}>{c.status}</Badge>
                {canManage && c.status !== "approved" ? (
                  <Button onClick={() => approve(c.id)} loading={busy === c.id} disabled={busy !== null}>
                    Approve
                  </Button>
                ) : null}
              </div>
            </li>
          ))
        )}
      </ul>

      {canManage ? (
        <form onSubmit={add} className="grid gap-3 border-t border-[var(--border)] pt-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <Field label="Counterparty name">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Atlas Markets" />
          </Field>
          <Field label="Stellar address / identifier">
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="G… or account identifier" />
          </Field>
          <Button type="submit" variant="primary" loading={busy === "add"} disabled={busy !== null}>
            Register counterparty
          </Button>
        </form>
      ) : (
        <p className="text-[13px] text-[var(--muted)]">Only admins can register and approve counterparties.</p>
      )}
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
    </div>
  );
}
