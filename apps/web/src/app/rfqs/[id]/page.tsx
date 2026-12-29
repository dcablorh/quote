import { withRequestState } from "@/server/request-state";
import { WorkspaceHeading, WorkspaceLink } from "@/components/WorkspaceKit";
import Link from "next/link";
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
  try {
    const actor = requireActor(await pageActor());
    const detail = getRfqDetail(state, actor, id);
    content = <RfqDetailPanel rfq={detail} title="RFQ" />;
  } catch (e) {
    content = (
      <Notice tone="negative">
        {e instanceof Error ? e.message : "Unable to load this RFQ."}{" "}
        <Link href="/terminal" className="underline">
          Return to the terminal
        </Link>
      </Notice>
    );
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
