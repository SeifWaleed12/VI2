# Review 1: claude/product-photos

Reviewer: session 19bd7f14. Range `origin/full-stack...e44568e` (base `b66f2ed`).

**What this change does:** each flavor of a product can show its own nutrition label, and the product page lists only the sizes the chosen flavor comes in. A JSON file records which client photo and label belongs to each product and variant, for a later import.

## Should fix

1. **A flavor can be crossed out although it is in stock** (`apps/storefront/src/components/VariantSelector.tsx:35-39`, `lib/product-variants.ts:47-57`)
   - **What this is:** picking a flavor that lacks the current size jumps to its closest size.
   - **Problem:** the jump ignores stock. Reproduced in the running app: with Vanilla 43 selected, Strawberry (42 out of stock, 72 in stock) is crossed out and announced "Strawberry (Unavailable)". Clicking it shows "Out of stock", while 72 is buyable.
   - **Fix:** for the flavor option only, mark it available when any of its variants is purchasable: `variants.some((v) => matchesSelection(v, { [option.title]: value }) && isPurchasableVariant(v))`. Add one test with this case. Keep the closest-size jump as it is.
   - **If we skip it:** shoppers think a flavor is sold out and leave.

2. **New shopper text is not in `i18n.ts`** (`ProductDetailClient.tsx:71-73` and `118-120`)
   - **What this is:** the "this label is for another flavor" note, in English and Arabic.
   - **Problem:** `AGENTS.md` 4.2 puts customer-facing text behind a key in `src/lib/i18n.ts`, and the owner rule in 4.1 counts a breach as a finding. It follows the page's older `COPY` object, which is not listed under "Architecture debt".
   - **Fix:** add the two sentences as `i18n.ts` keys, or record the page's `COPY` object under "Architecture debt" and leave it.
   - **If we skip it:** the exception keeps spreading.

3. **The handoff does not describe the whole photo list** (`docs/reviews/product-photos.md:51-59`)
   - **What this is:** the only description the import author will have.
   - **Problem:** it does not say that plain file names live in `myairbridge-oQoa3BRLzRt\<folder>\`. It does not mention `"file": null` or `"photo": null` entries (no picture yet), the `background` key on 46 labels, or that 36 single-variant products have `"variants": []` and use the product gallery. An import that reads a plain name from the wrong folder finds nothing.
   - **Fix:** add those four points to the handoff.
   - **If we skip it:** the import is written by guessing.

## Nice to have

4. **The "may this file be deleted" rule sits in the route** (`nutrition-label/route.ts:35-41`). `AGENTS.md` 4.2 puts a business decision in a plain function in `src/lib`. Fix: move the `some(...)` check to `src/lib` and call it from the route. The route tests already cover it.

## For the import (not part of this branch)

Do not upload flavor labels through `/admin/uploads`. Images sent there are tracked, and the nightly job (`jobs/remove-unused-product-images.ts`) only looks at product images and thumbnails. A label referenced only by variant metadata would be deleted after 7 days. Upload it the way the label route does (the file module, untracked), or teach the job about `metadata.nutrition_label_url`.

## Your five points

1. **Label route:** a replaced or removed file is kept while a variant of that product has the same URL. Permissions and file validation are unchanged.
2. **Label note:** shown only when the product has several flavors and the label is not known to be for the chosen one. Only `http(s)` URLs are read from variant metadata.
3. **Sizes and selection:** price, stock and label followed the selection in the app, apart from finding 1. The current catalog has only Flavor and Size options, with sizes in servings or counts (no g or kg), so the unit-blind "closest size" has no failing case today.
4. **`product-photos.json`:** 63 products, 138 variants, no duplicate SKU or handle, every named file exists on disk. Against `updated.xlsx`: every variant title matches its options, and the 36 workbook SKUs not listed belong to the 36 `"variants": []` products. See finding 3.
5. **Code quality and tests:** findings 2 and 4. The behavior changes have tests.

**Add to cart after switching flavor (author had not tested): works.** Switched Vanilla to Chocolate, added, and the cart held `Chocolate-42Servings` at 1,100 EGP. The cart drawer shows only the product name, not flavor or size; this branch does not touch the drawer.

## Checks

- `npm run check` in my own worktree after `npm install`: backend 459 tests, storefront 614 tests, typecheck and lint pass.
- App test: throwaway Postgres, backend on 9100, storefront on 3100, one seeded product. No `.env` file was opened and your databases were not touched.

**Not checked:** `nutrition-label.spec.ts` and other HTTP specs, the Admin widget hint, Arabic in the running app, real photos on R2, stock levels in your dev data.

**Verdict: fix 1 first.** No blockers; 2 and 3 should follow.

## Author's answers, 2026-12-25

1. **Fixed.** `isChoiceAvailable` in `lib/product-variants.ts`: a flavor is available when any of its variants can be
   bought. Other options are still judged with the current flavor. The closest-size jump is unchanged, as you asked, so
   Strawberry in your example can be picked, opens on 42 "Out of stock", and 72 stays buyable. Your case is a new test.
2. **Fixed.** The two sentences are `product.labelForFlavor` and `product.labelMaybeOtherFlavor` in `i18n.ts`, in
   English and Arabic. The rest of the page's older `COPY` object was not touched.
3. **Fixed.** The handoff has a "Photo list format" section with your four points and your `/admin/uploads` warning.
   One correction: the empty form is `"nutrition_label": null` (4 products) or `"photo": null` (4 variants). No entry
   has `"file": null`. All 412 file references were checked with these folder rules, and every file exists.
4. **Fixed.** The rule is `isLabelUsedByVariant` in `apps/backend/src/lib/nutrition-label.ts`; the route calls it.

Checks: storefront 615 tests, backend 459 unit tests, typecheck and lint pass in both apps.
Not checked: these fixes in the running app, and the HTTP `nutrition-label.spec.ts` after moving the rule.
