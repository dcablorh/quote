# Testing with new pretend accounts on your own computer

The shared website only lets visitors switch between the people who were already part of the demo. Its form for adding another business saves a contact and approves that contact to trade. It does not create a new person's account or a wallet, so it cannot be used for real customers to sign up. Before real customers could join, the app would need a secure way to create accounts, keep each business's information separate, check permissions on the server, confirm who owns each wallet, and run separate tests.

For testing on your own computer, `apps/web/src/server/__tests__/qa-accounts-fixture.test.ts` creates a fresh, separate pretend-money demo with extra made-up people. It never writes to the shared website's database.

| Test role | Person ID | Balance account |
| --- | --- | --- |
| Business person who trades | `qa_business_trader` | `acct_qa_business` |
| Dealer Alice | `qa_dealer_alice` | `acct_qa_maker_a` |
| Dealer Bob | `qa_dealer_bob` | `acct_qa_maker_b` |
| Business that was not invited | `qa_outside_trader` | `acct_qa_outside` |
| Business admin | `qa_business_admin` | `acct_qa_business` (deliberately shared with the business) |

These accounts only have pretend money. Their IDs are not wallet addresses or passwords. The test uses a separate saved sign-in for each person and checks each person's role and balance through the running website. It opens a new trade request and checks that an outsider cannot see it and that dealers can only do what they are allowed to do. Two dealers then send secret offers and reveal them. The test completes the trade once and checks that a second attempt is refused. Finally, it checks all balances and the money that was held during the trade. It sends nothing to Stellar. Results using Circle's USDC on Stellar's practice network are listed separately in [CIRCLE_TESTNET_ASSET.md](CIRCLE_TESTNET_ASSET.md).

## Run the test on a fresh copy

From the main project folder:

```bash
pnpm install
export SEALQUOTE_DATA_DIR="$(mktemp -d /tmp/sealquote-qa-accounts-XXXXXXXX)"
unset DATABASE_URL
SEALQUOTE_QA_FIXTURE_DIR="$SEALQUOTE_DATA_DIR" pnpm --filter @sealquote/web test -- src/server/__tests__/qa-accounts-fixture.test.ts
pnpm --filter @sealquote/web build
pnpm --filter @sealquote/web exec next start -H 127.0.0.1 -p 3154
```

In another terminal, run this test against the website you just started:

```bash
SEALQUOTE_QA_ACCOUNTS=1 SEALQUOTE_QA_BASE_URL=http://127.0.0.1:3154 pnpm --filter @sealquote/e2e test -- qa-accounts.test.ts
```

The setup refuses to replace an existing data file, and it refuses to run if a database is configured. The test only connects to a website running on your own computer. Do not run it against the public website.

Checked on 29 December 2026: the new test business sold 100 pretend XLM, and Bob's offer of 100.8 pretend USDC won. After a 0.1% fee, the business received 100.6992 pretend USDC. Both dealers' deposits were released, the outsider's balance did not change, and no money was still held at the end. In that run, trade request `rfq_d7b610249a4e` was saved as completed. Its receipt `0x0620338d26be1f62cfc335b09246071d1f25c72406e977df66b7c5a255361fdd` is only from the pretend-money demo; it is not a Stellar transaction.
