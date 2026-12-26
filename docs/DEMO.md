# Demo script (local-sim, under 3 minutes)

All steps use the local-sim ledger, visibly labelled `LOCAL-SIM · simulated`. Ledger hashes are local-sim events, not Stellar transactions.

1. **Treasury opens an RFQ.** As `Dana Okafor — Meridian Treasury (trader)` go to **New RFQ**. Keep XLM → USDC, 1000 XLM, min receive 990 USDC, all three makers eligible, 60s/60s/120s windows, 100 USDC maker collateral, 5% non-reveal, 10% default, 0.10% fee. Open. Note the locked 1000 XLM in **Collateral**.
2. **Three makers commit.** Switch to `Alex Chen — Northwind`, open **Maker desk**, enter `1001` and click **Generate salt & commit**. Note the local receipt and backup warning. Switch to `Hana Ito — Helios` → `1000.5`, and `Cole Mensah — Cobalt` → `999`. Show that the terminal table only shows commitment hashes, no prices.
3. **Advance to reveal.** In **Terminal → Simulation controls** press **+60s** (commit window closes). In the blotter the phase is now `REVEAL`.
4. **Reveal, with one invalid reveal.** Alex reveals `1001` from his local receipt. Hana reveals `1000.5`. Cole reveals `998` (altered) → rejected as `COMMITMENT_MISMATCH` and classified `invalid reveal`.
5. **Advance and finalize.** Press **+60s**. As Dana click **Finalize auction**. Winner is Northwind (`1001`), ranked first; Cole's collateral is penalised 5 USDC to the treasury and the remainder returned; Hana's collateral is refunded.
6. **Atomic settlement.** Click **Settle atomically** and confirm. The receipt shows the net receive `1000.999` USDC (fee `0.001`), ledger sequence and tx hash. Show **Collateral** balances: treasury received net + penalty, Northwind received 1000 XLM and paid 1001 USDC.
7. **Recovery path.** Create a second RFQ, commit one maker, advance past commit and reveal windows, finalize with no reveals → status `expired`; click **Refund & close** → escrow fully released.
8. **Evidence.** Open **Developers** for the protocol feature panel and **Analytics** for the settled trade with improvement bps. State clearly: local-sim only; testnet deployment and contract compilation are blocked.

## Verified equivalent (automated)
`tests/e2e/api.test.ts` runs this flow (three commitments, invalid reveal rejection, deterministic winner, atomic settlement, repeat settle rejected, no-reveal expiry and refund, cross-tenant 403, idempotent create).

## Wallet-signed Testnet rehearsal

Set SEALQUOTE_TESTNET_CONTRACT_ID to the deployed and verified SealQuote
contract. Prepare two compatible seven-decimal Testnet token contracts, a
treasury wallet, three maker wallets, and a separate reference signer. Fund
test assets and transaction fees before the rehearsal. The wallet console
displays a setup state until the public contract ID is configured.

1. In /testnet, connect the treasury wallet and open an RFQ with the three
   maker addresses and the reference signer. Record the finalized hash.
2. Each maker connects independently, generates a private salt, downloads the
   reveal backup, and signs a commitment. Store the plaintext backup privately.
3. After the ledger enters the reveal window, each maker submits the quote and
   salt. Include a deliberate altered quote in a dedicated recovery rehearsal.
4. Select the winner after reveal closes. The reference signer publishes an
   observed price denominated in buy base units per 10^7 sell base units, with
   its observation time in Unix seconds. Use an explicitly identified demo
   reference for rehearsal. A market feed integration remains outstanding.
5. The winning maker signs settlement. Each eligible losing maker withdraws
   its refund. Record each confirmed ledger, fee and transaction hash.
6. If a submission times out, use Check transaction before signing another.
   A recorded failure can be retried after its cause is addressed.

This sequence has not been run against a deployed Testnet contract.
