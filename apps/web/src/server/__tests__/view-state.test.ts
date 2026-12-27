import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
const folder=fs.mkdtempSync(path.join(os.tmpdir(),"sealquote-view-regression-"));
const before=process.env.SEALQUOTE_DATA_DIR;
let store:typeof import("../store");
beforeAll(async()=>{process.env.SEALQUOTE_DATA_DIR=folder;vi.resetModules();store=await import("../store");});
afterAll(()=>{if(before===undefined)delete process.env.SEALQUOTE_DATA_DIR;else process.env.SEALQUOTE_DATA_DIR=before;fs.rmSync(folder,{recursive:true,force:true});});
describe("server-rendered view snapshot",()=>{
 it("reads an atomic persisted update even when the route warmed an older process-local cache",()=>{
   const warmed=store.loadState();
   const updated={...warmed,clockOffsetSeconds:warmed.clockOffsetSeconds+60};
   const f=path.join(folder,"store.json");const tmp=f+".other.tmp";
   fs.writeFileSync(tmp,JSON.stringify(updated));fs.renameSync(tmp,f);
   expect(store.loadState().clockOffsetSeconds).toBe(warmed.clockOffsetSeconds);
   expect(store.loadViewState().clockOffsetSeconds).toBe(updated.clockOffsetSeconds);
   expect(store.loadState().clockOffsetSeconds).toBe(warmed.clockOffsetSeconds);
 });
 it("does not replace a malformed persisted file while rendering a page",()=>{
   const f=path.join(folder,"store.json");fs.writeFileSync(f,"broken fixture");
   expect(()=>store.loadViewState()).toThrow();
   expect(fs.readFileSync(f,"utf8")).toBe("broken fixture");
 });
});
