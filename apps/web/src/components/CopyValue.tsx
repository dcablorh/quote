"use client";
import { useState } from "react";
export function CopyValue({value,label="Copy identifier"}:{value:string;label?:string}){
  const [state,setState]=useState<"idle"|"copied"|"failed">("idle");
  async function copy(){try{await navigator.clipboard.writeText(value);setState("copied");}catch{setState("failed");}}
  return <span className="sq-copy-value"><span className="mono">{value}</span><button type="button" className="sq-copy-button tap-target" onClick={copy} aria-label={label}>{state==="copied"?"Copied":state==="failed"?"Retry copy":"Copy"}</button><span className="sr-only" role="status">{state==="copied"?"Copied to clipboard":state==="failed"?"Copy failed. Select the value manually or retry.":""}</span></span>;
}
