"use client";

import { useState } from "react";

const phases = [
  { label: "Sealed quotes", values: ["Commitment sealed", "Commitment sealed", "Commitment sealed"] },
  { label: "Revealed quotes", values: ["22,850 EURC", "22,920 EURC", "Invalid reveal"] },
  { label: "Settlement", values: ["Collateral returned", "Winner · 22,920 EURC", "Penalty applied"] },
];

const papers = [
  "border-[var(--artifact-blue-edge)] bg-[var(--artifact-blue)]",
  "border-[var(--artifact-lilac-edge)] bg-[var(--artifact-lilac)]",
  "border-[var(--artifact-warm-edge)] bg-[var(--artifact-warm)]",
];

export function AuctionPreview() {
  const [phase, setPhase] = useState(0);

  return (
    <div className="rounded-2xl border border-[var(--artifact-warm-edge)] bg-[var(--artifact-warm)] p-3 sm:p-6">
      <div className="grid gap-3 sm:grid-cols-[1.35fr_1fr] sm:gap-4">
        <div className="auction-preview overflow-hidden rounded-2xl border border-[var(--border)]">
          <header className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4 sm:px-6">
            <h2 id="example-title" className="font-semibold">Example RFQ</h2>
            <span className="text-xs text-[var(--muted)]">Illustrative</span>
          </header>
          <dl className="grid gap-px bg-[var(--border)] min-[420px]:grid-cols-2">
            <div className="bg-[var(--surface)] px-5 py-5 sm:px-6"><dt className="text-sm text-[var(--muted)]">Sell amount</dt><dd className="mono mt-1 text-lg sm:text-xl">25,000 USDC</dd></div>
            <div className="bg-[var(--surface)] px-5 py-5 sm:px-6"><dt className="text-sm text-[var(--muted)]">Minimum receive</dt><dd className="mono mt-1 text-lg sm:text-xl">22,800 EURC</dd></div>
          </dl>
        </div>
        <ul className="grid gap-2" aria-label="Example maker quotes" aria-live="polite">
          {phases[phase].values.map((value, index) => (
            <li key={index} className={`paper-panel flex min-h-11 items-center justify-between gap-3 rounded-xl border px-4 py-2 text-sm transition-colors duration-150 ${papers[index]}`}>
              <span className="font-semibold">Maker {["A", "B", "C"][index]}</span>
              <span className="mono text-right text-xs text-[var(--muted)]">{value}</span>
            </li>
          ))}
        </ul>
      </div>
      <div role="group" aria-label="Preview auction phase" className="mt-4 flex flex-wrap gap-2">
        {phases.map(({ label }, index) => (
          <button key={label} type="button" aria-pressed={phase === index} onClick={() => setPhase(index)}
            className={`min-h-11 rounded-md border px-3 text-sm font-medium transition-colors duration-150 ${phase === index
              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]"
              : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--focus)]"}`}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
