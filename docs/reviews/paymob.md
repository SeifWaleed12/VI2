# Paymob card payments, backend

- Branch `paymob` (name chosen by Seif), base `0a868ef` (`origin/full-stack`). Author: Claude.
- One commit: the payment provider, its wiring, tests, docs, this file.

## Decided by Seif (2026-12-29)
Cards only for now. Paymob's hosted page. Money is taken at once. The order exists only after
the payment succeeds. Sold out after payment: refund automatically. Cash on delivery comes later.

## What it does
- `src/modules/paymob`: provider `pp_paymob_paymob`. Starts the payment, asks Paymob whether the
  money arrived before Medusa accepts it, refunds in full or in part. A refund that gets no answer
  is not repeated: Paymob's refunded total decides whether it happened.
- `src/api/paymob-checkout.ts`: takes the payer's details from the cart, drops payment data sent by
  the browser, and links the cart to the signed-in customer (Paymob's callback has no login). It
  also passes on the callback's signature, which Paymob puts in the address and Medusa leaves out.
- `src/subscribers/refund-unmatched-paymob-payment.ts`: returns money paid on the page of a cart
  that has since changed. Medusa has deleted that session, so no order can come from it.
- `src/jobs/reconcile-paymob-payments.ts`: every 30 minutes, finds paid carts without an order.
- `remove-abandoned-carts.ts`: keeps a cart whose payment was taken and not fully returned.
- Off until all five `PAYMOB_*` settings are set. Production checkout is still blocked.

## Checks
- Backend unit tests, typecheck and lint pass.
- HTTP: `paymob.spec.ts` 8/8 against a stand-in for Paymob. All 20 HTTP specs were run four at a
  time: 162 of 163 tests passed. The other, the 40-request burst in `audit-hardening.spec.ts`,
  failed under that load and passed when the file was rerun alone (7/7).
- Running backend on a new database with made-up keys: starts, registers the provider, asks for
  missing details, reaches Paymob, gets 401, and shows the shopper a general message only.

## Not checked
- A real test payment, callback or refund: there are no Paymob keys yet. Field names come from
  Paymob's documentation. To confirm first: that `order.merchant_order_id` carries our reference,
  that the lookup of an unpaid order answers 404, and that `expiration` is in seconds.
- Refunds with a low Paymob balance. Paymob can refuse them; the server log then says so.
- The storefront: it does not use Paymob yet (workboard SF 8).

## Known limits
- A refund made in the Paymob dashboard does not reach Medusa.
- If a callback is lost and the cart also changed after the link was opened, nothing finds that payment.
- `AGENTS.md` section 2 still says Paymob is not released; changing it needs Seif's yes.
- When production checkout opens, `pp_system_default` must stay refused there: it takes no money.

## Data changed outside git
None. Tests and the live check created and dropped their own local databases.

## Prompt for the reviewer
```
Review branch paymob in D:\e commerce\VI2 FInal\vi2 (GitHub SeifWaleed12/VI2).
Read docs/reviews/paymob.md first, then: git diff origin/full-stack...origin/paymob
Use your own worktree and run npm install inside it. No junctions. Do not change code or open .env files.

Check:
1. No path places an order without Paymob's own answer for that session's order, amount and currency.
2. No path keeps money without an order, or refunds a good payment: sold out, changed cart, repeated
   or forged callback, Paymob not answering, two requests at once.
3. No secret or customer detail reaches the browser, the stored session or the log.
4. A signed-in customer's order is theirs when only the callback completes it; other carts stay closed.
5. The tests fail if the change is removed; nothing is over-built.

Run from apps/backend: npm test, npm run typecheck, npm run lint, and the HTTP spec paymob.spec.ts.
Write docs/reviews/paymob-review-1.md (file:line, what goes wrong, blocker / should-fix / nit,
smallest fix), commit only that file to paymob and push it.
```
