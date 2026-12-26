# Safety, trust and recovery

## Who is involved

- **The business (taker):** locks the thing it wants to sell and asks for
  prices. It wants offers hidden until the end and both sides of the trade to
  happen together or not at all.
- **Dealers (makers):** lock a deposit and send sealed offers. Their secrets
  are the codes behind their seals and any price they have not opened yet.
- **Risk, approver and admin:** set limits, approve counterparties and handle
  problems.
- **The operator:** runs the website, the background checker and, later, a
  helper that pays network fees on the test network.

## What is public and what is secret

| Thing | Who can see it | Notes |
| --- | --- | --- |
| Request terms, deadlines, deposit, penalties | members involved | frozen once opened |
| Sealed offer fingerprint | members involved | ties the request, dealer, assets, amounts and secret together |
| Secret code and unopened price | only the dealer's browser | never sent to the server before opening, never written to logs |
| Opened offer | anyone involved, after opening | shown on screen |
| Session cookie | the browser | httpOnly, SameSite=Strict; demo login only |
| Audit trail | the organisation, admins see all | no secrets written down |

Offers are only hidden until they are opened. There is no permanent privacy.

## What was tested to be safe

- **Copied seal, wrong network or wrong dealer:** refused, because the
  fingerprint covers all of those details.
- **Opening too early or too late:** refused by the ledger clock, not the
  browser clock.
- **Sealing twice:** refused; each dealer gets one active seal per request.
- **Changed or broken opening:** marked invalid, the price is not shown, and
  the published penalty applies.
- **Settling twice:** refused; the request is no longer in the right step.
- **One side fails to pay:** nothing moves. All checks happen before any money
  changes hands, and the Rust test proves a failed second payment rolls back.
- **Old or odd reference price:** settlement pauses; refunds stay available
  after the grace window.
- **Reading another organisation's data:** refused by the server; covered by
  tests.
- **Actions without permission:** every action needs a signed-in member with
  the right role, and the right organisation; covered by tests.
- **Sending the same "open request" twice:** the first answer is returned
  instead of creating a second request.
- **Duplicate ledger events:** the background checker flags them.
- **Secrets in the code repository:** `node scripts/lint.mjs` scans for private
  keys and Stellar secret seeds.

## What is still weak

- Demo login has no passwords, two-factor check or session rotation.
- Secrets are kept in the browser's `localStorage` without encryption. A
  stolen laptop can read them. The screen warns and offers a backup download.
- No rate limiting on the API.
- No separate anti-forgery token; relies on SameSite=Strict and JSON-only
  writes.
- No signed notices sent to other apps.
- No independent security or legal review.

## Recovery

- **Lost secret code:** the offer cannot be opened, and the published penalty
  applies. Nobody can recover it because the server never had it.
- **Stuck settlement or old price:** the winner can be marked as default after
  the grace window; the business's locked money is returned and the penalty
  applied.
- **Broken saved data:** delete `.data/store.json` or run
  `node scripts/seed.mjs` to reset the demo. Only demo data is lost.
- **Test network send times out:** treat it as unknown, check the ledger for
  the transaction, then decide whether to send again.

## Storage limits

The browser demo keeps the last 500 audit entries and all ledger events. A demo
reset clears requests and events. A production retention plan is not defined
yet. The background checker lists rule problems it finds, but there is no
monitoring dashboard or alerting yet.
