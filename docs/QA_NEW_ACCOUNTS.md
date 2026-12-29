# Isolated new-account QA (local simulation)

The hosted demo only allows switching among its seeded members. Its counterparty registration form adds an address-book/approval entry, not a member account or a wallet. Do not use that form as a substitute for customer signup. Real independent account onboarding would need authenticated membership provisioning, organization isolation, server-side access checks, wallet ownership verification, and separate testing before public use.

For repeatable development QA, the test fixture in `apps/web/src/server/__tests__/qa-accounts-fixture.test.ts` generates a fresh, separate local simulation with additional fictional identities. It never writes the shared hosted database.

| QA role | Member identifier | Ledger account |
| --- | --- | --- |
| Business treasury trader | `qa_business_trader` | `acct_qa_business` |
| Dealer/customer Alice | `qa_dealer_alice` | `acct_qa_maker_a` |
| Dealer/customer Bob | `qa_dealer_bob` | `acct_qa_maker_b` |
| Uninvited business | `qa_outside_trader` | `acct_qa_outside` |
| Business operations admin | `qa_business_admin` | `acct_qa_business` (same business vault by design) |

These accounts have simulated balances only and are not wallet addresses or production credentials. The E2E test uses independent app session cookies, verifies each account's role and balances through the real HTTP/session endpoints, opens a new RFQ, tests outsider exclusion and maker permissions, commits and reveals two sealed quotes, settles once, rejects duplicate settlement, and reconciles balances and collateral. It does not submit transactions to Stellar. Actual official Circle USDC Testnet results are documented separately in [CIRCLE_TESTNET_ASSET.md](CIRCLE_TESTNET_ASSET.md).

## Reproduce on a new isolated local instance

From the repository root:

```bash
pnpm install
export SEALQUOTE_DATA_DIR="$(mktemp -d /tmp/sealquote-qa-accounts-XXXXXXXX)"
unset DATABASE_URL
SEALQUOTE_QA_FIXTURE_DIR="$SEALQUOTE_DATA_DIR" pnpm --filter @sealquote/web test -- src/server/__tests__/qa-accounts-fixture.test.ts
pnpm --filter @sealquote/web build
pnpm --filter @sealquote/web exec next start -H 127.0.0.1 -p 3154
```

In a separate terminal run the targeted test (the server must use the isolated fixture just created):

```bash
SEALQUOTE_QA_ACCOUNTS=1 SEALQUOTE_QA_BASE_URL=http://127.0.0.1:3154 pnpm --filter @sealquote/e2e test -- qa-accounts.test.ts
```

The fixture refuses to overwrite an existing output file and the account E2E refuses non-loopback targets. Do not run it against the public site.

Verified 29 December 2026: the new QA business sold 100 simulated XLM; dealer Bob's 100.8 simulated USDC won; after a 0.1% fee the business received 100.6992 simulated USDC. Both dealer deposits were released, the outsider's balance was unchanged, and all four accounts had zero locked funds at completion. The fixture saved RFQ `rfq_d7b610249a4e` as settled. Its simulator receipt `0x0620338d26be1f62cfc335b09246071d1f25c72406e977df66b7c5a255361fdd` is not a Stellar transaction hash.
