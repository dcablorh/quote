# Demo script (about 3 minutes)

There are two demos: a quick one in the browser on the pretend ledger, and the
real one on the Stellar test network that has already been run and recorded.

## 1. Browser demo (pretend ledger, no wallet)

Everything on this path uses the `local-sim` pretend ledger, and the screen
always shows a `LOCAL-SIM · simulated` badge. Hashes here are local demo
events, not Stellar transactions.

1. **The business opens a request.** Sign in as `Dana Okafor — Meridian Treasury
   (trader)`, open **New RFQ**, and keep the default XLM → USDC ticket: sell
   `1000` XLM, minimum receive `990` pretend USDC, all three dealers allowed, 300s / 300s
   / 300s windows, `100` USDC dealer deposit, 5% penalty for not opening an
   offer, 10% penalty for failing to settle, 0.10% fee. Open it. The **Collateral**
   page now shows `1000` XLM locked.
2. **Three dealers seal offers.** Switch to `Alex Chen — Northwind`, open the
   **Maker desk**, type `1001`, and press **Generate salt & commit**. Note the
   warning to download your backup. Switch to `Hana Ito — Helios` and seal
   `1000.5`. Switch to `Cole Mensah — Cobalt` and seal `999`. The terminal
   table shows only fingerprints, never prices.
3. **Close the sealing window.** In **Terminal → Simulation controls** press
   **+5m**. The request moves to the `REVEAL` step.
4. **Open the seals, with one cheat caught.** Alex opens `1001` from his saved
   backup. Hana opens `1000.5`. Cole types `998` instead of his real `999`, so
   the app rejects it as `COMMITMENT_MISMATCH` and marks him `invalid reveal`.
5. **Pick the winner.** Press **+5m**, then as Dana press **Finalize
   auction**. Northwind wins with `1001`. Cole loses 5 USDC of his deposit to
   the treasury and gets the rest back. Hana gets her full deposit back.
6. **Settle both sides at once.** Press **Settle atomically** and confirm. The
   receipt shows `1000.999` USDC net to the treasury (fee `0.001`), the ledger
   number and a hash. Northwind has `1000` XLM and paid `1001` USDC.
7. **Show the safety net.** Open a second request, seal one offer, let both
   windows run out, and press **Finalize**. The request becomes `expired`;
   pressing **Refund & close** returns the locked money.
8. **Point at the evidence.** The **Developers** page shows the protocol
   feature panel and the live test network status; **Analytics** shows the
   settled trade and its price improvement.

The same flow is covered by automated tests in `tests/e2e/api.test.ts`
(14 tests): sealing, bad reveal rejection, deterministic winner, all-or-nothing
settlement, repeat settlement refused, timeout refund, wrong-role refusal and
duplicate-request protection.

The USDC in the browser demo above is pretend money. The later test using Circle's practice USDC on Stellar is recorded in [CIRCLE_TESTNET_ASSET.md](CIRCLE_TESTNET_ASSET.md).

## 2. Real test network run (already done)

The same idea was run for real on the Stellar test network with the deployed
program `CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ`
(WASM fingerprint `8f69a8e8...66af0`). It used 20 confirmed transactions
and cost `695,318` stroops in total network fees. What happened:

1. Upload and deploy the program, create a test token, and fund the treasury,
   three dealers and a price signer.
2. The treasury opens one request with three allowed dealers.
3. Three dealers seal offers, one at a time, each locking a deposit.
4. All three dealers open their seals after sealing closes.
5. The best offer wins. A fresh reference price is published by the authorised
   signer, and the trade settles both sides in one transaction.
6. The honest losing dealer is refunded in full. The dealer whose offer was
   rejected is refunded less the penalty. The program is left holding nothing.

Every transaction hash, ledger number and fee is listed in the README and in
`docs/STELLAR_2026.md`. The raw run record stays on the machine that ran it at `.data/testnet-demo-verified.jsonl`.

To repeat this yourself, set `SEALQUOTE_TESTNET_CONTRACT_ID` to a deployed
program and use the `/testnet` page with funded test-network wallets:

1. Connect the treasury wallet and open a request naming the three dealers and
   the price signer.
2. Each dealer connects separately, creates a secret locally, downloads the
   backup, and signs a sealed offer.
3. After sealing closes, each dealer opens their offer. Try one altered offer
   to see it rejected.
4. The price signer publishes a recent reference price using a clearly marked
   demo value (no live market feed is connected yet).
5. The winning dealer signs settlement. The other dealers withdraw their
   refunds.
6. If a send times out, use **Check transaction** before sending again.

## 3. Standalone walkthrough

Open `docs/SealQuote.html` in any browser for a self-contained, clickable
explanation of the same auction. It is a teaching aid only: the simulated
clicks are labelled as such and are kept separate from the real test network
transaction list above.
