# Official Stellar Testnet USDC for new auctions

SealQuote's new wallet-signed RFQ form uses Circle's official Stellar Testnet USDC with XLM, and requires the same USDC contract for collateral. Either trade direction is supported.

- Network: Stellar Testnet only (`Test SDF Network ; September 2015`).
- Issuer: `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`.
- USDC Stellar Asset Contract: `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` (derived by the Stellar SDK from the official issuer and Testnet passphrase).
- Native XLM Stellar Asset Contract: `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`.
- [Official Circle asset registry](https://developers.circle.com/stablecoins/usdc-contract-addresses), Testnet section.
- Both Stellar assets use 7 decimal places. 1 USDC = 10,000,000 base units. Establish an exact issuer trustline on each account that needs to hold USDC, then fund the wallet with [Circle's Testnet faucet](https://faucet.circle.com/). XLM for transaction fees comes from Stellar Friendbot.

New tickets default to XLM sell, Circle USDC buy, Circle USDC collateral. Reverse the sell/buy identifiers for the opposite direction. The console rejects other token identifiers for new tickets, but does not change the existing general-purpose auction contract. Other clients can still choose other assets under the deployed contract rules. Historical requests, balances, receipts and settlements are not relabelled or moved: the evidence panel displays the actual stored token IDs, and previous SQDEMO/SQQA assets remain distinct from USDC. Local simulation continues to be explicitly labelled and does not represent Circle balances.

The Testnet console is wallet-signed using Freighter; connecting a wallet and signing in the browser are separate from an SDK-driven chain verification. No mainnet transactions are attempted.

## Verified new Testnet run (29 December 2026)

A dedicated treasury, two maker accounts and a reference oracle were newly generated and funded using Testnet assets only. Funding used the exact Circle issuer; neither the historical RFQ nor any other user's wallet was used. The deployed auction contract remains unchanged: `CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ`.

| Scenario | Confirmed outcome | Public ledger evidence |
| --- | --- | --- |
| Competing dealer quotes, RFQ 45806293659814 | 1 XLM exchanged for 1.01 official Circle USDC, two valid reveals, highest quote selected | [open](https://stellar.expert/explorer/testnet/tx/2eb9ac045af777f179faf564a8d898fe2a260432385f0549c6db276241fb3d85), [winner selection](https://stellar.expert/explorer/testnet/tx/15a661bfe3b2b1ed9a5674d3b97297dac2b44cc1c88267ec7f6468a6ac1f7e55), [settlement](https://stellar.expert/explorer/testnet/tx/5ac7148d047b5c31a01510e75f0d972aabe6f7d336acbef7ab2a1fea553613fe) |
| Losing maker refund | USDC collateral returned to its recorded owner | [refund](https://stellar.expert/explorer/testnet/tx/357d90c31536da30f6c62e6a07d81e92b8949d6db1363b2c75214750cfe4be1b) |
| Invalid trade / premature reveal | Same-asset pair failed contract simulation (error 2); reveal before commit close failed simulation (error 4). Neither invalid transaction was submitted. | RPC simulation, no transaction hash |
| No-bid RFQ 229565360046793 | Separate request expired with no valid bid; 0.25 XLM returned to the treasury | [open](https://stellar.expert/explorer/testnet/tx/513b2405ed366123ba6e3ee3fcae41202825df0afdbc392700fa2063e9315af7), [expire via finalization](https://stellar.expert/explorer/testnet/tx/345e9bd5343f5e46d8663ec2c95a40ce07cba2b76129ea470deef926ac97aad4), [refund](https://stellar.expert/explorer/testnet/tx/d8a38d07e3df733e1655c4abcfbc16c1a1198ff87e5565fd44f3f736a41e741d) |

The final contract state was read back: competing RFQ Settled, no-bid RFQ Expired, both taker escrows zero. The exact dedicated Circle USDC balance reconciled: treasury 1.0100000, maker A 2.5000000, maker B 0.4900000; total 4.0000000. The test used SDK-signed transactions on real Stellar Testnet, not the local simulation. Browser Freighter signing was not exercised during this run.

Separately, the earlier QA RFQ 8807799943069 used an explicitly distinct custom SQQA asset and settled successfully. Its [transaction](https://stellar.expert/explorer/testnet/tx/df0920bfe5eb6a3f1a9ce3d499a89f1a1c93e1c1a5c59fdb7f64351cc0d3f75b) remains historical custom-token evidence, not Circle USDC evidence.
