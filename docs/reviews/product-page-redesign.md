# Product page: audit and redesign

Requested by Seif on 2026-12-22: a full audit and a new, more engaging product page in the same theme.

- Branch: `claude/product-page-redesign`, base `origin/full-stack` b66f2ed.
- Storefront only. No backend, dependency, schema or contract change.

## Audit of the old page

Checked in the running app at 1440 and 375 px in English and 375 px in Arabic, with the real dev catalog, and by reading the code.

| # | Severity | Finding | Now |
|---|---|---|---|
| 1 | High | None of the catalog pages checked had a product photo, so half the first screen was an empty square with one letter. | Fixed: a drawn pack with the chosen flavor and size, and "No photo yet" |
| 2 | High | Every product had the same browser and search title ("Vi2 — Live Well, Live Fully"). | Fixed: product name, description and share image |
| 3 | High | On a phone, 14 flavors made a wall of buttons. "Add to cart" was 1,388 px down the page. | Better: three rows that swipe sideways. The button is now at 1,173 px, and the buy bar covers the way there |
| 4 | High | Arabic pages scrambled mixed text ("g · 15 servings 450", ".scoop"), and "Flavors" and "Size" stayed English. | Fixed |
| 5 | Medium | To compare sizes, a shopper had to click each one to see its price. | Fixed: each size shows its price |
| 6 | Medium | The phone bar repeated a button already on screen. Desktop had no bar, so the button was lost on scroll. | Fixed: one bar, only while the page's own button is not fully visible |
| 7 | Medium | With no reviews, the page showed filter and sort controls, said "Share your experience" twice, and in Arabic showed a zero that looks like a dot. | Fixed |
| 8 | Medium | The one-line description sat far below the price, while Brand and Categories had their own section. | Fixed: description beside the pack; facts under the count |
| 9 | Medium | A grey smear ran down the edge of every page: the shadow of the closed cart drawer. | Fixed in `globals.css` and `rtl-support.css` |
| 10 | Low | On phones the breadcrumb took three lines. | Fixed: one link back to the category |
| 11 | Low | Section headings used three different styles. | Fixed |
| 12 | High | The cart line does not say which flavor or size was added. | **Not fixed**: cart code, separate task |
| 13 | Low | No structured product data for search engines. | Not done |
| 14 | Low | Photos are plain `<img>`, not resized per screen (`CatalogImage`, shared by design). | Not done |

Kept because it already worked: stock limits and the messages after a refused add, native radio choices, one `h1`, focus rings, streamed reviews.

## What changed

Two rounds. Seif liked the variant picker of the first but said the page still looked the same, and asked for something new. The second round keeps the picker and replaces the look.

- **Pack color.** The top of the page, the buy bar and the scoops take the color of the chosen flavor. A new choice floods out from the pack. Products without a flavor get a color from their name (fish oil blue, vitamin C orange) or a plain sand.
- **Name edge to edge** on one line, sized from its letter count. On phones it takes about two lines.
- **Stage.** A paper disc holding the photo, with hover zoom. With no photo, a drawn pack carries the brand, flavor and size, and is drawn larger for a larger size. It still says "No photo yet".
- **Order card.** The picker, price and buttons in one card that hangs over the dark band.
- **Count.** One mark for each serving, tablet or capsule of the largest size, with the chosen size lit. A serving is drawn as a scoop only when the pack is sold by weight.
- **Nutrition label and similar products** use the same disc. Each similar product has its own color.
- **Structure.** Purchase logic is in `use-product-purchase.ts`, unchanged from the old component. Colors and counts are plain functions in `src/lib/pack.ts`. The drawings are in `Pack.tsx`. Page text is in `src/lib/i18n.ts` (`pdp.*`).
- **Shared parts touched:** `CatalogImage` (optional `placeholder`), `VariantSelector` (optional `optionLabel` and `formatPrice`; only this page uses it), the reviews heading and empty state, the cart drawer's shadow, and a "Pack colors" note in `DESIGN.md`.

## Decisions for the reviewer to know

- **New colors.** The theme had neutrals only. The pack colors are new, limited to this page and come from one table. Seif has not approved them yet.
- **No price per serving.** `docs/CATALOG-CONTRACT.md` excludes serving data and the RD-4 review removed this line. The count only draws the number already in the size's name ("30 Servings").
- The pack line still stands under the description, as the admin widget promises staff.
- New wording needs a native Arabic check: "No photo yet", "This pack", "Contents", "Each mark is one serving / tablet / capsule", "The faded ones show what the largest size adds".
- **Conflicts with `claude/product-photos`** in `ProductDetailClient.tsx` and `lib/product-variants.ts`. Whichever merges second must keep that branch's per-flavor nutrition label and its note.

## Checks

- Storefront tests: 65 suites, 626 tests pass (610 before the branch). Typecheck and lint are clean. The production build passes.
- `pack.test.ts` checks that ink text has at least 4.5:1 contrast on every pack color.
- Browser: 320, 375, 768, 1024, 1440 and 1920 px in English, 375 and 1440 px in Arabic. No sideways scroll where it was measured (320, 375, 768 and 1024 px in English, both widths in Arabic).
- All 63 product names measured in the page: one line each at 1440 px and no overflow at 375 px, in English. In Arabic two names took two lines at 1440 px.
- Changed flavor and size, added to the cart, saw the "last one in your cart" note.
- Real supplier photos were placed in the page by hand for a look. All 63 main photos have a transparent background, which the disc suits.
- This computer has Windows animations off, so the page skipped its motion as it should. The motion was then forced on in the browser to check it.

In a worktree under `.claude/`, Jest on Windows finds no tests with the repository's `testMatch`. Run `npx jest --testMatch "**/src/**/__tests__/**/*.test.[jt]s"` from `apps/storefront`.

## Not checked

- Photos coming from the catalog itself, several photos with thumbnails, and the hover zoom in use.
- A sale price, a sold-out product, an EDA-approved product and a long description in the browser. The last two are covered by tests.
- Real touch devices, screen readers, Safari and Firefox. The scoops lighting up on scroll needs a recent browser; others show them already lit.
- Backend tests: no backend file changed.

## Data changed outside git

One guest cart with two items in the local dev database, from the add-to-cart checks. A local preview entry `pdp-redesign` in the untracked `.claude/launch.json` of the main folder.

## Prompt for the reviewer

> Review `claude/product-page-redesign` against `origin/full-stack`. Read `docs/reviews/product-page-redesign.md` first. Check that `use-product-purchase.ts` behaves exactly like the logic it replaced in `ProductDetailClient.tsx`, that `VariantSelector` shows prices only for an option that changes the price, that `packColor` and `packSize` in `lib/pack.ts` make no claim the catalog does not, that the buy bar is unreachable by keyboard while hidden, and that Arabic pages read correctly. Look at a product with several photos if one exists by then. Write findings to `docs/reviews/product-page-redesign-review-1.md`.
