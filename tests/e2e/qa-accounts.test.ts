import { describe, expect, it } from "vitest";
import { computeCommitment, generateSaltHex, parseAmount, parseSalt } from "@sealquote/domain";

const enabled = process.env.SEALQUOTE_QA_ACCOUNTS === "1";
const base = process.env.SEALQUOTE_QA_BASE_URL || "http://127.0.0.1:3154";
if (enabled && !["127.0.0.1","localhost","[::1]"].includes(new URL(base).hostname)) {
  throw Error("Dedicated account QA runs only against an isolated loopback simulator.");
}
class Client {
  cookie="";
  async req(method:string,path:string,body?:unknown,headers:Record<string,string>={}) {
    const r=await fetch(base+path,{method,headers:{cookie:this.cookie,...(body!==undefined?{"content-type":"application/json"}:{}),...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})});
    const data=(r.headers.get("content-type")??"").includes("application/json")?await r.json():await r.text();
    return {status:r.status,data,cookie:r.headers.get("set-cookie")?.split(";")[0]??""};
  }
  async login(id:string) {
    const r=await this.req("POST","/api/session",{memberId:id});
    expect(r.status).toBe(200);this.cookie=r.cookie;expect(this.cookie).toBeTruthy();return r.data.actor;
  }
  get(path:string) {return this.req("GET",path);}
  post(path:string,body:unknown={},headers:Record<string,string>={}) {return this.req("POST",path,body,headers);}
}
const asset=(response:any,id:string)=>response.data.assets.find((a:any)=>a.assetId===id);
const native="native", usdc="USDC:LOCALSIM";

describe.skipIf(!enabled)("isolated new QA business and customer accounts via app entry points",()=>{
 it("uses separate member sessions, seals quotes, enforces isolation, settles and reconciles",async()=>{
  const business=new Client(),alice=new Client(),bob=new Client(),outside=new Client(),guest=new Client();
  expect((await guest.get("/api/rfqs")).status).toBe(401);
  expect((await guest.post("/api/session",{memberId:"qa_unknown"})).status).toBe(404);
  const people = await Promise.all([business.login("qa_business_trader"),alice.login("qa_dealer_alice"),bob.login("qa_dealer_bob"),outside.login("qa_outside_trader")]);
  expect(people.map(p=>p.accountId)).toEqual(["acct_qa_business","acct_qa_maker_a","acct_qa_maker_b","acct_qa_outside"]);
  expect(new Set(people.map(p=>p.orgId)).size).toBe(4);
  expect(new Set([business.cookie,alice.cookie,bob.cookie,outside.cookie]).size).toBe(4);
  for(const [client,person] of [[business,people[0]],[alice,people[1]],[bob,people[2]],[outside,people[3]]] as const){
   expect((await client.get("/api/session")).data.actor.memberId).toBe(person.memberId);
   expect((await client.get("/api/balances")).data.accountId).toBe(person.accountId);
   expect((await client.get("/terminal")).data).toContain(person.name);
  }
  const ticket={sellAssetId:native,buyAssetId:usdc,sellAmount:"100",minReceive:"99",eligibleMakerIds:[people[1].accountId,people[2].accountId],commitWindowSeconds:60,revealWindowSeconds:60,graceWindowSeconds:120,makerCollateral:"10",makerCollateralAssetId:usdc,nonRevealPenaltyBps:500,winnerDefaultPenaltyBps:1000,feeBps:10,oracleMaxAgeSeconds:300,oracleMaxDeviationBps:150};
  expect((await alice.post("/api/rfqs",ticket)).status).toBe(403);
  const opened=await business.post("/api/rfqs",ticket,{"x-sealquote-actor":people[0].memberId});
  expect(opened.status).toBe(201);const rfq=opened.data;
  expect(rfq.takerOrgId).toBe(people[0].orgId);
  expect(asset(await business.get("/api/balances"),native).locked).toBe(parseAmount("100").toString());
  expect((await outside.get("/api/rfqs")).data.rfqs.find((r:any)=>r.id===rfq.id)).toBeUndefined();
  expect((await outside.get(`/api/rfqs/${rfq.id}`)).status).toBe(403);
  expect((await alice.get("/api/analytics")).status).toBe(403);
  const offers=[{client:alice,account:people[1].accountId,amount:"100.1",salt:generateSaltHex()},{client:bob,account:people[2].accountId,amount:"100.8",salt:generateSaltHex()}];
  for(const o of offers){
   const commitment="0x"+computeCommitment({networkId:rfq.network,contractId:rfq.contractId,rfqId:rfq.id,maker:o.account,sellAssetId:rfq.sellAssetId,buyAssetId:rfq.buyAssetId,sellAmount:BigInt(rfq.sellAmount),receiveAmount:parseAmount(o.amount),salt:parseSalt(o.salt)}).toString(16).padStart(64,"0");
   expect((await o.client.post(`/api/rfqs/${rfq.id}/commit`,{commitment,receiptRef:"private-qa"}, {"x-sealquote-account":o.account})).status).toBe(200);
   expect(asset(await o.client.get("/api/balances"),usdc).locked).toBe(parseAmount("10").toString());
  }
  const sealed=await business.get(`/api/rfqs/${rfq.id}`);
  expect(sealed.data.commits.every((c:any)=>c.receiveAmount===null)).toBe(true);
  for(const o of offers)expect(JSON.stringify(sealed.data)).not.toContain(o.salt);
  expect((await alice.post(`/api/rfqs/${rfq.id}/reveal`,{receiveAmount:offers[0].amount,salt:offers[0].salt})).status).toBe(409);
  expect((await business.post("/api/sim/advance-clock",{seconds:60})).status).toBe(200);
  for(const o of offers)expect((await o.client.post(`/api/rfqs/${rfq.id}/reveal`,{receiveAmount:o.amount,salt:o.salt},{"x-sealquote-account":o.account})).status).toBe(200);
  expect((await business.post("/api/sim/advance-clock",{seconds:60})).status).toBe(200);
  expect((await alice.post(`/api/rfqs/${rfq.id}/finalize`)).status).toBe(403);
  const final=await business.post(`/api/rfqs/${rfq.id}/finalize`);
  expect(final.status).toBe(200);expect(final.data.winnerMakerId).toBe(people[2].accountId);
  const settled=await business.post(`/api/rfqs/${rfq.id}/settle`);
  expect(settled.status).toBe(200);expect(settled.data.status).toBe("settled");expect(settled.data.settlement.txHash).toMatch(/^0x[0-9a-f]{64}$/);
  expect((await business.post(`/api/rfqs/${rfq.id}/settle`)).status).toBe(409);
  const businessBalance=await business.get("/api/balances"),aliceBalance=await alice.get("/api/balances"),bobBalance=await bob.get("/api/balances"),outsideBalance=await outside.get("/api/balances");
  expect(asset(businessBalance,native).available).toBe(parseAmount("900").toString());
  expect(asset(businessBalance,usdc).available).toBe(parseAmount("1100.6992").toString());
  expect(asset(aliceBalance,usdc).available).toBe(parseAmount("1000").toString());
  expect(asset(bobBalance,native).available).toBe(parseAmount("1100").toString());
  expect(asset(bobBalance,usdc).available).toBe(parseAmount("899.2").toString());
  expect(asset(outsideBalance,native).available).toBe(parseAmount("1000").toString());
  for(const response of [businessBalance,aliceBalance,bobBalance,outsideBalance])expect(response.data.assets.every((a:any)=>a.locked==="0")).toBe(true);
  console.log(JSON.stringify({network:"local-sim",qaMembers:people.map(p=>({memberId:p.memberId,role:p.role,orgId:p.orgId,accountId:p.accountId})),rfq:rfq.id,status:settled.data.status,winningAccount:final.data.winnerMakerId,simulatedReceipt:settled.data.settlement.txHash}));
 });
});
