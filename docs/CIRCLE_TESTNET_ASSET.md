# Circle's practice USDC on Stellar

The separate **/testnet** page, where you approve actions with a Stellar wallet, now starts new trades with XLM and Circle's practice USDC. You can trade in either direction. Dealers put up the same practice USDC as a deposit.

**The main website demo is still a simulation.** Its **USDC (sim)** is pretend money kept by the website. It is not Circle's USDC. Trades in that demo are not sent to Stellar.

- Network: Stellar's practice network only (`Test SDF Network ; September 2015`).
- The account that issues this practice USDC: `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`.
- Practice USDC program: `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`.
- XLM program: `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`.
- Source: [Circle's official list](https://developers.circle.com/stablecoins/usdc-contract-addresses). Look under Stellar Testnet.
- Both tokens have 7 decimal places, so 1 USDC is 10,000,000 of the smallest units. To hold this practice USDC, a wallet must first agree to accept it from this exact account. Get practice USDC from [Circle's free test money page](https://faucet.circle.com/) and practice XLM for fees from Stellar Friendbot.

The form starts by offering to sell XLM and receive practice USDC, with practice USDC as the dealer's deposit. Swap the two token addresses to trade the other way. The form refuses other tokens for new requests. The program on Stellar itself has not changed, so someone using another tool can still create trades with other tokens.

Older requests, balances and saved dealer notes stay as they were. The page shows the tokens that were actually recorded for each request. The earlier tokens SQDEMO and SQQA are not USDC. Saved website demo trades still use pretend money and were not changed.

You can approve actions on the test-network page with the Freighter wallet in your browser.

## Test network run on 29 December 2026

This run used new accounts for the business, two dealers and the account that supplies the reference price. They were given practice money only. The program running the trades is the same one as before: `CDGAQEBLLSRHBUJ7XNOODHS43RXWVV4M5QOGQRFPO4EYR5M5VXKTHHMJ`.

| Case | Result | Stellar records |
| --- | --- | --- |
| Two dealers made offers, request 45806293659814 | 1 XLM was traded for 1.01 practice USDC. The dealer with the winning offer offered 1.01. | [open](https://stellar.expert/explorer/testnet/tx/2eb9ac045af777f179faf564a8d898fe2a260432385f0549c6db276241fb3d85), [choose winner](https://stellar.expert/explorer/testnet/tx/15a661bfe3b2b1ed9a5674d3b97297dac2b44cc1c88267ec7f6468a6ac1f7e55), [complete trade](https://stellar.expert/explorer/testnet/tx/5ac7148d047b5c31a01510e75f0d972aabe6f7d336acbef7ab2a1fea553613fe) |
| Losing dealer's deposit | 0.1 practice USDC went back to the dealer who lost | [return money](https://stellar.expert/explorer/testnet/tx/357d90c31536da30f6c62e6a07d81e92b8949d6db1363b2c75214750cfe4be1b) |
| Invalid attempts | The original report says a trial run refused a trade between the same token (error 2) and refused showing an offer too early (error 4). Neither was sent to Stellar. | No Stellar transaction |
| No offers, request 229565360046793 | The request ended without an offer, and 0.25 XLM went back to the business | [open](https://stellar.expert/explorer/testnet/tx/513b2405ed366123ba6e3ee3fcae41202825df0afdbc392700fa2063e9315af7), [end request](https://stellar.expert/explorer/testnet/tx/345e9bd5343f5e46d8663ec2c95a40ce07cba2b76129ea470deef926ac97aad4), [return money](https://stellar.expert/explorer/testnet/tx/d8a38d07e3df733e1655c4abcfbc16c1a1198ff87e5565fd44f3f736a41e741d) |

Reading Stellar afterwards showed the first request completed and the second one ended without a trade. Neither still held the business's money. The original tester reported these practice USDC balances after the run: business 1.0100000, first dealer 2.5000000, second dealer 0.4900000, totalling 4.0000000.

These transactions were sent by a script to Stellar's practice network. The original tester did not approve transactions through the Freighter wallet in a browser during this run.

Separately, the earlier request 8807799943069 used a different test token, SQQA, and completed successfully. Its [completed trade](https://stellar.expert/explorer/testnet/tx/df0920bfe5eb6a3f1a9ce3d499a89f1a1c93e1c1a5c59fdb7f64351cc0d3f75b) remains a record of that other token, not Circle's USDC.

## Trading the other way and current trading fees

A second test on 29 December used the same 4 practice USDC held by the three test wallets. Request `174567240450667` traded **0.50 of Circle's practice USDC for 0.51 XLM**, with two dealers making offers. The dealer who lost got their practice USDC deposit back. Stellar records: [open](https://stellar.expert/explorer/testnet/tx/07a58fc3576f61e4390d891cdf56de4e57d04b254718f2bd5c417f17f5f7838a), [complete trade](https://stellar.expert/explorer/testnet/tx/83a486994e2accb8c5e081d693a50a90e9dab4e4a17e835a4fb9ab5cdeec10bc), [return losing dealer's deposit](https://stellar.expert/explorer/testnet/tx/af1e00dfd06ae85feb196cede738688b32ee81a160ecafa8f51d491d0a85217a). Afterwards the trade was completed and the program no longer held the business's locked money. The practice USDC added up to 4: business 0.51 + first dealer 2.50 + second dealer 0.99. The original tester reported that no additional test money was requested. A script sent these transactions to Stellar's practice network.

New requests made through the test-network page or this app's connection code now require a trading fee of zero. If a trade has a fee, the program on Stellar takes it from the dealer's offer and keeps it, because the program has no way to send that fee to anyone. The app now refuses a trading fee above zero before asking a wallet to approve the trade or trying the action on Stellar. People still pay Stellar's own fee for each transaction. Older requests keep the trading fee they were created with, show that fee, and can still be completed or refunded. The program on Stellar itself has not changed, so someone calling it directly can still create a trade with a fee. The main pretend-money demo still uses its existing fees.
