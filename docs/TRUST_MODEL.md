# Trust model, security and recovery

## Assets and actors
- **Taker treasury**: locks sell asset; wants sealed bidding and atomic settlement.
- **Makers**: lock collateral and submit sealed quotes; secrets are their salts and unrevealed prices.
- **Risk/approver/admin**: manage limits, counterparties and settlement actions.
- **Operator**: runs the web app, worker and (eventually) testnet relayer.

## What is public, secret, trusted
| Item | Visibility | Notes |
| --- | --- | --- |
| RFQ terms, deadlines, collateral, penalties | public to eligible members | frozen at open |
| Commitment hash | public to eligible members | binds network, contract, RFQ, maker, pair, amounts, salt |
| Salt, unrevealed receive amount | client only (`localStorage`) | never logged, never in API responses before reveal |
| Revealed quote | public after reveal | disclosed in UI |
| Session cookie | httpOnly, SameSite=Strict | demo directory auth only |
| Audit log | org-scoped; admin sees all | no salts or secrets recorded |

## Threats considered
- **Copied commitment / wrong network / wrong maker**: rejected because preimage includes network, contract, RFQ, maker, pair and both amounts (unit tested).
- **Early or late reveal**: rejected by ledger-time window checks, not browser time.
- **Double commit / replacement**: one commitment per maker per RFQ, rejected at 409.
- **Malformed or altered reveal**: classified invalid; the price is not exposed and the non-reveal penalty applies.
- **Double settlement**: second attempt rejected because status is no longer finalized.
- **Failed settlement leg**: all checks precede mutation; insufficient buy asset leaves balances and escrow untouched.
- **Stale or deviating reference feed**: settlement pauses; refunds after grace remain available.
- **Cross-tenant reads**: RFQ visibility limited to taker org and eligible makers (e2e 403 test).
- **Unauthorized mutations**: every mutation requires a member, role permission and (for taker actions) taker org membership (e2e 403 tests).
- **Replay of create**: `Idempotency-Key` returns the first stored response (e2e test).
- **Duplicate ledger events**: worker flags duplicate `(network, txHash, eventIndex)` and non-monotonic sequences.
- **Secrets in repo**: `scripts/lint.mjs` scans for private keys and Stellar secret seeds.

## Known weaknesses in this build
- Demo authentication has no passwords, MFA or session rotation.
- localStorage is not encrypted; a compromised device can read salts. UI warns and offers backup download.
- No rate limiting on API routes.
- No CSRF token; mitigated partially by SameSite=Strict and JSON-only writes.
- No outbound webhook signing.
- No independent security review or legal review has been performed.

## Recovery
- **Lost salt**: the bid cannot be revealed; the published non-reveal penalty applies. Operator cannot recover it because it is never stored server-side.
- **Stuck settlement / stale oracle**: the winner menu offers mark-default after grace; taker escrow is refunded and the penalty applied.
- **Corrupt store file**: delete `.data/store.json` (or run `node scripts/seed.mjs`) to reseed local-sim demo data. This is destructive to local demo state only.
- **Testnet failure**: treat submission timeout as unknown and query the ledger before retrying; not yet implemented.

## Retention
Local-sim store keeps the last 500 audit entries and all ledger events; demo reset clears RFQs and events. Production retention policy is not defined.

## Operational monitoring
`apps/worker` reconciliation exposes invariants and an exception queue. No metrics backend or alerting exists yet.
