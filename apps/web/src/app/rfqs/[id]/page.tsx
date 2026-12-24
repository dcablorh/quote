import Link from "next/link";
import { Notice } from "@sealquote/ui";
import { AutoRefresh } from "@/components/AutoRefresh";
import { RfqDetailPanel } from "@/components/RfqDetailPanel";
import { pageActor } from "@/server/http";
import { getRfqDetail, requireActor } from "@/server/service";
import { loadState } from "@/server/store";

export const dynamic = "force-dynamic";

export default async function RfqPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const state = loadState();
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
      <p className="text-[13px] text-[var(--muted)]">
        <Link href="/terminal" className="underline">
          Terminal
        </Link>{" "}
        / {id}
      </p>
      {content}
    </div>
  );
}
