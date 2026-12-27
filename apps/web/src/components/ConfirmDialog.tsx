"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@sealquote/ui";

export function ConfirmDialog({title,description,children,onCancel,onConfirm,confirmLabel,busy=false,danger=false}:{title:string;description:string;children?:ReactNode;onCancel:()=>void;onConfirm:()=>void;confirmLabel:string;busy?:boolean;danger?:boolean}){
  const ref=useRef<HTMLDialogElement>(null);
  const cancel=useRef<HTMLButtonElement>(null);
  useEffect(()=>{const dialog=ref.current;if(dialog&&!dialog.open){dialog.showModal();cancel.current?.focus();}return()=>{if(dialog?.open)dialog.close();}},[]);
  return <dialog ref={ref} className="sq-confirm-dialog" aria-labelledby="sq-confirm-title" aria-describedby="sq-confirm-description" onCancel={event=>{event.preventDefault();if(!busy)onCancel();}}><div className="sq-confirm-inner"><p className="sq-kicker">Review your action</p><h2 id="sq-confirm-title">{title}</h2><p id="sq-confirm-description">{description}</p>{children?<div className="sq-confirm-details">{children}</div>:null}<div className="sq-confirm-actions"><button ref={cancel} type="button" className="sq-workspace-link sq-link-secondary tap-target" onClick={onCancel} disabled={busy}>Go back</button><Button type="button" variant={danger?"danger":"primary"} onClick={onConfirm} loading={busy}>{confirmLabel}</Button></div></div></dialog>;
}
