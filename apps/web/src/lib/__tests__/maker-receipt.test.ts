import { describe, expect, it, vi } from "vitest";
import { isRecordedReceipt, submitWithReceipt, storageKey, validMakerAmount, type LocalReceipt } from "../maker-receipt";
const receipt: LocalReceipt = {rfqId:"rfq_qa",makerId:"maker_qa",salt:"0x123",receiveAmount:"1.01",commitment:"0x1234",createdAt:123};
describe("maker private receipt safety", () => {
  it("enables commitment only for a positive exact seven-decimal token amount", () => {
    for (const value of ["","0","0.0000000","-1","1.12345678","1e3"," 1 "]) expect(validMakerAmount(value)).toBe(false);
    for (const value of ["1","1.01","0.0000001"]) expect(validMakerAmount(value)).toBe(true);
  });
  it("does not submit when browser storage fails", async () => {
    const submit = vi.fn(async () => {});
    const storage = {getItem:vi.fn(()=>null),setItem:vi.fn(()=>{throw Error("quota");})};
    await expect(submitWithReceipt(storage,receipt,submit,()=>{})).rejects.toThrow();
    expect(submit).not.toHaveBeenCalled();
  });
  it("rejects a conflicting saved receipt and never replaces it", async () => {
    const previous=JSON.stringify(receipt);
    const storage = {getItem:vi.fn(()=>previous),setItem:vi.fn()};
    const submit = vi.fn(async () => {});
    await expect(submitWithReceipt(storage,{...receipt,salt:"0x456"},submit,()=>{})).rejects.toThrow();
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });
  it("refuses to submit if persistence does not round trip", async () => {
    const submit = vi.fn(async () => {});
    const storage = {getItem:vi.fn(()=>null),setItem:vi.fn()};
    await expect(submitWithReceipt(storage,receipt,submit,()=>{})).rejects.toThrow();
    expect(submit).not.toHaveBeenCalled();
  });
  it("retains the exact salt and amount when the network response is lost", async () => {
    const map = new Map<string,string>();
    const storage = {getItem:(key:string)=>map.get(key)??null,setItem:(key:string,value:string)=>{map.set(key,value);}};
    await expect(submitWithReceipt(storage,receipt,async()=>{throw Error("response lost");},()=>{})).rejects.toThrow();
    expect(JSON.parse(map.get(storageKey(receipt.rfqId,receipt.makerId))??"null")).toEqual(receipt);
  });
});

describe("retrying a saved maker receipt", () => {
  it("recognizes only the same dealer receipt that the server recorded", () => {
    const detail={id:receipt.rfqId,commits:[{makerId:receipt.makerId,commitment:receipt.commitment}]};
    expect(isRecordedReceipt(receipt,detail)).toBe(true);
    expect(isRecordedReceipt(receipt,{...detail,id:"rfq_other"})).toBe(false);
    expect(isRecordedReceipt(receipt,{...detail,commits:[{makerId:"maker_other",commitment:receipt.commitment}]})).toBe(false);
    expect(isRecordedReceipt(receipt,{...detail,commits:[{makerId:receipt.makerId,commitment:"0x999"}]})).toBe(false);
    expect(isRecordedReceipt(receipt,null)).toBe(false);
  });
});
