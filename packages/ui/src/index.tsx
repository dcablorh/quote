"use client";

import { cloneElement, isValidElement, useId } from "react";
import type { ButtonHTMLAttributes, ComponentPropsWithRef, ReactNode, SelectHTMLAttributes } from "react";

type Tone = "neutral" | "positive" | "negative" | "warning" | "accent";

const toneClasses: Record<Tone, string> = {
  neutral: "border-[var(--border)] text-[var(--muted)] bg-[var(--surface-2)]",
  positive: "border-[color-mix(in_srgb,var(--positive)_45%,transparent)] text-[var(--positive)] bg-[color-mix(in_srgb,var(--positive)_12%,transparent)]",
  negative: "border-[color-mix(in_srgb,var(--negative)_45%,transparent)] text-[var(--negative)] bg-[color-mix(in_srgb,var(--negative)_12%,transparent)]",
  warning: "border-[color-mix(in_srgb,var(--warning)_45%,transparent)] text-[var(--warning)] bg-[color-mix(in_srgb,var(--warning)_12%,transparent)]",
  accent: "border-[color-mix(in_srgb,var(--accent)_45%,transparent)] text-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)]",
};

export function Card({ children, className = "", title, action }: { children: ReactNode; className?: string; title?: string; action?: ReactNode }) {
  return (
    <section
      className={`paper-panel rounded-xl border border-[var(--border)] bg-[var(--surface)] ${className}`}
      aria-label={title}
    >
      {title ? (
        <header className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
          <h2 className="text-base font-semibold leading-6">{title}</h2>
          {action}
        </header>
      ) : null}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-[7px] border px-2 py-0.5 text-[13px] font-medium leading-[18px] ${toneClasses[tone]}`}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const tone: Tone =
    status === "settled" || status === "revealed" || status === "closed" ? "positive"
    : status === "invalid_reveal" || status === "defaulted" || status === "refundable" ? "negative"
    : status === "finalized" || status === "not_revealed" ? "warning"
    : status === "open" || status === "committed" ? "accent"
    : "neutral";
  return <Badge tone={tone}>{status.replace(/_/g, " ")}</Badge>;
}

export function Button({
  children,
  variant = "secondary",
  loading = false,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost"; loading?: boolean }) {
  const styles = {
    primary: "bg-[var(--primary)] text-[var(--primary-ink)] border-transparent hover:opacity-90",
    secondary: "bg-[var(--surface-2)] text-[var(--ink)] border-[var(--border)] hover:border-[var(--accent)]",
    danger: "bg-transparent text-[var(--negative)] border-[color-mix(in_srgb,var(--negative)_50%,transparent)] hover:bg-[color-mix(in_srgb,var(--negative)_10%,transparent)]",
    ghost: "bg-transparent text-[var(--muted)] border-transparent hover:text-[var(--ink)]",
  }[variant];
  return (
    <button
      {...rest}
      type={rest.type ?? "button"}
      aria-busy={loading || undefined}
      disabled={rest.disabled || loading}
      className={`tap-target inline-flex items-center justify-center gap-2 rounded-[10px] border px-4 py-2 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
    >
      {loading ? <span aria-hidden className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" /> : null}
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactNode;
}) {
  const descriptionId=useId();
  const control=isValidElement<{ "aria-invalid"?:boolean; "aria-describedby"?:string }>(children)?cloneElement(children,{"aria-invalid":error?true:undefined,"aria-describedby":hint||error?descriptionId:undefined}):children;
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-medium leading-[18px] text-[var(--muted)]">{label}</span>
      {control}
      {hint && !error ? <span id={descriptionId} className="mt-1 block text-[13px] leading-[18px] text-[var(--muted)]">{hint}</span> : null}
      {error ? (
        <span id={descriptionId} role="alert" className="mt-1 block text-[13px] leading-[18px] text-[var(--negative)]">
          {error}
        </span>
      ) : null}
    </label>
  );
}

const controlClass =
  "tap-target w-full rounded-[10px] border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--focus)] focus:outline-none aria-invalid:border-[var(--negative)]";

export function Input(props: ComponentPropsWithRef<"input">) {
  return <input {...props} className={`${controlClass} ${props.className ?? ""}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${controlClass} ${props.className ?? ""}`} />;
}

export function Notice({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  const border = {
    neutral: "border-[var(--border)]",
    positive: "border-[color-mix(in_srgb,var(--positive)_50%,transparent)]",
    negative: "border-[color-mix(in_srgb,var(--negative)_50%,transparent)]",
    warning: "border-[color-mix(in_srgb,var(--warning)_50%,transparent)]",
    accent: "border-[color-mix(in_srgb,var(--accent)_50%,transparent)]",
  }[tone];
  return (
    <div role={tone === "negative" ? "alert" : "status"} className={`rounded-lg border ${border} bg-[var(--surface-2)] px-3 py-2 text-[13px] leading-[18px]`}>
      {children}
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-[var(--border)] p-6">
      <p className="text-base font-medium">{title}</p>
      <p className="max-w-prose text-sm text-[var(--muted)]">{description}</p>
      {action}
    </div>
  );
}

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-lg bg-[var(--surface-2)]" />
      ))}
    </div>
  );
}

export function Mono({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`mono text-[13px] leading-[18px] ${className}`}>{children}</span>;
}

export function DataRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-[13px] leading-[18px] text-[var(--muted)]">{label}</dt>
      <dd className="num text-right text-sm">{children}</dd>
    </div>
  );
}

export interface TimelineStep {
  key: string;
  label: string;
  deadline?: number;
  active: boolean;
  done: boolean;
}

export function PhaseTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-3" aria-label="Auction phases">
      {steps.map((s, i) => (
        <li
          key={s.key}
          className={`rounded-lg border p-3 ${
            s.active
              ? "border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_10%,transparent)]"
              : "border-[var(--border)] bg-[var(--surface-2)]"
          }`}
          aria-current={s.active ? "step" : undefined}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold leading-[18px]">
              {i + 1}. {s.label}
            </span>
            {s.done ? <Badge tone="positive">done</Badge> : s.active ? <Badge tone="accent">active</Badge> : null}
          </div>
          {s.deadline ? (
            <p className="mono mt-1 text-[13px] leading-[18px] text-[var(--muted)]">
              {new Date(s.deadline * 1000).toISOString().replace("T", " ").slice(0, 19)} UTC
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

export function formatUtc(seconds: number | null | undefined): string {
  if (!seconds) return "—";
  return new Date(seconds * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}
