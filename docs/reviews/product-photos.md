# Product photo list, and a nutrition label for each flavor

- Branch `claude/product-photos`, base `b66f2ed` (`origin/full-stack`). Author: Claude.
- Seif approved the per-flavor label with a note on 2026-12-22. The photo upload is not in this branch yet.

## Commits
1. `8ce2740`: `apps/backend/src/scripts/product-photos.json`, which photo belongs to which product and variant.
2. `196ee2d`: the list matched to the corrected Opti-Men and Stomp sizes.
3. `feat: show the chosen flavor's nutrition label`:
   - A variant's public `metadata.nutrition_label_url` is shown instead of the product's label.
   - Without one, the product's label is shown with a note when the product has several flavors.
     The note names the flavor when a variant uses the same URL (`nutritionLabelFor`, `lib/product-variants.ts`).
   - The Admin label route keeps a replaced or removed file while a variant still uses its URL.
     Before, it would have deleted a file a flavor was showing.
   - The photo list has a label per flavor. Damaged, blank and wrong-flavor labels are left out.
4. This file.

## Checks
- Backend: 459 unit tests, typecheck and lint pass. HTTP `nutrition-label.spec.ts` passes, 5 tests.
- Storefront: 611 tests, typecheck and lint pass. Jest's `testMatch` finds no tests in a folder under
  `.claude`, so they were run with the same config and a `testRegex`.
- Browser, `/en` and `/ar` product page of the Red Rex beef isolate: two flavors showed their own label,
  the third the Vanilla label with the note. The label data was added by a local proxy, not the database.

## Not checked
- The other HTTP and module integration tests. The new hint line in the Admin widget was not opened in Admin.
- No real photo has been uploaded to R2.

## Known limits
- Admin uploads one label per product. A flavor's own label is set by the import (or the variant's metadata).
- A flavor's file is not deleted when that flavor's label changes (storage only).
- Daily Vits (product 33) has its table split over two photos (`file` and `second_file` in the map). The import
  must join them into one label image; the product page shows only one.

## Photo list format, for whoever writes the import
`apps/backend/src/scripts/product-photos.json` is a list of 63 products.
- **Where files are:** a plain file name, or an object without `dir`, is in
  `D:\e commerce\VI2 FInal\myairbridge-oQoa3BRLzRt\<folder>\`, where `<folder>` is the product's `folder`.
  With `dir`, it is in `D:\e commerce\VI2 FInal\<dir>\`.
- **No picture yet:** `"nutrition_label": null` on 4 products and `"photo": null` on 4 variants. Skip them, do not fail.
- **`background`:** on 46 labels. The image is transparent, so put it on this color before saving, or the text
  cannot be read.
- **`"variants": []`:** 36 products with a single variant. They have no SKU here: match them by `handle`, and
  use the product's `gallery` and `nutrition_label`.
- `note` and `notes` are for people. The import ignores them.
- **Do not upload labels through `/admin/uploads`.** Those files are tracked, and the nightly
  `remove-unused-product-images` job would delete a label used only in variant metadata after 7 days. Upload them
  as the label route does, with the file module.

## Labels added on 2026-12-24
The map now names 14 label files with `"dir": "vi2-prepared-images"`, a folder beside the client folders
(`D:\e commerce\VI2 FInal\`), outside git. The import must read `file` from that folder when `dir` is set.
Seif chose each of them: Pre-Workout (2), Amino Energy (3), Super Mass vanilla (both sizes), Crea Power
150 g and 250 g, Whey X (one label for the product).

Also four Gold Standard Whey labels (US), each on the one size it was printed for: Banana and Hazelnut 2 lb,
Peanut Butter and Cookies 5 lb. Their counts (29, 27, 68, 68) match the tubs.

Known differences, accepted or to check:
- The Fruit Punch label is the 300 g one and says 3 g creatine; the product text says 3.4 g.
- The Crea Power 250 g file is the 150 g table with its "Servings Per Container: 30" line removed.
- The Super Mass label says about 8 servings and is also set on the 16-serving variant. It is 231 x 391 px.

## Extra gallery photos added on 2026-12-24
19 side and back photos in 14 products (the All-In Protein back was taken out: it says 60 servings, the bag 30). A `gallery` entry is a file name in the product folder, or
`{ "dir", "file" }` with `dir` relative to `D:\e commerce\VI2 FInal\`. The import must read both forms.
Left out: the Whey X cookies and vanilla backs (garbled text, placeholder address and barcode),
other sizes, unsold flavors, damaged pictures, and pill-size pictures with a broken ruler.

## Newer client photos and labels added on 2026-12-24
- 28 variant photos that were missing or showed another size, 7 sharper copies, 32 nutrition labels.
- Main photos of Pre-Workout (was an unsold flavor) and Amino Energy (was the 65-serving tub) replaced.
- A variant `photo` is now a file name or `{ "dir", "file" }`, like a gallery entry.
- Labels printed on a full tub wrap are cropped to the table, in `vi2-prepared-images` (outside git). Green printer
  marks on 10 of the 12 wrap labels are left as they are: erasing them would damage the numbers under them.
- Red Rex Protein Oats (3) have the note "photo shows 15 servings". Seif says the product is 25, so it needs a new photo.
- ON Creatine Fruit Punch and Blue Raspberry 93 have the note "photo shows 80 servings". The list still says 93.
- Left out: five ISO100 tubs with more servings than the list, Super Mass Fruity Pebbles 16 (only the 8 exists)
  and the All-In Peanut Butter label (60 servings, bag says 30).

## Sizes follow the chosen flavor, added on 2026-12-25
Tubs of one size hold different serving counts per flavor, so after the count fixes ISO100 listed six sizes and
Gold Standard Whey seven. No variant was duplicated. The product page now lists only the chosen flavor's sizes.
- `optionsForFlavor` filters the sizes; `chooseOption` moves to the closest serving count when the new flavor lacks
  the current one. Both are in `apps/storefront/src/lib/product-variants.ts`.
- A flavor is called unavailable only when none of its sizes can be bought (`isChoiceAvailable`).
- Checked in the browser with the dev database: every flavor of ISO100 (English, desktop) and Gold Standard Whey
  (Arabic, mobile). The reviewer checked add to cart after switching flavor: it works.

## Data changed outside git
- 2026-12-24, dev database: 10 Gold Standard Whey variants lowered to the tub counts (2 lb: 29, 29, 29, 27, 27, 27;
  5 lb: 73, 71, 68, 68). Backup: `backup-whey-servings-2026-12-24.json` beside the client folders.
- 2026-12-24, dev database: 5 ISO100 variants lowered to the tub counts (Peanut Butter 43, Cocoa 42, Fudge 42 and 70,
  Mocha 70). Backup: `backup-iso100-servings-2026-12-24.json`.
- `updated.xlsx` (outside git) is a copy of the import sheet with these 15 variants corrected. Import that one: the
  original sheet still has the old numbers.
- Dev database: Opti-Men sizes and size lines, Stomp from 25 to 26 servings (5 variants).
- The same rows in Seif's import workbook, with a backup beside it.

## Prompt for the reviewer
Review `claude/product-photos` against `origin/full-stack`. Read `docs/reviews/product-photos.md` first.
Check that the label route never deletes a file a variant shows, that the note appears only when the label
may be for another flavor, and that unsafe URLs in variant metadata are ignored. Do not change code. Write
findings to `docs/reviews/product-photos-review-1.md`.
