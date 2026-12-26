import Link from "next/link";
import { AuctionPreview } from "@/components/AuctionPreview";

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
          <AuctionPreview />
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
