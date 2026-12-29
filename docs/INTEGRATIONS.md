# Integration Reference

## General Contract

External integrations must be isolated, validated, timeout-aware, retry-safe, idempotent where applicable, safely logged, and independently testable.

Handle:
- Timeouts
- Network failures
- Invalid credentials
- Rate limits
- Invalid responses
- Partial failures
- Duplicate events
- Retries

Never use infinite retries.

Map provider failures into internal error categories and never expose raw provider errors to customers.

## Odoo

Parked 2026-11-01: the client postponed this integration, and it will return. Medusa holds stock until then. Do not build it until the owner releases it.

Intended primary role: inventory, with invoice/accounting only if explicitly required.

Potential responsibilities:
- SKU mapping
- Product mapping
- Stock availability/updates
- Out-of-stock handling
- Synchronization logging
- Retry/recovery

If Odoo becomes authoritative for inventory, define source, synchronization direction, conflict behavior, failure behavior, and recovery.

Do not invent ownership rules.

## Paymob

Card payments: `apps/backend/src/modules/paymob`, on when the five `PAYMOB_*` settings are set (`.env.template`) and Paymob is added to the Egypt region in the admin.

- The storefront starts a `pp_paymob_paymob` payment session and sends the shopper to its `data.checkout_url`. Paymob returns them to `/checkout`.
- An order needs Paymob's own answer that the money arrived. Paymob's callback and the shopper's return only trigger that check.
- Sold out after payment, or paid on the page of a cart that has since changed: refunded automatically. A failed automatic refund is an error in the server log and needs a refund in the Paymob dashboard.
- A lost callback is recovered by a job every 30 minutes, for payments up to 24 hours old.
- Refund orders in the Medusa admin. A refund made in the Paymob dashboard does not reach Medusa.

Credentials remain server-side.

Payment success is server-side authoritative.

Webhook/callback processing must verify authenticity where supported, validate payloads, be idempotent, handle duplicate/success/failure/cancellation/expiration events, and prevent duplicate payment/order effects.

A network timeout is not automatically payment failure.

COD is a separate payment flow.

## Bosta

Use a fulfillment-provider abstraction.

```text
Medusa Order
    ↓
Bosta Provider
    ↓
Shipment
    ↓
Tracking Number
    ↓
Medusa Fulfillment / Tracking
```

Do not hard-code undocumented statuses. Verify current provider documentation before implementing mappings.

Shipment creation must be idempotent where duplicate requests are possible.

## Search

Medusa's Search module on PostgreSQL (`apps/backend/src/search/product.ts`). No Meilisearch. The index is derived data: a search failure must not corrupt commerce data. Contract: `CATALOG-CONTRACT.md`.

## Email (Resend)

`apps/backend/src/modules/resend-notification`, on when `RESEND_API_KEY` and `RESEND_FROM` are set. Sends invites, password resets, email-change links and order emails.

## Storage

Keep private storage credentials server-side.

Separate public product media from private assets with appropriate access policies.

## Testing

Mock providers for business-logic tests.

Use integration/sandbox tests for provider contracts where available.

Cover success, failure, timeout, duplicate event, retry, invalid response, authentication failure, and partial failure.
