# Catalog import (Core 4)

- Branch `claude/catalog-import`, base `0a868ef` (`origin/full-stack`, after PR 45). Author: Claude.
- Seif asked for it on 2026-12-29: one script that puts the real catalog and its photos into the new live store.
- Merge `claude/product-photos-2` too: it holds the newest `product-photos.json`, which this script reads.

## What it does
`src/scripts/import-catalog.ts <sheet.csv> [apply] [local-files]`, dry run unless `apply` is given.
- **Input:** the import sheet saved as CSV UTF-8, in the folder that holds the photo folders, and `product-photos.json`.
- **Before writing:** prints the database and bucket, then lists every problem at once (sheet, photo files, setup steps
  not run, SKUs already used) and stops if there is any.
- **Writes:** missing brands, the shared options Flavor and Size, then each product with its category, health goal,
  variants, prices, stock in the Cairo Warehouse, photos and nutrition labels. Files go through the file module (R2).
- **All or nothing per product:** `importCatalogProductWorkflow` removes its files, product and stock if a step fails.
- **Create only:** a product whose handle exists is skipped, so Admin edits are never overwritten.
- Without the `S3_*` settings `apply` is refused, unless `local-files` is given for a local test store.

## Where the code is
- `src/lib/catalog-import.ts`: CSV reading, the checks and the plan. Pure.
- `src/workflows/import-catalog-product.ts`: one product, reusing `createVi2ProductWorkflow`, which now also accepts
  metadata and variant thumbnails. Its route schema is strict and unchanged, so clients cannot send them.
- `src/lib/media.ts`: `joinOnBackground`, for see-through labels and the Daily Vits label split over two photos.
- `src/lib/database-target.ts`: moved out of `setup-wellness-catalog.ts`, now used by both scripts.
- `NUTRITION_LABEL_FILE_ID` moved from the label route to `src/lib/nutrition-label.ts`.

## Checks
- Backend unit tests: 474 passed. Typecheck and lint: clean.
- HTTP tests: `import-catalog` 7 passed, `new-product` 20 passed, `nutrition-label` 5 passed.
- Full run on a throwaway database with the newest photo list: 63 products and 175 variants in about 2 minutes. Every
  variant was compared with the sheet (texts, brand, category, goal, options, price, stock, status, photo and label
  present): 0 differences. A second run created nothing. The store API, search and price sorting returned the products.
  The sheet's one empty SKU had a placeholder for this run.

## Not checked
- R2 and a remote database: only the local disk and a local database were used.
- The other HTTP suites, and the product pages in a browser.

## Open points for Seif
- Red Rex Beef Mass Gainer, Sour Gummies has no SKU. The import stops until it has one.
- Medusa can hide a product, not one variant. The variants the dry run warns about would be on sale with the photo they
  have. To hold one back, leave its row out of the sheet and add it later in Admin.
- Prices and stock come from the sheet as they are.

## Data outside git
- New file `D:\e commerce\VI2 FInal\vi2-catalog.csv`: `updated.xlsx` saved as CSV. Save it again after editing the Excel.
- No existing database was read or changed.

## Prompt for the reviewer
> Review branch `claude/catalog-import` against `origin/full-stack`. Read `docs/reviews/catalog-import.md` first. Focus on
> `src/lib/catalog-import.ts`, `src/workflows/import-catalog-product.ts` and `src/scripts/import-catalog.ts`: can a run
> write to the wrong place, leave a half-made product or orphan files, overwrite Admin edits, or load a wrong price or
> stock? Check that `create-vi2-product.ts` gives clients nothing new. Do not change code, open `.env` files or use
> Seif's databases. Write `docs/reviews/catalog-import-review-1.md`, commit only that file and push.
