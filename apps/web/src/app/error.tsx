"use client";
import Link from "next/link";
import { Button } from "@sealquote/ui";
import { DecisionPanel } from "@/components/WorkspaceKit";

export default function WorkspaceError({reset}:{error:Error;reset:()=>void}){
 return <div role="alert" className="mx-auto max-w-2xl"><DecisionPanel title="This workspace couldn’t load." description="Retry to retrieve the latest state. If you were submitting a ledger action, first check the request or transaction record before retrying the action."><Button variant="primary" onClick={reset}>Retry page</Button><Link href="/terminal" className="sq-workspace-link sq-link-secondary tap-target">Return to trading terminal</Link></DecisionPanel></div>;
}
