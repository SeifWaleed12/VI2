# Bosta: connection, status updates, canceling, labels, districts

- Branch `claude/bosta`, base `0a868ef` (`origin/full-stack`). Author: Claude.
- One commit: the provider module, its routes, the admin panel, the checkout districts, tests, docs, this file.

## Decided by Seif (2026-12-30)
Build the parts the client's answers cannot change. Sending orders to Bosta waits for the answers below.

## What it does
- `src/modules/bosta`: fulfillment provider `bosta_bosta`. Cancels at Bosta; refuses to create a delivery for now.
- `src/api/hooks/bosta` and `src/lib/bosta-updates.ts`: Bosta's status updates move the fulfillment to shipped and delivered (which awards Vi2 Points). Repeated, late and simultaneous updates are safe.
- `src/api/admin/fulfillments/[id]/bosta-label`: the label as a PDF, for admins and managers.
- `src/admin/widgets/order-bosta-widget.tsx`: status, failure reason and "Print label" on the order page.
- `src/lib/delivery-areas.ts`, `/store/delivery-areas`, and the checkout's area field: district suggestions in English and Arabic.
- Five governorates were missing at checkout and in saved addresses, and are added: Kafr El Sheikh, Damietta, Matrouh, New Valley, South Sinai. North Sinai stays out, because Bosta does not deliver there.
- Everything except the districts is off until `BOSTA_API_KEY` is set. Production then also needs `BOSTA_WEBHOOK_SECRET`.

## Checks
- Backend unit tests, both typechecks and both lints pass. Storefront: 617 of 617 tests pass.
- HTTP: all 20 specs, three at a time, 161 of 163 passed, `bosta.spec.ts` 8/8 against a stand-in for Bosta. The other two are the MFA tests in `security-boundaries.spec.ts`: my local runner did not set `AUTH_MFA_ENCRYPTION_KEY` (CI does). They pass with a dummy key.
- Running backend and storefront on a new database with a made-up key: starts, registers the provider, serves Bosta's real district list (26 governorates at checkout, English and Arabic), accepts and refuses status updates correctly, and shows the parcel on the admin order page. Bosta answered the made-up key with its own "invalid API key" error, and staff saw only a general message.
- From a worktree under `.claude`, the storefront's `npm test` finds no tests on Windows; run `npx jest --testMatch "**/src/**/__tests__/**/*.test.[jt]s"`.

## Not checked
- Anything with the client's account: a real label, cancellation or status update. The format of Bosta's label answer is only loosely documented; both likely forms are read.
- Whether Bosta repeats a status update that got no answer. If one is lost, staff can still use "Mark as delivered".
- Choosing a suggestion on a real phone.

## Known limits
- An area that is not on the list is still accepted, so no order is lost. Such an order will need its district chosen before it can be sent to Bosta.
- The saved-address form in the account has no suggestions.
- `AGENTS.md` section 2 still says Bosta is not released; changing it needs Seif's yes.
- Not from this branch: on a brand-new database `db:migrate` reports "No store exists" from the seed script, because Medusa creates the store at first start. Running `setup-egypt-store.ts` afterwards works.

## Questions for the client
Needed before sending orders can be built:
1. Delivery price: one price, a price per area, or Bosta's own charge? Free above some order value?
2. Are orders sent automatically, or after staff check and pack them?
3. Pickup address, contact name and phone. Does Bosta collect every day or on request?
4. Cash on delivery: from day one? Extra fee, maximum value, phone confirmation?
5. How is the parcel size chosen (small, medium, large, bulky)?

Can follow: the contract's price list, opening the parcel before accepting, refused orders and Flex Ship, returns and exchanges, insurance, escrow deposits.

## Data changed outside git
None left. Tests and the live check used their own local databases, which were removed.

## Prompt for the reviewer
```
Review branch claude/bosta in D:\e commerce\VI2 FInal\vi2 (GitHub SeifWaleed12/VI2).
Read docs/reviews/bosta.md first, then: git diff origin/full-stack...origin/claude/bosta
Use your own worktree and run npm install inside it. No junctions. Do not change code or open .env files.

Check:
1. Nobody but Bosta can change an order through /hooks/bosta, and no return, late or repeated update marks an order shipped or delivered wrongly.
2. A fulfillment is never canceled in Medusa while its Bosta delivery may still be active.
3. No key, customer address or Bosta error text reaches the browser or is stored; labels need a staff login.
4. Checkout still works when Bosta's district list is unavailable, and a changed address never keeps an old district.
5. The tests fail if the change is removed; nothing is over-built.

Run from apps/backend: npm test, npm run typecheck, npm run lint, and the HTTP spec bosta.spec.ts. From apps/storefront: npm test, npm run typecheck, npm run lint.
Write docs/reviews/bosta-review-1.md (file:line, what goes wrong, blocker / should-fix / nit, smallest fix), commit only that file to claude/bosta and push it.
```
