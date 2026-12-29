# Workboard

Open work and owner decisions only. Claim a task (Owner, Status) before editing files, and remove its row when it is merged. The working flow is in `AGENTS.md` section 6. Finished history: `docs/archive/WORKBOARD-history.md`.

## In progress or in review

| Task | Owner | Branch | Status |
|---|---|---|---|
| Paymob card payments, backend | Claude | `paymob` | in review, handoff `docs/reviews/paymob.md` |
| Docs and instruction cleanup | Claude | `claude/docs-detox` | in review, handoff `docs/reviews/docs-detox.md` |

## Waiting on Seif or the client

| Item | What is needed |
|---|---|
| Paymob account | Backend code for cards is in. Needed: test keys and card integration ID in `apps/backend/.env`, a public tunnel address, then a real test payment and refund. Production checkout stays disabled until those work. |
| Cash on delivery | Seif will give the rules (fee, order limit, phone check). |
| Bosta | Seif is collecting information. Do not build, stub or guess. |
| Odoo | Parked by the client (2026-11-01), will return. `claude/odoo-orders` and `odoo` stay unmerged and untouched. Earlier notes are in the history file. |
| Egyptian VAT rate | Unknown. Prices are tax-inclusive with a 0% rate until it is set in Admin. |
| Image storage (R2) | Code is in. Client account: buckets `vi2-media-dev` and `vi2-media`, public URL, CORS, API token, then the `S3_*` settings and a live upload check. |
| Email (Resend) | Code is in. Client account, verified domain, sender address, API key, then a live check of reset and order emails. |
| CART-5: limit cart creation per visitor | Not built (2026-10-16). Needs the production proxy setup first. Suggested: 30 carts per 15 minutes per IP. |
| Guest account provisioning, expiry dates, analytics | The requirements ask, `MVP-SCOPE.md` does not include them. Decide. |
| Business and policy pages | Approve bilingual wording and give business facts (drafts in `docs/drafts/`). Legal and native Arabic review pending. |
| Arabic category labels | Native speaker review of the 38 labels. |
| Cart audit findings without a decision | A signed-in shopper's cart stays a guest cart until checkout; a guest cart id in the browser gives read access to that cart's email and address (Medusa default). Decide whether to change either. |
| Manual acceptance | Shop, footer and policy pages, RD-6 and account page: real touch, screen reader, native zoom, Firefox and Safari, and the two separate outage retries (`docs/reviews/storefront-rd6-regression.md`). |
| Real Redis cache check | Edit a product in Admin against a real Redis and confirm the next `/store/products` read shows it. No test covers this. |

## Open tasks

| Task | Owner | Status | Notes |
|---|---|---|---|
| Core 4: load the real supplement catalog | - | blocked | Needs an Odoo export or a CSV from Seif. Brands come with the import. |
| SF 2: categories page and mega menu | - | on hold | Reverted at Seif's request (2026-10-11). Do not restart without new direction. |
| SF 3: key-metrics bar, supplement facts, video | - | check first | A nutrition label was added since this was written; see what is still missing. Video source unconfirmed. |
| SF 5: frequently bought together | - | blocked | Seif to say who picks related products. |
| SF 7: checkout district autocomplete | - | blocked | Needs a confirmed district dataset. |
| SF 8: payment choice and failure messages | - | after `paymob` is merged | Send the shopper to the session's `checkout_url`, handle the return to `/checkout`, and the messages in RD 2.4. |
| SF 9: order detail and tracking page | - | blocked | Needs Bosta tracking. |
| SF 10: Arabic/RTL pass | - | blocked | Needs the real catalog. |
| Admin-managed selection for the Trending Products strip | - | open | Requested by Seif, not built: the home page passes the general product list to `TrendingNow`. |
| Homepage critique F1, F2 | - | check first | F1: "Most-loved at Vi2" wording claims popularity. F2: `ProductCard` does not use the result of `addItem`. |
| Remove the shop-link `prefetch={false}` workaround (N1) | - | after the next Next.js upgrade | `components/LocaleLink.tsx`. Keep only if category and search page titles still go stale. |
| Sign-up email verification | - | needs Seif's go | Today anyone can register with an address they do not own. |
| "Your email was changed" notice after confirmation | - | check first | The old address is told when a change is requested. |
| Products without a photo (`claude/empty-image`) | - | check first | PR #14 was closed without merging. Confirm whether anything in it is still needed. |

## Before launch

Deployment steps and backups: `docs/DEPLOYMENT.md`. Personal-data licence: Egypt's PDPL may require a licence and a registered data protection officer before launch; ask a lawyer.

Also needed: an edge rate-limit policy for the public catalog reads (`CATALOG-CONTRACT.md`), and production hosting (Coolify, Cloudflare proxy, domains, PostgreSQL, Redis).

## Architecture debt

| Item | Area | Problem found | Status |
|---|---|---|---|
| AD-10 | Type casts | `as never` / `as unknown as` at native handler and SDK boundaries. | Partly fixed: the 13 return routes, token refresh, MFA verify, the points subscriber and storefront region/category services are typed. Seven casts remain where Medusa's generated query types lack a field or filter the code uses (`allocate-order-line-stock`, `remove-abandoned-carts`, `catalog-ranking`, `order-received-email`, `store/orders/[id]`). |

Not reviewed in depth: `CreateAccountClient.tsx`, `GlobalSearch.tsx`, `cart-provider.tsx`, `admin/routes/brands/page.tsx`.

## Decided (by Seif)

| Decision | Date |
|---|---|
| MVP has exactly two roles: `admin` (full access) and `manager` (the Catalog Manager role). More roles are Phase 2. | 2026-10-06 |
| Login is email and password only. Phone OTP and OAuth 2 are Phase 2. | 2026-10-06 |
| One Claude session reviews; every other session is an author. Replaces the Claude/GPT split. See `AGENTS.md` section 6. | 2026-12-21 |
| Code follows clean architecture and SOLID as written in `AGENTS.md` section 4.1. | 2026-10-06 |
| One review per task, never batched. An author does not start the next task until the current one is merged or Seif says otherwise. | 2026-10-06 |
| Quick-variant merged with R3-1 and R3-2 accepted as known limitations; no further changes. | 2026-10-06 |
| Superseded on 2026-11-01: Odoo is parked and Medusa holds stock until it returns. Managers may change `manage_inventory` and `allow_backorder` through direct edits and CSV imports, and may edit stock quantities, inventory items and their variant links. Hand-editing reservations and stock locations stays admin only. | 2026-10-06; amended 2026-11-01 |
| Passwords for staff and customers: at least 8 characters, nothing more. | 2026-10-06 |
| Sign-in is blocked for 15 minutes after 5 attempts, per account (staff and customers). Wrong current passwords on "change password" count too. | 2026-10-06 |
| Staff invites go out with the dashboard's "Copy invite link". The SendGrid email code stays but is off; no paid email provider for now. | 2026-10-06 |
| Customers get "change password" and "forgot password" (by email). The reset email is only delivered once an email provider is configured. | 2026-10-06 |
| Store is Egypt only: EGP, one Cairo warehouse, one delivery option at a flat 70 EGP until Bosta; Medusa's starter demo data is removed. Prices are entered including tax while the VAT rate is open. | 2026-10-09 |
| Redis holds the cache, locks, event bus and workflow engine whenever `REDIS_URL` is set (store-read caching added on `claude/redis-dev`, 2026-10-17); production runs PostgreSQL and Redis as Coolify resources. | 2026-10-06 |
| Managers may allocate stock to an order line ("Allocate items"), never more than the line still needs; they cannot reserve or release stock by hand. | 2026-10-06 |
| New variants keep the stock settings the form sends. As clarified on 2026-11-01, managers may also change inventory tracking/backorder settings on existing variants through direct edits and CSV imports. Integration authority remains a separate decision. | 2026-10-06; amended 2026-11-01 |
| Manager role redefined (replaces RD v1.1 section 2.2): full orders (incl. fulfil, refund, cancel, edit), products (incl. delete, publish, prices), brands, customers, promotions, price lists; inventory view only; in Settings only product types and tags. Store settings, staff, roles, API keys, regions, tax, shipping setup, workflows and future business pages (revenue) are admin only. Admin-only pages are hidden from managers in the dashboard. | 2026-10-06 |
| Managers keep full shop access, including price and publish (reconfirmed against RD v1.1 2.2). Only the EDA number and approval are product fields; other facts go in the description. Odoo matching uses SKU and barcode until one is chosen. Brands come with the catalog import, so no brand box for now. | 2026-10-17 |
| Email goes through Resend (free plan first: 3,000 a month, 100 a day; Pro USD 20 a month when needed). The account and sending domain belong to the client. | 2026-10-18 |
| Account page backend: email change only through a link sent to the new address; saved addresses now (Egypt only); Vi2 Points at 1 point per EGP of products after discounts, earned on delivery, removed on returns, balance expiring 12 months after the last earning, never below zero; spending (free-shipping offers) later. Rules P-1 to P-15 in `docs/reviews/account-page-backend.md`. | 2026-10-20 |
| Paymob released, cards only for now: hosted Paymob page, money taken at once, order created only after payment succeeds, automatic refund when the items sold out meanwhile. Cash on delivery comes later as its own task. | 2026-12-29 |
