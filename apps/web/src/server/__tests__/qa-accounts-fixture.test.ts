import { describe, expect, it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { seed, getLedger, type AppState } from "../store";
import { getActor } from "../service";

/** Test-only fixture. These are fictional members of a separate local-sim database.
 * Never provision them in the hosted shared demo from this test. */
function makeQaAccounts(): AppState {
  const state = seed();
  const ledger = getLedger(state);
  const identities = [
    { id:"qa_business", name:"QA Business Treasury", kind:"treasury", role:"trader", member:"qa_business_trader", label:"QA Business Trader" },
    { id:"qa_maker_a", name:"QA Customer Dealer A", kind:"maker", role:"maker", member:"qa_dealer_alice", label:"QA Dealer Alice" },
    { id:"qa_maker_b", name:"QA Customer Dealer B", kind:"maker", role:"maker", member:"qa_dealer_bob", label:"QA Dealer Bob" },
    { id:"qa_outside", name:"QA Uninvited Business", kind:"treasury", role:"trader", member:"qa_outside_trader", label:"QA Outside Trader" },
  ] as const;
  for(const item of identities) {
    const orgId = `org_${item.id}`;
    const accountId = `acct_${item.id}`;
    const address = `LOCAL-QA-${item.id}`;
    state.orgs.push({id:orgId,name:item.name,kind:item.kind});
    state.members.push({id:item.member,orgId,name:item.label,role:item.role,title:item.label,accountId,address});
    ledger.ensureAccount({id:accountId,orgId,name:item.name,role:item.role,address});
    ledger.fund(accountId,"native","1000");
    ledger.fund(accountId,"USDC:LOCALSIM","1000");
    state.riskLimits.push({orgId,assetId:"native",maxExposure:"500"});
  }
  state.members.push({id:"qa_business_admin",orgId:"org_qa_business",name:"QA Business Admin",role:"admin",title:"QA Business Admin",accountId:"acct_qa_business",address:"LOCAL-QA-qa_business"});
  for (const [id,name] of [["qa_maker_a","QA Customer Dealer A"],["qa_maker_b","QA Customer Dealer B"]]) {
    state.counterparties.push({id:`cp_${id}`,orgId:"org_qa_business",name,address:`LOCAL-QA-${id}`,status:"approved"});
  }
  return state;
}

describe("isolated QA account fixture", () => {
 it("provisions distinct ledger accounts and organizations, never authenticating seed roles as new users", () => {
  const state=makeQaAccounts();
  const actors=["qa_business_trader","qa_dealer_alice","qa_dealer_bob","qa_outside_trader"].map(id=>getActor(state,id)!);
  expect(actors.map(a=>a.accountId)).toEqual(["acct_qa_business","acct_qa_maker_a","acct_qa_maker_b","acct_qa_outside"]);
  expect(new Set(actors.map(a=>a.orgId)).size).toBe(4);
  expect(actors.map(a=>a.role)).toEqual(["trader","maker","maker","trader"]);
  expect(state.ledger.network).toBe("local-sim");
  expect(state.ledger.rfqs).toHaveLength(0);
  const dir=process.env.SEALQUOTE_QA_FIXTURE_DIR;
  if(dir) {
    if(process.env.DATABASE_URL || !isAbsolute(dir) || !dir.startsWith("/tmp/sealquote-qa-accounts-")) {
      throw new Error("QA fixture output requires a new dedicated /tmp/sealquote-qa-accounts-* directory and no DATABASE_URL.");
    }
    mkdirSync(dir,{recursive:true,mode:0o700});
    writeFileSync(join(dir,"store.json"),JSON.stringify(state,null,2),{flag:"wx",mode:0o600});
  }
 });
});
