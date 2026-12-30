# Product photo list: the client's fourth package and web pictures

- Branch `claude/product-photos-2`, base `0a868ef` (`origin/full-stack`, after PR 45). Author: Claude.
- Seif approved adding the solved items on 2026-12-29. Data only: `apps/backend/src/scripts/product-photos.json`.
  Nothing reads this file yet, and nothing was uploaded. The format is described in `product-photos.md`.

## What was added
- 20 nutrition labels: Gold Standard Whey 900 g (Peanut Butter, Cookies, French Vanilla), Opti-Men 150, Opti-Women 120,
  Serious Mass (all 5 flavors), ISO100 20 servings (7 flavors), Magnesium Glycinate, Magnesium Citrate and Red Rex
  All-In Protein Peanut Butter. Each label's serving count matches the list.
- 1 photo: Serious Mass Cookies & Cream. `"photo": null` is now on 3 variants, not 4.
- The two magnesium notes about a label from a smaller bottle are gone: the new labels are for the right size.
- 19 labels are cropped into `vi2-prepared-images` (outside git). The All-In label and the photo are used from
  `myairbridge-Ni8vQDpYnvs` as they came. No number on a label was changed.

## Added from the web (second commit)
Seif asked for a web search and approved adding the exact matches (same flavor, same servings) on 2026-12-29.
- Labels: Gold Standard Whey 2.28 kg Vanilla and French Vanilla (76 servings), Super Mass Rich Chocolate (8) and
  Gourmet Vanilla (16).
- Photo and label: ISO100 Birthday Cake and Cookies & Cream (45). Their "photo shows the 20-serving tub" notes are gone.
- Files are in `web-photos-found/exact` (outside git). `web-photos-found/SOURCES.txt` says where each one came from. The
  Cookies & Cream label is cropped from the client's own package.
- The pictures in `web-photos-found/different-servings` are not in the list: their serving counts differ from it.

## The client's answers (third commit)
Seif's instructions on 2026-12-29:
- **ISO100 is sold by size, not servings:** 34 variant titles now end in 1.4 lb, 3 lb or 5 lb. A tub with another serving
  count but the same weight is the right photo, so 5 lb Birthday Cake, Cookies, Cappuccino, Fruity Pebbles and Strawberry
  got their photo and label, 3 lb Strawberry its label, and 3 lb Cookies the client's larger photo.
  The small tub is 610 to 660 g by flavor; 1.4 lb is one name for all, and the sheet's description line has the exact weight.
- **Flavored creatine uses the Unflavored label:** set on the product, so the page says which flavor it belongs to.
- **Red Rex Protein Oats:** 25 servings became 15, as on the bag.
- **Whey 15 servings** Hazelnut and French Vanilla still need a photo of the right size; their notes stay.
- 6 new label crops are in `vi2-prepared-images`. No number on a label was changed.

## Labels borrowed from another size (fourth commit)
Seif asked to fill every missing label from a similar one and will get the missing main photos. All 13 use the same flavor,
so the nutrition and ingredients are for the right flavor; only the servings per container differ.
- Whey 15 servings: Vanilla and French Vanilla use the 76-serving label (30 g scoop); the other four use the 2 lb label.
- Whey 5 lb Banana and Hazelnut use the 2 lb label. Super Mass Fruity Pebbles 16 uses the 8-serving label.
- ISO100 3 lb Cappuccino and Mocha use the 5 lb label. Cinnamon 3 lb and 5 lb use the small tub's table and ingredients,
  cropped to `vi2-prepared-images/iso100-cinnamon-cereal-label.png` without the tub's weight.
- 10 variants had no right main photo at this point; see "All variants marked ready".

## Photo found on Google Images (fifth commit)
ISO100 Strawberry 3 lb now has its photo: older tub design, 45 servings, 1.4 kg, the same count as its label.
It is in `web-photos-found/google-images`, from muscleandstrength.in. Permission to use it is not confirmed.

## All variants marked ready (sixth commit)
Seif's decision on 2026-12-29: every variant is ready with the photo it has, so the 9 `note` fields are gone and
Super Mass Fruity Pebbles 16 servings uses the 8-serving photo. The importer no longer warns about these.
Ten photos still show another size than the variant:
- Whey 15 servings Chocolate Hazelnut and French Vanilla: the 2 lb tub.
- Creatine 93 servings Blue Raspberry and Fruit Punch: 80 servings. Orange: 55 servings.
- ISO100 3 lb Cinnamon, Cappuccino, Mocha and 5 lb Cinnamon: the small tub.
- Super Mass Fruity Pebbles 16 servings: the 8-serving tub.

## Final version
Seif asked to finalize the list on 2026-12-30. It has 63 products and 174 items: 138 variants with a SKU and 36 products
without variants. The PDF is `D:\e commerce\VI2 FInal\vi2-website-photo-list-FINAL.pdf` (not in git).

## Known limits
- Serious Mass Banana and Strawberry labels are from an older US bag; the other three are the current EU bag.
- Four ISO100 labels (Cocoa Pebbles, Gourmet Chocolate, Cookies, Fudge Brownie) have green printer marks, like earlier ones.
- ISO100 Birthday Cake 45 is the older "Birthday Cake" pack; the product is called "Pebbles Birthday Cake".
- Super Mass Gourmet Vanilla 16 is a 2020 label. The Cookies & Cream 45 photo is only 768 px wide.
- The right to use the web pictures is not confirmed.
- Opti-Women: the label says capsules, the product says tablets.

## Checks
- All 458 file references open as images, 138 SKUs, no duplicate. Every new crop was looked at.
- Every SKU and title matches `vi2-catalog.csv`. Every variant has a photo and a label.
- Backend tests 459 passed, storefront tests 615 passed, typecheck and lint pass.
- `npm run test` finds no storefront tests in this worktree, because Jest does not match paths inside a `.claude`
  folder. They were run with a temporary config outside the repo.
- Not checked: the photos in the running website, and the import into a database.

## Data changed outside git
19 new files in `D:\e commerce\VI2 FInal\vi2-prepared-images\` and the new folder `D:\e commerce\VI2 FInal\web-photos-found\`.
- `updated.xlsx`: 34 ISO100 and 3 Oats rows (title, size, description). Backup: `updated-backup-2026-12-29.xlsx`.
  `vi2-catalog.csv` was saved again from it. The local database is not changed: it still shows servings. No database change.

## Prompt for the reviewer
Review `claude/product-photos-2` against `origin/full-stack`. Read `docs/reviews/product-photos-2.md` first. Check that
only the listed variants changed, that every file exists, and that each new label shows the flavor and serving count of
its variant. Do not change code. Write findings to `docs/reviews/product-photos-2-review-1.md`.
