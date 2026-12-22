# Odoo orders review

Scope: `c41d055..0080a5b` on `claude/odoo-orders`; reviewed commit `0080a5b` only.

## Findings

- **[P2] Include the customer's delivery address in Odoo.** The approved integration plan lists address in the customer fields for F1. `ORDER_FIELDS` loads only the shipping recipient's name, last name, and phone; `pushContact` passes only name, email, and phone; `upsertContact` creates only those fields. The sales order creation also sets only `partner_id`, so Odoo receives no shipping address for a guest's order (and registered customers' addresses are likewise ignored). Staff therefore cannot use the Odoo sales order/contact as the address source for dispatch. Send the order's shipping address to an Odoo delivery/contact address using the agreed field mapping, and cover a guest order and an order whose shipping address differs from the registered customer's saved address.

## Review notes

- The shared email lock and per-order lock keep the find-or-create sequence serialized; the idempotent lookups and retry path appear consistent with this commit's scope.
- The line construction uses Medusa item prices, original shipping, and the aggregate discount as specified. The unit tests and the author's live fake-Odoo checks are reported in the handoff; I did not rerun them or test against real Odoo.
- O-0 remains a pre-merge gate for the real Odoo version, address/field behavior, and service products `WEB-SHIPPING` / `WEB-DISCOUNT`.

One actionable requirement gap remains.

## Round 2

Reviewed only `9400d71`.

- **Round 1 P2 resolved.** A new contact receives the order address, and each order gets a matching or newly created delivery child partner assigned through `partner_shipping_id`. Existing contact addresses are left intact, while an order with a different destination gets its own delivery partner. The storefront stores the Egyptian governorate in Medusa's `city` field, which this change passes through to Odoo's `city` field.
- The added service and push tests cover address creation/reuse, a changed order address, and the sales order shipping partner. The handoff reports them passing; I did not rerun tests or verify against a live Odoo instance.
- **No new code findings.** O-0 remains the pre-merge live check for Odoo's address fields and country lookup, alongside the existing service-product gate.
