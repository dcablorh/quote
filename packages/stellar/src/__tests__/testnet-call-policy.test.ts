import { describe, expect, it } from "vitest";
import { nativeToScVal, Address, Keypair } from "@stellar/stellar-sdk";
import { validateTestnetCallPolicy, prepareTestnetCall } from "../testnet-wallet";
import { CIRCLE_STELLAR_TESTNET_USDC, STELLAR_TESTNET_XLM } from "../testnet-assets";

const legacyToken = "CAMGVE4QE24EU2PB5NVHDALABN3MQBWG6VCC3L2IINDLIGMVT5KDNY2Y";
const program = "CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ";
const wallet = Keypair.random().publicKey();
function ticket(fee: number, buy = CIRCLE_STELLAR_TESTNET_USDC) {
  const args = Array.from({length:18},()=>nativeToScVal(0,{type:"u32"}));
  args[2]=Address.fromString(STELLAR_TESTNET_XLM).toScVal();
  args[3]=Address.fromString(buy).toScVal();
  args[7]=Address.fromString(CIRCLE_STELLAR_TESTNET_USDC).toScVal();
  args[11]=nativeToScVal(fee,{type:"u32"});
  return args;
}
describe("new wallet Testnet execution-fee policy",()=>{
 it("accepts zero fee for canonical new tickets",()=>expect(()=>validateTestnetCallPolicy("open_rfq",ticket(0))).not.toThrow());
 it("rejects every nonzero execution fee before RPC/signing",async()=>{
  for(const fee of [1,10,500])expect(()=>validateTestnetCallPolicy("open_rfq",ticket(fee))).toThrow(/zero execution fee/);
  await expect(prepareTestnetCall(wallet,program,"open_rfq",ticket(10))).rejects.toThrow(/zero execution fee/);
 });
 it("rejects missing/malformed fee and historical lookalike tokens in new tickets",()=>{
  expect(()=>validateTestnetCallPolicy("open_rfq",[])).toThrow(/missing or invalid/);
  const wrong=ticket(0);wrong[11]=nativeToScVal(0n,{type:"u64"});
  expect(()=>validateTestnetCallPolicy("open_rfq",wrong)).toThrow(/missing or invalid/);
  expect(()=>validateTestnetCallPolicy("open_rfq",ticket(0,legacyToken))).toThrow(/Circle USDC pair/);
 });
 it("does not block actions on already recorded historical RFQs",()=>{
  for(const method of ["settle","finalize","withdraw_refund","reveal","expire_default"])expect(()=>validateTestnetCallPolicy(method,[])).not.toThrow();
 });
});
