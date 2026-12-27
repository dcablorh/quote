"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, Card, EmptyState, Input, Select, StatusBadge } from "@sealquote/ui";
import { assetLabel, countdown, formatUnits, utc } from "@/lib/format";
import type { RfqSummary } from "@/lib/types";

const filters = [
  ["all","All statuses"],["open","Open"],["finalized","Finalized"],["settled","Settled"],["other","Closed / other"],
] as const;
type Filter = (typeof filters)[number][0];

export function RfqBlotter({rfqs,selectedId,canCreate,now}:{rfqs:RfqSummary[];selectedId?:string;canCreate:boolean;now:number}){
 const [query,setQuery]=useState("");
 const [filter,setFilter]=useState<Filter>("all");
 const visible=useMemo(()=>rfqs.filter(r=>{
  const matches=filter==="all" || r.status===filter || (filter==="other"&&!["open","finalized","settled"].includes(r.status));
  const text=`${r.id} ${assetLabel(r.sellAssetId)} ${assetLabel(r.buyAssetId)} ${r.status}`.toLowerCase();
  return matches&&text.includes(query.toLowerCase().trim());
 }),[rfqs,query,filter]);
 return <Card title={`RFQ blotter (${rfqs.length})`}><div className="sq-blotter">
 {rfqs.length===0?<EmptyState title="No RFQs yet" description={canCreate?"Create your first sealed-bid request to invite makers.":"No requests are visible to your current role."} action={canCreate?<Link href="/rfqs/new" className="sq-workspace-link sq-link-primary">Create an RFQ</Link>:undefined}/>:<>
  <div className="sq-blotter-filters"><label className="sr-only" htmlFor="blotter-search">Search request book</label><Input id="blotter-search" type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Find pair or ID…"/><label className="sr-only" htmlFor="blotter-status">Filter request status</label><Select id="blotter-status" value={filter} onChange={event=>setFilter(event.target.value as Filter)}>{filters.map(([value,label])=><option key={value} value={value}>{label}</option>)}</Select><p className="text-[11px] text-[var(--muted)]" aria-live="polite">{visible.length} of {rfqs.length} requests</p></div>
  {visible.length===0?<EmptyState title="No matching requests" description="Try a different pair, request ID or status." action={<button type="button" className="sq-workspace-link sq-link-secondary tap-target" onClick={()=>{setQuery("");setFilter("all");}}>Clear filters</button>}/>:<ul className="space-y-2">{visible.map(r=><li key={r.id}><Link href={`/terminal?rfq=${r.id}#selected-rfq`} aria-current={r.id===selectedId?"true":undefined} className={`sq-blotter-row block rounded-lg border p-3 transition-colors duration-150 ${r.id===selectedId?"border-[var(--accent)] bg-[var(--selection)]":"border-[var(--border)] hover:border-[var(--accent)]"}`}><div className="flex flex-wrap items-center justify-between gap-2"><span className="mono text-sm font-semibold">{assetLabel(r.sellAssetId)} → {assetLabel(r.buyAssetId)}</span><StatusBadge status={r.status}/></div><p className="num mt-2 text-sm font-semibold">{formatUnits(r.sellAmount)} {assetLabel(r.sellAssetId)}</p><p className="text-[11px] text-[var(--muted)]">Min {formatUnits(r.minReceive)} {assetLabel(r.buyAssetId)}</p><div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)]"><Badge tone="neutral">{r.phase}</Badge><span>{r.commitCount} commits · {r.revealedCount} reveals</span></div><p className="mono mt-2 text-[11px] text-[var(--muted)]">{r.status==="open"?`Ends ${countdown(r.phase==="COMMIT"?r.commitEndsAt:r.phase==="REVEAL"?r.revealEndsAt:r.graceEndsAt,now)}`:utc(r.graceEndsAt)}</p></Link></li>)}</ul>}
 </>}
 </div></Card>;
}
