# Product page: audit and redesign

Requested by Seif on 2026-12-22: a full audit and a new, more engaging product page in the same theme.

- Branch: `claude/product-page-redesign`, base `origin/full-stack` b66f2ed.
- Storefront only. No backend, dependency, schema or contract change.

## Audit of the old page

Checked in the running app at 1440 and 375 px in English and 375 px in Arabic, with the real dev catalog, and by reading the code.

| # | Severity | Finding | Now |
|---|---|---|---|
| 1 | High | None of the catalog pages checked had a product photo, so half the first screen was an empty square with one letter. | Fixed: a designed label with the chosen flavor or size, and "No photo yet" |
| 2 | High | Every product had the same browser and search title ("Vi2 — Live Well, Live Fully"). | Fixed: product name, description and share image |
| 3 | High | On a phone, 14 flavors made a wall of buttons. "Add to cart" was 1,388 px down the page. | Fixed: three rows that swipe sideways, on lists of nine or more |
| 4 | High | Arabic pages scrambled mixed text ("g · 15 servings 450", ".scoop"), and "Flavors" and "Size" stayed English. | Fixed |
| 5 | Medium | To compare sizes, a shopper had to click each one to see its price. | Fixed: each size shows its price |
| 6 | Medium | The phone bar repeated a button already on screen. Desktop had no bar, so the button was lost on scroll. | Fixed: one bar, only while the page's own button is not fully visible |
| 7 | Medium | With no reviews, the page showed filter and sort controls, said "Share your experience" twice, and in Arabic showed a zero that looks like a dot. | Fixed |
| 8 | Medium | The one-line description sat far below the price, while Brand and Categories had their own section. | Fixed: description under the title; facts joined into "This pack" |
| 9 | Medium | A grey smear ran down the edge of every page: the shadow of the closed cart drawer. | Fixed in `globals.css` and `rtl-support.css` |
| 10 | Low | On phones the breadcrumb took three lines. | Fixed: one link back to the category |
| 11 | Low | Section headings used three different styles. | Fixed |
| 12 | High | The cart line does not say which flavor or size was added. | **Not fixed**: cart code, separate task |
| 13 | Low | No structured product data for search engines. | Not done |
| 14 | Low | Photos are plain `<img>`, not resized per screen (`CatalogImage`, shared by design). | Not done |

Kept because it already worked: stock limits and the messages after a refused add, native radio choices, one `h1`, focus rings, streamed reviews.

## What changed

- **Stage.** The left half is cream to the window's edge and stays in view while the choices scroll. White photo backgrounds blend into it, and hovering with a mouse zooms. Picking a flavor moves the new photo or label in; nothing moves on page load.
- **Purchase column.** Title, brand (links to the brand's products), reviews, description, pack line, choices, price and stock, buttons.
- **"This pack".** A label with heavy rules, like a facts panel, that follows the current choice. Beside the nutrition photo it is a list; alone it runs across the page.
- **Structure.** Selection, limits and cart actions moved unchanged from the component to `use-product-purchase.ts`. The page's text moved to `src/lib/i18n.ts` (`pdp.*`).
- **Shared parts touched:** `CatalogImage` (optional `placeholder`), `VariantSelector` (optional `optionLabel` and `formatPrice`; only this page uses it), the reviews heading and empty state, the cart drawer's shadow.

Design tools: the `impeccable` and `ui-ux-pro-max` skills. The second one's green and orange palette and new fonts were rejected, because the theme had to stay.

## Decisions for the reviewer to know

- **No price per serving.** `docs/CATALOG-CONTRACT.md` excludes serving data and the RD-4 review removed this line. It stays out unless Seif approves it.
- The pack line still stands under the description, as the admin widget promises staff.
- "No photo yet" / "لا توجد صورة بعد", "This pack" / "هذه العبوة" and "Contents" / "المحتوى" are new wording. The Arabic needs a native check.

## Checks

- Storefront tests: 64 suites, 618 tests pass (610 before). Buy-bar tests were renamed from `mobileBar` to `buyBar`; no assertion was removed.
- Storefront typecheck and lint: clean. Production build: passes.
- Browser: 320, 375, 768, 1024, 1440 and 1920 px in English, 375 and 1440 px in Arabic. No sideways scroll at any width where it was measured (320, 375, 768, 1440). Picked a flavor and size, added to the cart, saw the "last one in your cart" note and the bar.

In a worktree under `.claude/`, Jest on Windows finds no tests with the repository's `testMatch`. Run `npx jest --testMatch "**/src/**/__tests__/**/*.test.[jt]s"` from `apps/storefront`.

## Not checked

- Real product photos: the photo view was tried with one local pack image placed in the page by hand. Several photos with thumbnails, and a photo per flavor, were not seen in the browser.
- The hover zoom, a sale price, a sold-out product, an EDA-approved product and a long description were not seen in the browser. The last two are covered by tests.
- Real touch devices, screen readers, Safari and Firefox.
- Backend tests: no backend file changed.

## Data changed outside git

One guest cart with one item in the local dev database, from the add-to-cart check. A local preview entry `pdp-redesign` in the untracked `.claude/launch.json` of the main folder.

## Prompt for the reviewer

> Review `claude/product-page-redesign` against `origin/full-stack`. Read `docs/reviews/product-page-redesign.md` first. Check that `use-product-purchase.ts` behaves exactly like the logic it replaced in `ProductDetailClient.tsx`, that `VariantSelector` shows prices only for an option that changes the price, that the buy bar is unreachable by keyboard while hidden, and that Arabic pages read correctly. Look at a product with several photos if one exists by then. Write findings to `docs/reviews/product-page-redesign-review-1.md`.
