# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Customers in Egypt browsing and buying supplements. Seif confirmed this audience and storefront scope on 2026-10-10. No narrower demographic or customer segment is established.

## Product Purpose

Vi2 is an Egyptian health and wellness storefront for dietary supplements, wellness products and sports nutrition. The core customer journey is product discovery, product detail, variant selection, cart, checkout and order confirmation, with customer account access.

Success means customers can understand real product information and complete an accurate, secure purchase when the backend and released integrations support it.

## Positioning

The confirmed category is health, wellness and sports nutrition in Egypt. A distinctive market claim or competitive advantage has not been confirmed. Do not infer medical endorsement, authenticity guarantees or superior outcomes from existing promotional copy or imagery.

## Operating Context

- Existing Next.js storefront connected to Medusa v2 in this repository's workspace.
- English and Arabic UI with right-to-left support already exist; preserve both languages in future work. Localization completeness requires verification against real content.
- Support the existing desktop and mobile web customer journeys.
- Egypt-only commerce in EGP, with one Cairo warehouse and one flat 70 EGP delivery option until Bosta is released. Display shipping options returned by Medusa; these owner decisions do not authorize frontend fallback prices or IDs.
- Product discovery includes shop, categories and brands; account flows include email/password sign-in, registration, password change and password recovery.

## Capabilities and Constraints

- Medusa owns products, variants, categories, pricing, promotions, carts, inventory, orders, payment state and fulfillment. The storefront presents that data through the established backend API integration.
- Never trust browser-provided prices, totals, stock, discounts, shipping costs or payment success. Never access PostgreSQL, Odoo or private provider APIs from the storefront.
- Order success requires a real Medusa order ID and authoritative order retrieval. Preserve the cart when checkout has an unknown outcome, so customers can recover safely.
- Customer authentication is email and password only. Phone OTP and OAuth are Phase 2. Password-reset email delivery depends on configuring an email provider.
- EDA registration number and approval are backend-owned product facts. Show an approval badge only when the backend explicitly marks the product approved; no registration means no invented badge. Approval does not block selling. Storefront exposure is pending work, not an implemented capability claim.
- Prices are entered including tax. The Egyptian VAT rate is unresolved; do not invent a rate or tax advice.
- Paymob, Bosta and Odoo implementation awaits the owner's released contracts. Production checkout remains disabled until released integration work permits it.
- Advanced loyalty, reviews, analytics, recommendations, warehouse features and other Phase-2 capabilities require explicit authorization. Existing UI labels are not proof that these capabilities exist.

## Brand Context

The current implementation uses the name Vi2 and the tagline "Live Well, Live Fully" in src/app/layout.tsx, with dietary, wellness and sports nutrition as its description. This is existing implementation evidence, not approval of every promotional statement. No new voice, visual identity or binding aesthetic direction was selected during initialization.

## Evidence on Hand

- src/app/layout.tsx: existing product name and description.
- src/app/, src/components/ and src/lib/medusa/: existing customer journeys and backend integration.
- src/lib/arabicLocalization.ts and src/app/rtl-support.css: existing Arabic and RTL support.
- public/hero/, public/products/ and public/health-goals/: existing imagery. These assets alone do not establish catalog availability, ownership, licensing, medical claims or endorsement.
- ../../docs/WORKBOARD.md and ../../docs/MVP-SCOPE.md: task state and scope. Work folders may contain different snapshots; consult the latest owner decisions before implementation.
- Owner-confirmed Egypt setup and EDA decisions are recorded in the author workboard dated 2026-10-09.
- Real catalog loading awaits an owner-provided source. Reviews, testimonials, ratings, sales counts and clinical evidence are not established; never fabricate them.

## Product Principles

1. Present authoritative commerce facts and explain unavailable or uncertain states honestly.
2. Help customers discover and evaluate products without inventing health claims or social proof.
3. Preserve secure purchase and account recovery across failures, retries and refreshes.
4. Keep the MVP focused and use Medusa capabilities before adding custom systems.
5. Preserve bilingual customer journeys and practical mobile usability.

## Open Decisions

- A narrower primary customer segment, distinct competitive positioning and binding brand voice.
- The real catalog data source and any substantiation for product or marketing claims.
- Egyptian VAT rate and released Paymob, Bosta and Odoo contracts.
- Product-specific accessibility requirements or a formally agreed conformance standard.
