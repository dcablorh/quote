import Link from "next/link";
import type { ReactNode } from "react";

export function WorkspaceHeading({ index, section, title, description, action, aside }: { index:string; section:string; title:string; description:string; action?:ReactNode; aside?:ReactNode }) {
  return <header className="sq-page-heading"><div className="sq-page-heading-copy"><p className="sq-kicker"><span>{index}</span><span aria-hidden="true">/</span>{section}</p><h1>{title}</h1><p className="sq-page-intro">{description}</p>{action?<div className="sq-heading-action">{action}</div>:null}</div>{aside?<div className="sq-heading-aside">{aside}</div>:<div aria-hidden="true" className="sq-heading-stamp"><svg viewBox="0 0 130 96" fill="none"><path d="M10 24 65 5l55 19v48L65 91 10 72Z M10 24l55 24 55-24M65 48v43" stroke="currentColor" strokeWidth="1.5"/><path d="m24 29 41-14 40 14M23 66l42 15 42-15" stroke="currentColor" strokeDasharray="3 4"/><circle cx="65" cy="48" r="14" fill="var(--surface)" stroke="currentColor"/><path d="m60 48 4 4 7-8" stroke="currentColor" strokeWidth="1.5"/></svg></div>}</header>;
}

export function WorkspaceLink({href,children,primary=false}:{href:string; children:ReactNode; primary?:boolean}){
  return <Link href={href} className={`sq-workspace-link tap-target ${primary?"sq-link-primary":"sq-link-secondary"}`}>{children}<span aria-hidden="true">↗</span></Link>;
}

export function MetricStrip({items,label="Workspace summary"}:{items:{label:string;value:ReactNode;note?:ReactNode;tone?:"warning"|"negative"|"positive"}[];label?:string}){
  return <dl className="sq-metric-strip" aria-label={label}>{items.map(item=><div key={item.label} className={item.tone?`sq-metric-${item.tone}`:undefined}><dt>{item.label}</dt><dd>{item.value}</dd>{item.note?<span className="sq-metric-note">{item.note}</span>:null}</div>)}</dl>;
}

export function SectionLabel({number, title, description}:{number?:string;title:string;description?:string}){
  return <div className="sq-section-label"><span className="sq-section-number" aria-hidden="true">{number??"·"}</span><div><h2>{title}</h2>{description?<p>{description}</p>:null}</div></div>;
}

export function DecisionPanel({title,description,children}:{title:string;description:string;children?:ReactNode}){
  return <section className="sq-decision-panel"><p className="sq-kicker">Desk note</p><h2>{title}</h2><p>{description}</p>{children?<div className="sq-decision-actions">{children}</div>:null}</section>;
}

export function RatioBar({value,label}:{value:number|null;label:string}){
  if(value===null)return <span className="sq-ratio-none">No limit</span>;
  return <span className="sq-ratio" aria-label={label}><span className="sq-ratio-track" aria-hidden="true"><span className={value>9000?"sq-ratio-negative":value>7000?"sq-ratio-warning":""} style={{width:`${Math.min(100,Math.max(0,value/100))}%`}}/></span><span className="num">{(value/100).toFixed(2)}%</span></span>;
}
