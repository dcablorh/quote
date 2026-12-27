import { WorkspaceHeading, MetricStrip, DecisionPanel, WorkspaceLink, SectionLabel } from "@/components/WorkspaceKit";
import Link from "next/link";
import { Card } from "@sealquote/ui";
import { TestnetConsole } from "@/components/TestnetConsole";
import { LATEST_TESTNET_CONTRACT_ID } from "@sealquote/stellar";

export const dynamic = "force-dynamic";

export default function TestnetPage() {
  const contractId = process.env.SEALQUOTE_TESTNET_CONTRACT_ID || LATEST_TESTNET_CONTRACT_ID;
  return (
    <div className="space-y-6">
      <WorkspaceHeading index="09" section="Protocol / Stellar Testnet" title="Auction console" description="Open an RFQ with a treasury wallet, commit and reveal with maker wallets, then settle using the winning wallet and an authenticated reference price. Wallet actions here use test funds." action={<WorkspaceLink href="/developers">Review protocol evidence</WorkspaceLink>}/><div className="sq-ticket-steps" aria-label="Testnet auction flow"><span><b>01</b> Connect wallet</span><span><b>02</b> Open / commit</span><span><b>03</b> Reveal</span><span><b>04</b> Verify ledger</span></div>
      {contractId ? <TestnetConsole contractId={contractId} /> : (
        <Card title="Awaiting a Testnet contract">
          <p className="mb-4 text-[var(--muted)]">This workspace needs a deployed SealQuote contract before it can prepare wallet transactions.</p>
          <Link href="/terminal" className="tap-target inline-flex items-center font-semibold text-[var(--accent)]">Open the local simulation</Link>
        </Card>
      )}
    </div>
  );
}
