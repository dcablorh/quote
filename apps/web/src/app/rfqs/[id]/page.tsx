import { withRequestState } from "@/server/request-state";
import { WorkspaceHeading, WorkspaceLink } from "@/components/WorkspaceKit";
import Link from "next/link";
import { DomainError } from "@sealquote/domain";
import { AccessNotice } from "@/components/AccessNotice";
import { Notice } from "@sealquote/ui";
import { AutoRefresh } from "@/components/AutoRefresh";
import { RfqDetailPanel } from "@/components/RfqDetailPanel";
import { pageActor } from "@/server/http";
import { getRfqDetail, requireActor } from "@/server/service";
import { loadViewState } from "@/server/store";

export const dynamic = "force-dynamic";

async function RfqPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const state = loadViewState();
  let content: React.ReactNode;
  const actor = await pageActor();
  try {
    const detail = getRfqDetail(state, requireActor(actor), id);
    content = <RfqDetailPanel rfq={detail} title="RFQ" />;
  } catch (e) {
    content = e instanceof DomainError && (e.code === "FORBIDDEN" || e.code === "NOT_FOUND")
      ? <AccessNotice page="request" role={actor?.role} />
      : <Notice tone="negative">This request couldn't be loaded right now. <Link href="/terminal" className="underline">Back to requests</Link></Notice>;
  }
  return (
    <div className="space-y-4">
      <AutoRefresh />
      <WorkspaceHeading index="01" section="Trading / Request detail" title="Request detail" description="Inspect the fixed terms, quote visibility, settlement status and ledger evidence for this request." action={<WorkspaceLink href="/terminal">Back to terminal</WorkspaceLink>} aside={<p className="sq-terminal-note"><strong>REQUEST ID</strong><span className="mono">{id}</span></p>}/>
      {content}
    </div>
  );
}

export default function RfqPageWithState(...args: Parameters<typeof RfqPage>) {
  return withRequestState(false, () => RfqPage(...args));
}
