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

`apps/backend/src/modules/bosta`, on when `BOSTA_API_KEY` is set (`.env.template`). API: https://docs.bosta.co, specification at https://docs.bosta.co/api/api.yaml.

- Sending orders is not built yet: fulfilling through Bosta is refused with a clear message.
- Status updates: Bosta calls `POST /hooks/bosta` with `BOSTA_WEBHOOK_SECRET` in the Authorization header. The parcel is found by its tracking number; "picked up" marks the fulfillment shipped and "delivered" marks it delivered. Returns never do. The last status is kept in the fulfillment's `data` and shown on the order page in the admin.
- Canceling a fulfillment cancels the Bosta delivery first. If Bosta refuses, the fulfillment stays.
- Labels are read from Bosta when printed and never stored.
- Districts: `GET /store/delivery-areas?governorate=...` serves Bosta's public list, kept in memory for a day. Checkout saves the chosen one as `district_id` in the shipping address metadata; an area typed freely is accepted without one (the value is then empty).
- Bosta has no test environment in its documentation, so calls with the real key act on the client's real account.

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
