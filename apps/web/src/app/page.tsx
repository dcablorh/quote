import Link from "next/link";

const stages = [
  { title: "Open", detail: "The treasury sets the exact sell amount, minimum receive, eligible makers, and deadlines." },
  { title: "Commit", detail: "Makers lock collateral and submit a commitment. The quote and salt stay with each maker." },
  { title: "Reveal", detail: "Makers disclose their quotes after commit closes. The contract matches each quote to its commitment." },
  { title: "Settle", detail: "The best eligible net quote wins. Both asset transfers execute in a single transaction." },
];

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="border-b border-[var(--border)]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-5 px-5 py-3 sm:px-8">
          <Link href="/" className="flex min-h-11 items-center text-lg font-semibold">SealQuote</Link>
          <nav aria-label="Primary" className="flex items-center gap-4 text-sm sm:gap-6">
            <a href="#workflow" className="flex min-h-11 items-center text-[var(--muted)] hover:text-[var(--ink)]">How it works</a>
            <Link href="/developers" className="flex min-h-11 items-center text-[var(--muted)] hover:text-[var(--ink)]">Developers</Link>
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-[1280px] px-5 sm:px-8">
        <section className="mx-auto grid max-w-[1040px] justify-items-center gap-10 pb-10 pt-14 sm:pb-16 sm:pt-24">
          <div className="mx-auto max-w-[720px] text-center">
            <p className="mb-4 text-sm font-semibold text-[var(--warning)]">Fixed-size asset exchange on Stellar</p>
            <h1 className="mx-auto max-w-[16ch] text-[clamp(2.5rem,7vw,4rem)] font-bold leading-[1.05] tracking-[-0.035em]">Sealed bids for treasury FX</h1>
            <p className="mx-auto mt-5 max-w-[54ch] text-base leading-7 sm:text-lg text-[var(--muted)]">
              Request competing quotes, compare what your desk would receive after fees, and settle both legs together.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link href="/terminal" className="inline-flex min-h-11 items-center rounded-md bg-[var(--accent)] px-4 font-semibold text-[var(--accent-ink)]">Open simulator</Link>
              <Link href="/testnet" className="inline-flex min-h-11 items-center rounded-md border border-[var(--border)] px-4 font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)]">Testnet console <span aria-hidden="true" className="ml-2">→</span></Link>
            </div>
          </div>
        </section>
        <section aria-labelledby="example-title" className="mx-auto max-w-[1040px] pb-12 sm:pb-20">
          <div className="grid w-full gap-3 sm:grid-cols-[1.35fr_1fr] sm:gap-4">
            <div className="auction-preview overflow-hidden rounded-2xl border border-[var(--border)]">
              <header className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4 sm:px-6">
                <h2 id="example-title" className="font-semibold">Example RFQ</h2>
                <span className="rounded-md border border-[var(--artifact-warm-edge)] bg-[var(--artifact-warm)] px-2 py-1 text-xs text-[var(--warning)]">Illustrative</span>
              </header>
              <dl className="grid gap-px bg-[var(--border)] min-[420px]:grid-cols-2">
                <div className="bg-[var(--surface)] px-5 py-5 sm:px-6"><dt className="text-sm text-[var(--muted)]">Sell amount</dt><dd className="mono mt-1 text-lg sm:text-xl">25,000 USDC</dd></div>
                <div className="bg-[var(--surface)] px-5 py-5 sm:px-6"><dt className="text-sm text-[var(--muted)]">Minimum receive</dt><dd className="mono mt-1 text-lg sm:text-xl">22,800 EURC</dd></div>
              </dl>
            </div>
            <ul className="grid gap-2" aria-label="Example maker commitments">
              {[
                ["Maker A", "border-[var(--artifact-blue-edge)] bg-[var(--artifact-blue)]"],
                ["Maker B", "border-[var(--artifact-lilac-edge)] bg-[var(--artifact-lilac)]"],
                ["Maker C", "border-[var(--artifact-warm-edge)] bg-[var(--artifact-warm)]"],
              ].map(([maker, tone]) => (
                <li key={maker} className={`paper-panel flex min-h-11 items-center justify-between gap-3 rounded-xl border px-4 py-2 text-sm ${tone}`}>
                  <span className="font-semibold">{maker}</span><span className="mono text-xs text-[var(--muted)]">Commitment sealed</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
        <section id="workflow" aria-labelledby="workflow-title" className="border-t border-[var(--border)] py-10 sm:py-12">
          <h2 id="workflow-title" className="mb-6 text-[clamp(1.75rem,4vw,2.5rem)] font-bold tracking-[-0.025em]">From request to settlement</h2>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {stages.map(({ title, detail }) => (
              <li key={title} className="paper-panel rounded-2xl border border-[var(--border)] p-5">
                <h3 className="mb-2 font-semibold">{title}</h3>
                <p className="text-sm leading-6 text-[var(--muted)]">{detail}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </>
  );
}
