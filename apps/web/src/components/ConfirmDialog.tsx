"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "@sealquote/ui";

export function ConfirmDialog({
  title, description, children, onCancel, onConfirm, confirmLabel, busy = false, danger = false, confirmDisabled = false,
}: {
  title: string; description: string; children?: ReactNode; onCancel: () => void; onConfirm: () => void;
  confirmLabel: string; busy?: boolean; danger?: boolean; confirmDisabled?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog && !dialog.open) {
      dialog.showModal();
      cancel.current?.focus();
    }
    return () => {
      if (dialog?.open) dialog.close();
      // Restore focus after React removes the native dialog and its inert state.
      requestAnimationFrame(() => { if (trigger?.isConnected) trigger.focus(); });
    };
  }, []);
  return (
    <dialog ref={ref} className="sq-confirm-dialog" aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={(event) => { event.preventDefault(); if (!busy) onCancel(); }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
          "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
        )).filter((element) => !element.hidden && element.getClientRects().length > 0);
        const first = focusable[0];
        const last = focusable.at(-1);
        if (!first || !last) { event.preventDefault(); return; }
        const active = document.activeElement;
        if (event.shiftKey ? active === first || !event.currentTarget.contains(active) : active === last || !event.currentTarget.contains(active)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }}>
      <div className="sq-confirm-inner">
        <p className="sq-kicker">Review your action</p>
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId}>{description}</p>
        {children ? <div className="sq-confirm-details">{children}</div> : null}
        <div className="sq-confirm-actions">
          <button ref={cancel} type="button" className="sq-workspace-link sq-link-secondary tap-target" onClick={onCancel} disabled={busy}>Go back</button>
          <Button type="button" variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={busy} disabled={confirmDisabled || busy}>{confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  );
}
