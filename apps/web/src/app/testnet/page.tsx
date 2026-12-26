import Link from "next/link";
import { Card } from "@sealquote/ui";
import { TestnetConsole } from "@/components/TestnetConsole";
import { LATEST_TESTNET_CONTRACT_ID } from "@sealquote/stellar";

export const dynamic = "force-dynamic";

export default function TestnetPage() {
  const contractId = process.env.SEALQUOTE_TESTNET_CONTRACT_ID || LATEST_TESTNET_CONTRACT_ID;
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-[var(--accent)]">Stellar Testnet</p>
        <h1 className="text-[32px] font-semibold leading-10">Auction console</h1>
        <p className="max-w-2xl text-[var(--muted)]">Open an RFQ with a treasury wallet, commit and reveal with three maker wallets, then settle using the winning wallet and an authenticated reference price.</p>
      </header>
      {contractId ? <TestnetConsole contractId={contractId} /> : (
        <Card title="Awaiting a Testnet contract">
          <p className="mb-4 text-[var(--muted)]">This workspace needs a deployed SealQuote contract before it can prepare wallet transactions.</p>
          <Link href="/terminal" className="tap-target inline-flex items-center font-semibold text-[var(--accent)]">Open the local simulation</Link>
        </Card>
      )}
    </div>
  );
}
