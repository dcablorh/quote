# SealQuote

**SealQuote lets a business ask several dealers for a price on a trade. Every offer stays hidden until bidding closes, so the app doesn't show one dealer's offer to the others while they are bidding.**

The business says what it wants to sell, reviews and confirms the terms, and locks that money in the app. Dealers who are allowed to bid lock a deposit and send a hidden offer. Each offer is recorded as a short code made from the offer and a secret known by the dealer. When bidding closes, each dealer shows their offer, and the app checks that it matches that code. The best offer wins: the one that gives the business the most money. If two offers are equal, the one sent first wins. If they are still equal, the dealer's own details decide. Both sides of the trade then happen together, or neither happens. The app first checks that the reference price is recent and close to the agreed price. A dealer can lose part of their deposit if they fail to show a valid offer or fail to complete a trade they won.

You can try the website at [SealQuote](https://sealquote-one.vercel.app/terminal).

## Try it without a wallet

The website has its own pretend records, labelled `LOCAL-SIM · simulated`, so you can play every role in one browser. The money called **USDC (sim)** in this demo is pretend money. It is not Circle's USDC and has no value.

Open [the website](https://sealquote-one.vercel.app/terminal), or run it on your own computer:

```bash
pnpm install
pnpm --filter @sealquote/web build
pnpm --filter @sealquote/web start     # open http://localhost:3100/terminal
```

1. Click **Activate demo role** to use **Dana Okafor — Treasury Trader**, or choose a different person in the top bar. No password is needed.
2. Open **New RFQ** (the button to request prices). Check the terms, then confirm to lock the pretend money.
3. Switch to each of the three dealers and send a hidden offer on the **Maker desk**.
4. Wait for bidding to close, or move the pretend clock forward. Show each dealer's offer, choose the winner and complete the trade.

New requests in the pretend demo give dealers 5 minutes to send offers, 5 minutes to show them, and 5 minutes to finish the trade. This gives one person enough time to switch between three dealers. You can choose a different time for sending and showing offers on the request form, from 30 seconds up to 1 hour. To skip the wait, use **+5m** in the pretend clock controls on the **Terminal** page. Moving that clock forward affects every open trade in the same demo, so don't do it while other people are using it. Requests already opened keep their original times.

The full walkthrough is in `docs/DEMO.md`. A separate clickable story of the same flow is in `docs/SealQuote.html`.

## The rules on the Stellar test network

The program that runs the rules (`contracts/sealquote/src/lib.rs`) is built and running on Stellar's practice network, which uses no real money. Its 5 earlier tests passed; you can run them again with the commands below.

- **Program address (latest):** [`CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ`](https://stellar.expert/explorer/testnet/contract/CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ)
- **Check code for the built program:** `8f69a8e813a07abe7e16bc831c812ae20f4750d23764e51e13c037f4c3266af0`
- **Earlier program:** [`CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G`](https://stellar.expert/explorer/testnet/contract/CBLIVKTXP72WPFUY6YKES6EM3HQIPGBJAK45GFD6YFHDULND6XMGVM6G) — see [`docs/STELLAR_PREVIOUS_DEPLOYMENT.md`](docs/STELLAR_PREVIOUS_DEPLOYMENT.md).
- **Checked run:** 20 confirmed actions on the latest program, covering setup, a trade with three dealers, and refunds. This included:
  - Putting the program on the test network, creating test money, and giving test money to the business and three dealers, plus the account that supplies the reference price.
  - The business opening a request and locking its money. Three dealers sending hidden offers and locking deposits, then showing their offers.
  - Choosing the best offer, providing a fresh reference price, and completing both sides of the trade together.
  - Returning the full deposit to a dealer who lost honestly, and keeping part of the deposit of a dealer whose offer was rejected.

- **Total cost for the whole run:** about 0.07 XLM (695,318 of the smallest units of XLM), all practice money.

| Step | Record | Record number | Fee (in smallest units of XLM) |
| --- | --- | --- | --- |
| Upload program | [`73cbb693...9d45`](https://stellar.expert/explorer/testnet/tx/73cbb6934de26ff2b5d7b468608f9f93c824f58fbccdab86c793454b1c709d45) | 6455357 | 75,841 |
| Deploy program | [`6defcb67...4d25`](https://stellar.expert/explorer/testnet/tx/6defcb67c4b7e187c5a6590435ea0d9999d41de9bdcd00198a95cfd6f6384d25) | 6455358 | 14,953 |
| Create test token | [`0dea06b0...928a8`](https://stellar.expert/explorer/testnet/tx/0dea06b00ecebb88df3be75996bf5a0e72e829a97e9940156a202f9fcd4928a8) | 6455359 | 51,711 |
| Trustlines and funding | [`d795d669...c785`](https://stellar.expert/explorer/testnet/tx/d795d669c5c08639339b10fbca9a6302505e342d69c7c6d16348541d82f2c785) (+3 more) | 6455360–6455364 | 700 |
| Open request | [`740731de...a96`](https://stellar.expert/explorer/testnet/tx/740731de078f1c5f329cbd7bf28edc2b307bef9dc1521e2a2104e92be945fa96) | 6455365 | 221,722 |
| Dealer 1 seals | [`d1d6be51...c7db`](https://stellar.expert/explorer/testnet/tx/d1d6be51932677a2f0798e3c0d33b9b2f83a281310c5aa6109bb3387802dc7db) | 6455366 | 64,109 |
| Dealer 2 seals | [`641975af...fddb`](https://stellar.expert/explorer/testnet/tx/641975af066ee7a2ddd61ee6fcd8faa178ebb0a32b11e561d311daa0bd34fddb) | 6455367 | 52,362 |
| Dealer 3 seals | [`79d2bdbe...95a1`](https://stellar.expert/explorer/testnet/tx/79d2bdbe05d0b23fb789e4e8d22faee98f9e56e19a9f5333624f8b3dccf595a1) | 6455368 | 52,382 |
| Dealer 1 opens | [`68c6fe00...6f2`](https://stellar.expert/explorer/testnet/tx/68c6fe001041ffecc713e514eae1730ebfc6ca693843cbc1694a821c0fbf56f2) | 6455378 | 5,861 |
| Dealer 2 opens | [`9719eb93...066`](https://stellar.expert/explorer/testnet/tx/9719eb93040444a4bc7573252275f9f8cf145a6c9e17184cc9681284801e8066) | 6455379 | 5,859 |
| Dealer 3 opens | [`17cb2a90...d2c`](https://stellar.expert/explorer/testnet/tx/17cb2a90d4ef12c715f11ac1c2571bb1afaeef2b08be37dfc06236c12f941d2c) | 6455381 | 5,861 |
| Pick the winner | [`fd831193...1e0`](https://stellar.expert/explorer/testnet/tx/fd831193e668c3ee1bc22314f5965f45b762b9ba23c4966753791d2ac96e51e0) | 6455389 | 8,746 |
| Publish fresh price | [`91b041bb...c9a`](https://stellar.expert/explorer/testnet/tx/91b041bb116e75ac0fcb61cadb294a01de6727c1c96938035c8ffe162d48cc9a) | 6455390 | 4,020 |
| Settle both sides | [`e831c914...ca5`](https://stellar.expert/explorer/testnet/tx/e831c914b694c4b49fd836fc398edfdfe004479dd6d3d7f66efa6f8fe5d15ca5) | 6455391 | 112,258 |
| Refund honest loser | [`28d0fe3c...cbd`](https://stellar.expert/explorer/testnet/tx/28d0fe3ced4418da550db2fa6b4d411d338d7d1d0d82880ebeb3d79b1ca1dcbd) | 6455392 | 8,112 |
| Refund rejected dealer less penalty | [`17d91f04...13b`](https://stellar.expert/explorer/testnet/tx/17d91f04659b636b41a4e883534965c45d48940bcacc3e4449a39e300ecb213b) | 6455393 | 10,821 |

After the deposits were returned, the program held no money. The business received `10.1` in test money and the winning dealer received `9.9`. Full notes are in `docs/STELLAR_2026.md`. The original file recording this run stays on the computer that ran it at `.data/testnet-demo-verified.jsonl`; it is not saved in this code collection.

## Newer test on Stellar with Circle's practice USDC

Only the separate **/testnet** page uses Circle's practice USDC on Stellar's test network. New requests there trade XLM for this practice USDC, in either direction, and dealers put up the same practice USDC as a deposit. It is still only practice money. The main website demo described above remains a simulation.

- Circle's official list of addresses: [USDC addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses).
- Who issues the test money: `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`.
- Practice USDC program: [`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`](https://stellar.expert/explorer/testnet/contract/CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA).

On 29 December 2026, three separate scenarios were checked on the deployed Stellar Testnet program using dedicated test wallets and actual Circle Testnet USDC:

| Scenario | Result and public evidence |
| --- | --- |
| Competing offers (RFQ 45806293659814) | Two dealers sent and showed valid offers. The best offer won: [1 XLM exchanged for 1.01 USDC](https://stellar.expert/explorer/testnet/tx/5ac7148d047b5c31a01510e75f0d972aabe6f7d336acbef7ab2a1fea553613fe). The [losing dealer's USDC deposit was returned](https://stellar.expert/explorer/testnet/tx/357d90c31536da30f6c62e6a07d81e92b8949d6db1363b2c75214750cfe4be1b). |
| Invalid action | The program rejected a request to trade an asset for itself and an attempt to show an offer before bidding closed. Both failed during preparation; neither transaction was submitted, and the invalid requests moved no funds. |
| No offers (RFQ 229565360046793) | The request [expired without a winner](https://stellar.expert/explorer/testnet/tx/345e9bd5343f5e46d8663ec2c95a40ce07cba2b76129ea470deef926ac97aad4) and [the business received its 0.25 XLM back](https://stellar.expert/explorer/testnet/tx/d8a38d07e3df733e1655c4abcfbc16c1a1198ff87e5565fd44f3f736a41e741d). |

All 4 practice USDC used in this run could still be accounted for across the three wallets, and neither request still held the business's money. A script sent these transactions; they were not approved through a wallet in a browser. The earlier run above used a different test token, which was not Circle's USDC.

Another separate script later [traded 0.50 practice USDC for 0.51 XLM](https://stellar.expert/explorer/testnet/tx/83a486994e2accb8c5e081d693a50a90e9dab4e4a17e835a4fb9ab5cdeec10bc) on Stellar's practice network.

On the **/testnet** page, SealQuote waits up to two minutes for you to approve connecting your wallet or signing a transaction. If the wallet does not answer in time, you can close the old wallet window and try again. The website ignores a late answer and cannot close the wallet's own window. The website checks your account and network again after you sign, and does not send the transaction if either has changed or if the transaction has expired. If a transaction may have been sent but the result is unknown, the website asks you to check that transaction and prevents another one until its result is known.

Only the form on the test-network page and this app's connection code limit new requests to these two tokens. The program on Stellar itself did not change and still allows other tokens if someone calls it another way. Older trades keep the money they originally used. See [the full record](docs/CIRCLE_TESTNET_ASSET.md).

## What is in each folder

- `contracts/sealquote/`: the program on Stellar that enforces the rules.
- `packages/domain/`: hides and checks offers, counts money exactly, tracks each request, picks the winner, checks the reference price, and controls who can do what.
- `packages/stellar/`: the pretend records used by the website demo, and the connection to the Stellar test network.
- `packages/ui/`: shared parts of the screens.
- `apps/web/`: the website and the code behind it.
- `apps/worker/`: a background task that checks whether the records follow the rules.
- `docs/`: a guide to the other documents ([docs/README.md](docs/README.md)), notes on what is built, and the demo steps.

## Run the tests yourself

```bash
pnpm install
pnpm --filter @sealquote/domain test     # 31 tests
pnpm --filter @sealquote/stellar test    # 28 tests
pnpm --filter @sealquote/worker test     # 4 tests
pnpm --filter @sealquote/web test        # 75 tests with a shared test database
pnpm --filter @sealquote/web build
SEALQUOTE_DATA_DIR=/tmp/sealquote-test-data pnpm --filter @sealquote/web start   # leave running on port 3100
pnpm --filter @sealquote/e2e test        # 14 tests against the running website
node scripts/lint.mjs
```

When the Circle USDC and dealer receipt update was first made, 80 automated tests passed: 42 for the website, 24 for the Stellar connection and 14 for the website's connection point for other programs. The shared database tests were not run that time.

The shared database tests run only when `SEALQUOTE_TEST_DATABASE_URL` points to a separate test database. Those tests delete the saved data in that database.

There is also an optional test with extra pretend accounts, described in [docs/QA_NEW_ACCOUNTS.md](docs/QA_NEW_ACCOUNTS.md). It runs only on a separate copy of the website on your own computer.

The last group of tests resets the demo data on the website it runs against. Run it only against a separate local copy, never the shared website.

### The program on Stellar

```bash
cd contracts/sealquote
cargo test
stellar contract build
```

## Trading limits in the demo

Each organisation has a limit on how much of each kind of money it can have locked in unfinished sales. Limits are entered and shown as normal amounts, for example 200,000 XLM. The **Risk** page shows the limit, the amount currently locked, and the amount left. The **New RFQ** form shows the same amounts for the money you chose to sell. The website refuses a new request that would go over the limit. Dealers' deposits are shown separately and do not count toward this limit.

## What is pretend or not built yet

- **The website demo is a simulation.** Switching between people and trading on the website uses pretend money kept by the website. These trades are not sent to Stellar. The test-network results above were separate runs. The `/testnet` page lets you connect a Stellar wallet and approve the steps on the test network yourself.
- **The demo uses a fixed sample price.** The demo starts with a sample price of 1, marked `fixture — not live`. A risk officer, approver or admin can change this sample price. There is no live market price feed. On the test network, the person chosen to supply the reference price signs it, and the program checks that price before completing a trade.
- **Where the demo data is saved.** On your own computer, if `DATABASE_URL` is not set, the app saves the demo in a simple file (`.data/store.json`), so it still runs with one command. The hosted website has `DATABASE_URL` set and saves the demo in one shared Postgres database instead. Every copy of the hosted website reads and writes that same database, so a request made by one copy shows up for the others. Each change locks the saved demo while it is being made, so two dealers sending offers at the same moment cannot lose an offer, and a trade cannot be settled twice. The first time the website starts, it fills the database with the demo people and balances only if the database is empty; starting again never wipes what is already there. If the database cannot be reached, the website shows an error instead of quietly using an empty demo. The tables in `apps/web/db/migrations/0001_init.sql` are a separate, more detailed design that the app does not use.
- **Demo sign-ins have no password.** Anyone can choose any demo person, including the admin. The website checks which actions each chosen person is allowed to do and hides menu items that person can't use, but it does not check who the visitor really is. If someone opens a page their chosen role can't use, the website explains this and offers a way back.
- **Pausing is partly automatic.** If the reference price is missing or too old, or the winning offer is too far from that price, the app refuses to complete the trade and counts it as paused on the **Risk** screen. There is no button for an admin to stop all trading by hand. The **Risk** screen shows the business's locked selling money separately from each dealer's deposits; only the selling money counts toward the business's limit. Rules that require a second person's approval above a certain amount are not built.
- **The two versions check the lowest acceptable offer differently.** In the website demo, an offer can win if it meets the business's minimum before the fee is taken off. On the Stellar test network, the offer must still meet that minimum after the fee. In both versions, any trading fee is taken from the winning offer. New requests on the **/testnet** page must have a trading fee of zero, because the program on Stellar would keep any such fee and has no way to pay it out. Stellar's own transaction fee still applies. Older test-network requests keep their original fee. The pretend-money website demo can still charge a trading fee.
- **Offers stop being hidden when they are shown.** The app does not promise permanent privacy. The person running the website controls its saved data, so visitors have to trust that person to run it correctly.
- **The browser saves some information without locking it.** Before sending a hidden offer, the browser saves that dealer's offer and secret code, unprotected. If the website's answer gets lost, the dealer can send the same saved offer again. The app does not send an offer if the private backup cannot be safely saved, blocks empty or invalid amounts, and rejects a pending offer if the active dealer has changed. The website does not receive the offer or its secret code until the dealer shows it, and the server lets each demo dealer send or show only their own offers. Because demo sign-ins have no password, anyone who chooses that dealer acts as that dealer. People using the same browser share its saved information, even when they switch demo people. You can download a backup copy. An unfinished request form is saved in the current browser tab, separately for each demo person, until you send it or discard it.
- **Not built yet:** approvals by another person on your behalf, approvals designed to resist future quantum computers, recording times to fractions of a second, automatic keeping of stored data, sending signed messages to other apps, and automated tests that click through the website.
- **Not for real money.** Use only the test network and the pretend demo. Nobody independent has checked this app for use with real money.
