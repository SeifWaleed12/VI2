# Product page: audit and redesign

Requested by Seif on 2026-12-22: a full audit and a new, more engaging product page in the same theme.

- Branch: `claude/product-page-redesign`, base `origin/full-stack` b66f2ed.
- Storefront only. No backend, schema or contract change.
- **New dependencies:** `gsap` 3.15 and `@gsap/react` 2.1 in `apps/storefront` (Seif approved them on 2026-12-24). GSAP's own "no charge" license allows commercial use; it is not MIT.

## Audit of the old page

Checked in the running app at 1440 and 375 px in English and 375 px in Arabic, with the real dev catalog, and by reading the code.

| # | Severity | Finding | Now |
|---|---|---|---|
| 1 | High | A product photo took a small part of the first screen, beside a wide empty area. | Fixed: the photo is the largest thing on the page |
| 2 | High | Every product had the same browser and search title ("Vi2 — Live Well, Live Fully"). | Fixed: product name, description and share image |
| 3 | High | On a phone, 14 flavors made a wall of buttons. "Add to cart" was 1,388 px down the page. | Better: three rows that swipe sideways. The button is now at 1,244 px, and the buy bar covers the way there |
| 4 | High | Arabic pages scrambled mixed text ("g · 15 servings 450", ".scoop"), and "Flavors" and "Size" stayed English. | Fixed |
| 5 | Medium | To compare sizes, a shopper had to click each one to see its price. | Fixed: each size shows its price |
| 6 | Medium | The phone bar repeated a button already on screen. Desktop had no bar, so the button was lost on scroll. | Fixed: one bar, only while the page's own button is not fully visible |
| 7 | Medium | With no reviews, the page showed filter and sort controls, said "Share your experience" twice, and in Arabic showed a zero that looks like a dot. | Fixed |
| 8 | Medium | The one-line description sat far below the price, while Brand and Categories had their own section. | Fixed: description under the title; facts under the count |
| 9 | Medium | A grey smear ran down the edge of every page: the shadow of the closed cart drawer. | Fixed in `globals.css` and `rtl-support.css` |
| 10 | Low | On phones the breadcrumb took three lines. | Fixed: one link back to the category |
| 11 | Low | Section headings used three different styles. | Fixed |
| 12 | High | The cart line does not say which flavor or size was added. | **Not fixed**: cart code, separate task |
| 13 | Low | No structured product data for search engines. | Not done |
| 14 | Low | Photos are plain `<img>`, not resized per screen (`CatalogImage`, shared by design). | Not done |
| 15 | Low | A photo link that fails before the page's script starts shows the browser's broken-image icon, not the letter (`CatalogImage`, all pages). | Not done |

Kept because it already worked: stock limits and the messages after a refused add, native radio choices, one `h1`, focus rings, streamed reviews.

## What changed

Four rounds. Seif liked the variant picker of the first, so it is unchanged since. He rejected the flavor colors of the second and, in the third, a rendered scene around the pack. Neither is in the final code: **the page uses ink, paper, cream and stone only, and no picture other than the store's own photos.**

- **Hero.** The photo stands large on plain cream and stays in place while the order card scrolls. The card holds the name, picker, price and buttons.
- **Photo motion.** A new flavor, size or thumbnail sets the photo down softly (640 ms).
- **Magnifier.** With a mouse, a round glass enlarges the photo and the nutrition label.
- **Front to label (round 4).** The photo column now stays beside the order card, the count and the nutrition panel. Scrolling to the nutrition panel uncovers the label photo over the pack photo, then moves in on it (`use-label-turn.ts`, GSAP ScrollTrigger). The pack photo stays until the label photo is ready, and for good if it fails to load. On a phone the panel holds its own label photo, which moves in the same way. With reduced motion the end state shows at once.
- **How long it lasts (round 4).** The shopper sets how many servings, tablets or capsules a day, and the page shows the whole days the chosen size lasts. A day's dots stand together. The sizes that can be bought in the chosen flavor can be switched right there. The text says it only counts days and to follow the label for how much to take.
- **Count.** One dot for each serving, tablet or capsule of the largest size, with the chosen size filled in. The dots fill when first scrolled to. The number is always the real one.
- **Similar products** on the same cream tiles. **Buy bar** with the photo of the chosen flavor.
- **No photo:** the store's usual letter and "No photo yet".
- All motion is off when the visitor's system asks for less motion.
- **Structure.** Purchase logic is in `use-product-purchase.ts`, unchanged from the old component. Counting, days and sizes to buy are plain functions in `src/lib/pack.ts`. The glass and dots are in `Pack.tsx`, and `use-unseen.ts` tells the dots when to fill. Page text is in `src/lib/i18n.ts` (`pdp.*`).
- **Shared parts touched:** `VariantSelector` (optional `optionLabel` and `formatPrice`; only this page uses it), the reviews heading and empty state, and the cart drawer's shadow.

## Decisions for the reviewer to know

- **No price per serving.** `docs/CATALOG-CONTRACT.md` excludes serving data and the RD-4 review removed this line. The count only draws the number already in the size's name ("30 Servings").
- The pack line still stands under the description, as the admin widget promises staff.
- A flavor without its own photo shows the product's main photo, as before. In the supplier's photos this is 11 of 138 choices, for example ISO 100 Strawberry.
- **Zoom is 1.5 (1.4 on phones) on purpose.** Some label photos are only the facts table; closer cuts words off. The page cannot measure the photos, because the media bucket's CORS serves only the admin.
- **The amount a day starts at 1**, because the catalog holds no dose. It is the shopper's input, not advice.
- **About 8 label photos cannot be read on any light page:** their white background was removed with the paper of the label. Seen in the supplier folder for `crea-power-creapure`, `l-citrulline-dl-malate`, `red-rex-stomp-preworkout`, `red-rex-100-beef-isolate-protein-4lb`, `red-rex-protein-oats`, `red-rex-cream-of-rice`, `red-rex-beef-mass-gainer` and `red-rex-big-mass-gainer`. They need the original photos.
- New wording needs a native Arabic check: "No photo yet", "This pack", "Contents", "Servings / Tablets / Capsules a day", "Lasts … days", "This only counts the days…", "The label from the pack. It can differ by flavor.", "The lighter dots show what the largest size adds".
- **Conflicts with `claude/product-photos`** in `ProductDetailClient.tsx` and `lib/product-variants.ts`. Whichever merges second must keep that branch's per-flavor nutrition label and its note.

## Checks

- Storefront tests: 66 suites, 627 tests pass (610 before the branch). Typecheck and lint are clean. The production build passes.
- Browser, with the supplier's real photos: 320, 768, 1024, 1440 and 1920 px in English, 375 and 1440 px in Arabic. No sideways scroll, nothing cut off and no console errors.
- Round 4, on the production build: the label effect forward and back in English and Arabic at 1440 px, at screen refresh rate (longest frame 14 ms, on this PC); the panels at 320, 390, 768, 1024, 1440 and 1920 px; reduced motion; blocked photos; the magnifier on the label; the day count in both languages; add to cart.
- Several photos with thumbnails (round 3) (`omega-x`), 14 flavors (`iso-100-hydrolyzed-whey-protein`), and a product without a photo.
- Motion filmed on the production build with animations allowed. This computer has Windows animations off, so the normal browser here shows none.
- Added a product to the cart from the final production build. The "last one in your cart" note was seen in round 1; that code has not changed since.

In a worktree under `.claude/`, Jest on Windows finds no tests with the repository's `testMatch`. Run `npx jest --testMatch "**/src/**/__tests__/**/*.test.[jt]s"` from `apps/storefront`.

## Not checked

- Photos served by the store itself: none are uploaded yet. The photos came through a local relay in front of the backend, which is not part of the branch.
- A sale price, a sold-out product, an EDA-approved product and a long description in the browser. The last two are covered by tests.
- The label effect on a slow phone or a slow connection.
- Real touch devices, screen readers, Safari and Firefox.
- Backend tests: no backend file changed.

## Data changed outside git

One guest cart with four items in the local dev database, from the add-to-cart checks. Local preview entries `pdp-redesign` and `pdp-with-photos` in the untracked `.claude/launch.json` of the main folder.

## Prompt for the reviewer

> Review `claude/product-page-redesign` against `origin/full-stack`. Read `docs/reviews/product-page-redesign.md` first. Check that `use-product-purchase.ts` behaves exactly like the logic it replaced in `ProductDetailClient.tsx`, that `VariantSelector` shows prices only for an option that changes the price, that `packSize` in `lib/pack.ts` makes no claim the catalog does not, that `use-label-turn.ts` cleans up on leaving the page and never leaves the pack photo hidden, that `sizesToBuy` offers only purchasable variants, that the servings number is never wrong while the dots are waiting to fill, that the buy bar is unreachable by keyboard while hidden, and that Arabic pages read correctly. Write findings to `docs/reviews/product-page-redesign-review-1.md`.
