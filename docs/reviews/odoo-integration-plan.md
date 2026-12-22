# Odoo integration plan review

Reviewed the committed `full-stack...claude/work` diff at `e8a817d` (base `3d4e981`). The untracked `.claude/`, `draft 1 v2.pdf`, and `mvp-remaining-work.md` are outside the review.

### [P1] Preserve stock reduction until Odoo records a website shipment

`docs/ODOO-INTEGRATION-PLAN.md:89-91` says Medusa reduces `stocked_quantity` on fulfillment, then the next poll overwrites it from Odoo; the rule intentionally excludes website-order reservations. If Medusa fulfills an order while its Odoo delivery order remains unvalidated, Odoo on-hand has not yet fallen and its website reservation is excluded. The next one-minute poll can therefore restore the sold units to Medusa and permit overselling while staff wait to validate the Odoo delivery. The plan should define how shipped-but-not-yet-validated website orders stay deducted (or require/verify an atomic Odoo stock update before the next poll) and make the D6 staff-validation dependency explicit before treating the quantities as convergent.

### [P2] Give customer-created CRM leads a durable retry path

`docs/ODOO-INTEGRATION-PLAN.md:57,66-68` assigns partner and CRM-lead creation to the `customer.created` subscriber, but the only reconciliation described is for orders. If Odoo is unavailable or the process stops while a customer registers, the event can be lost; an order retry can ensure a partner exists, but the plan does not ensure the required CRM lead is created for a customer who never checks out. Add customer/lead reconciliation (or another durable retry mechanism) and define how it discovers missing leads. The “every flow is retried” guarantee currently overstates what the design covers.

The broader diff also contains the R2 file-provider changes already approved in their earlier review; no new R2 finding. The cart delivery-state issue is recorded in `cart-hardening.md` for this `claude/work` snapshot. No tests were run for this documentation/design review.

## Round 2 — plan recheck on `claude/work` (`ba47399`)

Rechecked only the plan changes in `ba47399` against Round 1.

The P1 is resolved: the stock rule now subtracts all open outgoing Odoo demand, including website orders, and adds back only website quantities still reserved in Medusa. Its four-stage table accounts for an order before Odoo sync, while both systems hold it, after Medusa fulfillment, and after Odoo validates delivery. A poll during the unvalidated interval therefore does not restore sold stock.

The P2 is resolved for registered customers: the five-minute reconciliation pass retries recent `has_account` customers missing an Odoo CRM lead, including customers who never order. The plan documents the 30-day automatic window and says longer outages require a manual wider-window run.

### [P2] Define CRM lead handling for guest checkout

The plan still lists checkout as an F1 customer-sync trigger and D8 says a website customer becomes both a contact and a CRM lead (`docs/ODOO-INTEGRATION-PLAN.md:15-18,58-59`). The customer workflow and reconciliation cover registered customers, while the text says a checkout guest only gets a partner through the order push. That leaves the CRM lead missing for guest checkouts. Either create/find the lead from the guest order flow and make it retryable, or clarify with Seif that D8/F1 require leads only for registered accounts.

No other new plan finding from this recheck. This is a plan review; no tests or live Odoo checks were run.

## Review: plan on `odoo` (`aafeb44`)

Reviewed the documentation-only diff `full-stack...odoo` (`d039f3d..aafeb44`), primarily `docs/ODOO-INTEGRATION-PLAN.md`. The prior draft findings named in the plan (stock after fulfillment, customer retry, guest CRM leads, HTTP credential transport, and JSON-RPC deprecation) are addressed in this version. Two issues remain, so **O-PLAN is not approved yet**.

### [P1] Do not add back Medusa reservations for draft card quotations

`docs/ODOO-INTEGRATION-PLAN.md:33-36,72,93-101` says an unpaid card order is an Odoo draft quotation; confirmation and its delivery flow happen only after Paymob capture. But the inventory rule calls an order “in Odoo” as soon as `odoo_sale_order_id` exists, then adds its Medusa reservation back to `stocked_quantity`. A draft quotation has no open outgoing stock move to subtract, so the poll can increase stocked quantity by the full Medusa reservation while Medusa still reports that reservation. For example, 10 on hand and 2 units reserved becomes stocked 12 / reserved 2, making all 10 appear available instead of 8. Odoo documents that its delivery is created after the sales order is confirmed ([sales quotation flow](https://www.odoo.com/documentation/20.0/applications/sales/sales/sales_quotations.html), [delivery workflow](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/shipping_receiving/daily_operations/receipts_delivery_one_step.html)). Add a pending-payment/draft stage to the table and only add back the portion of a Medusa reservation that is mirrored by open Odoo stock demand, rather than using the quotation ID as the test.

### [P2] Serialize partner and lead creation by customer identity

`docs/ODOO-INTEGRATION-PLAN.md:71-72,80-82` promises find-or-create by email/contact, but the only stated lock is per order. The `customer.created` workflow has no shared email-level lock, and two distinct order workflows for the same email also use different order locks. If registration and the first guest/registered checkout overlap, both can search before either creates the partner or lead, producing duplicates. Use one shared lock keyed by normalized email across customer and order workflows, or define an Odoo-side unique idempotency key/constraint that makes create atomic.

The plan’s registered and guest CRM retry paths, loopback-only HTTP allowance, and version-gated JSON-2 migration are otherwise clear. No Odoo code or tests were in this diff. **Do not start O-1 from this plan until the stock rule is corrected.**

## Recheck: `162f06a`

Reviewed the plan-only fix commit `162f06a` against `aafeb44`.

- **P1 resolved.** The add-back is now capped at the overlap between Medusa's live reservation and the units Odoo already counts for that order and SKU. A draft card quotation has no Odoo stock moves, so its Medusa reservation remains held. The added stages cover pending payment, partial/full Odoo delivery before Medusa fulfillment, and cancellation recorded on only one side. This matches Odoo's flow, where delivery follows sales-order confirmation ([sales flow](https://www.odoo.com/documentation/20.0/applications/sales/sales/sales_quotations.html), [delivery workflow](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/shipping_receiving/daily_operations/receipts_delivery_one_step.html)).
- **P2 resolved.** Customer and order workflows now share a Redis lock keyed by normalized email for contact and lead find-or-create. The documented order-lock-then-contact-lock order avoids a lock cycle, and the acceptance case covers concurrent same-email registration and checkout.

**Approved. No open problems in the plan recheck. O-1 may start.** O-0 still gates live connectivity and the remaining Odoo-specific settings. This was a documentation-only recheck; no tests or live Odoo calls were run.
