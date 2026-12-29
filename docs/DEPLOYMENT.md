# Staging and production

## Checklist

Nothing below has been run on staging or production. Local `vi2_dev` already has the translation migration, the 38 categories, the Egypt setup with the demo removed, and the EDA table. Category release detail is below.

| # | When | Do | Notes |
|---|---|---|---|
| 1 | Before deploying | Back up the target database. | Check the release runner uses that environment's database, not `vi2_dev`. |
| 2 | Before the new backend starts | From `apps/backend`: `node ../../node_modules/@medusajs/cli/cli.js db:migrate` | Creates the Translation Module tables and the EDA registration table (Core 2). No `--skip-links --skip-scripts --skip-search` flags (those were local only). `medusa-config.ts` and the migrations ship together. |
| 3 | After the migration | `... exec src/scripts/setup-egypt-store.ts` | Core 1: EGP, Egypt region and tax region (prices include tax, no VAT rate yet), Cairo Warehouse, one Standard Delivery option at 70 EGP, storefront key. Adopts an existing Egypt region and warehouse; stops without changing anything when the setup is ambiguous (several Egyptian locations, a delivery zone that is not exactly Egypt). Safe to rerun. New databases get it from `initial-data-seed`. |
| 4 | Only after step 3 succeeded, and only if Medusa's starter demo is there (Europe region, European Warehouse, t-shirt products) | `... exec src/scripts/remove-demo-data.ts` | Removes the Europe region, European Warehouse, unconfigured starter tax regions, the demo products and empty demo categories. Refuses and deletes nothing if the European Warehouse holds or reserves stock. Then check Admin: one delivery option, Standard Delivery 70 EGP. |
| 5 | After step 3 | Dry run: `... exec src/scripts/setup-wellness-catalog.ts` | Prints the database host, port and name first; confirm it is the right one. Lists create/reuse for the 38 categories. |
| 6 | After the dry run looks right | Apply: `... exec src/scripts/setup-wellness-catalog.ts apply`, then rerun the dry run | Second dry run must show reuse for all 38. Rerunning apply overwrites Admin edits to those names, ranks and Arabic labels. |
| 7 | After apply | In Admin, set the old `supplements` root to Inactive. | Seif's decision 2026-10-11. Products keep their assignments. |
| 8 | After any deploy that changes the role table | `... exec src/scripts/setup-catalog-manager.ts <admin-user-id>` | From task 9 (manager role). Run it on the first deploy too. |
| 9 | After the backend release | Start the storefront release. | Check `/en` and `/ar`, Arabic RTL, the category menus, shop filters, and that `/categories` returns 404. |
| 10 | After release | Manual checks: edit a category translation in Admin as staff; switch language as a signed-in customer with items in the cart; guest checkout offers one 70 EGP delivery option; a signed-in customer's order appears in My orders; signing out empties the cart; the EDA box saves on a product in Admin; Admin order export is refused. | The first two were not exercised by GPT or Claude; the checkout ones are covered by HTTP tests, not by a live run on that environment. |
| 11 | Before launch | Native Arabic speaker reviews the 38 labels (`apps/backend/src/lib/wellness-categories.ts`). | Owner task. |
| 12 | Before the first deploy that includes Core 3 (R2) | Set `S3_FILE_URL`, `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` for that environment's bucket. | The backend refuses to start in production without them. Production bucket `vi2-media` with a custom domain; bucket CORS allows `GET`, `PUT` from the admin's address; the storefront must allow the image host (set `NEXT_PUBLIC_MEDIA_URL`). Core 3 is now in full-stack. |
| 12b | With the R2 buckets (row 12) | In Cloudflare, add a lifecycle rule on each bucket that deletes objects under `imports/` after 7 days. | `apps/backend/src/lib/media.ts` relies on it; without it uploaded CSV files stay for good. |
| 13 | Before customers can receive email | Set `RESEND_API_KEY` and `RESEND_FROM` (a sender on the domain verified in Resend). | Without them password resets and order emails are not delivered in production. |
| 14 | Always | Production checkout stays disabled until Paymob and Bosta are released. Odoo is parked and no longer blocks it (2026-11-01). | See "Waiting on Seif or the client" in `WORKBOARD.md`. |
| 15 | After the backend release that includes `claude/merchandising` | `... exec src/scripts/setup-health-goal-tags.ts` | Creates the six health goal tags. Safe to rerun. |
| 16 | With the backend release that includes `claude/product-search` | `... db:migrate` (or `... db:migrate:search` alone), then start the backend | Creates the product search index; it fills on start. Check Admin → Settings → Search indexes shows it ready. The server must run in `shared` or `worker` mode for the fill and nightly rebuild. |
| 17 | Before launch, on the production server | Create a private R2 bucket `vi2-backups`: no public address, no CORS, and its own API token with Object Read & Write on that bucket only. | Separate from the image bucket and its key, so a leaked image key cannot touch backups. Seif decided 2026-11-04 to add backups; none exist yet. |
| 18 | Before launch, after step 17 | In Coolify, turn on scheduled backups for the production PostgreSQL database: daily, kept 30 days, sent to `vi2-backups` (S3-compatible storage). | Holds orders, customers, products, prices, stock, Vi2 Points and staff. Redis needs no backup; it rebuilds itself. |
| 19 | Before launch, after step 17 | Schedule a nightly copy of the image bucket `vi2-media` into `vi2-backups/media/` on the server, kept 30 days. | R2 has no version history, and the nightly unused-image cleanup deletes files for good, so this copy is the only way back from a wrong deletion. |
| 20 | Once after setup, then monthly | Restore the latest database backup into a separate test database and check it opens with recent orders. Restore one image from the copy. | A backup that was never restored is not proven. Record each check's date here. |
| 21 | New database only, right after step 3 | Run step 2 (`db:migrate`) again. | On an empty database the first run logs `No store exists` for `initial-data-seed.ts` but still exits 0, and repeating it alone fails the same way. Step 3 creates the store; the run after it completes. Seen 2026-12-29. |
| 22 | New database, after steps 3, 6, 15 and 21 | Real catalog, dry run: `... exec src/scripts/import-catalog.ts "<folder>/vi2-catalog.csv"`. Run it on the computer that has the photo folders, from that release's checkout, with the live `DATABASE_URL` (through a private tunnel; never open the database to the internet), `REDIS_URL` and `S3_*` set in the shell. | Prints the database and bucket first; confirm both. Lists every problem and warning; writes nothing. |
| 23 | After the dry run shows 0 problems | The same command with `apply` at the end, then restart the backend. | Creates brands, products, prices, opening stock, photos and labels. Skips products that exist, so rerun it if it stops. `Search index ... has no active version yet` in the log is harmless before the backend's first start. Check a few products, search and price sorting. Brand logos are uploaded in Admin > Brands. |


RD-5 release gate: before publishing any business/policy page, Seif must approve complete bilingual wording and supply all marked business facts; legal/native Arabic review is pending. Unapproved drafts stay development-only and absent from production navigation.

Rows 17-20 (backups) come from `claude/backup-checklist`.

## Category translations release

The Translation Module configuration and its native migrations ship as one release.
Deploy the complete category/locale series plus the review follow-up, alongside the
other already-approved backend modules. Do not replace newer backend configuration
with the older GPT checkout or deploy intermediate series commits independently.

## Release order (Coolify or another deployment runner)

1. Back up the target database using the existing database backup procedure. Verify
   the release runner uses that environment's database configuration, not the local
   `vi2_dev` environment. Keep the old release serving until the migration window;
   pause backend/worker restarts while the release operations run.
2. Run native migrations using the **complete release configuration** before starting
   the new backend or workers. Do not use the local review-only
   `--skip-links --skip-scripts --skip-search` flags in staging/production.
3. Run the category setup dry run. Its first output identifies only the database
   host, port and name; credentials and connection options are never printed.
   Confirm that target and inspect every create/reuse entry and unrelated category.
   Ambiguous matches or conflicting parents must be resolved in native Admin before
   applying. A dry run still requires the new Translation Module tables to exist.
4. Run `apply` only after the dry run matches the intended taxonomy and database.
   Apply also prints the target before any catalog writes. Rerun the dry run and
   confirm the 38 manifest categories now reuse their existing IDs.
5. Start the new backend/worker release, then the storefront release. Keep Redis and
   other configured services reachable under the existing deployment configuration.
6. Verify the native Admin translation controls and English/Arabic Store API category
   responses use the same IDs. Check both menu layouts, Arabic HTML language/RTL,
   parent/child shop filters, and a signed-in customer's language switch with a cart.
   Check `/categories`, `/en/categories`, and `/ar/categories` all return 404.

Run these commands from `apps/backend` in the full release workspace, with its
installed dependencies and the **target environment** supplied by the deployment
runner. This is a release operation, not a command to run against a production
checkout while the new server is already accepting requests.

```powershell
node ../../node_modules/@medusajs/cli/cli.js db:migrate
node ../../node_modules/@medusajs/cli/cli.js exec src/scripts/setup-wellness-catalog.ts
node ../../node_modules/@medusajs/cli/cli.js exec src/scripts/setup-wellness-catalog.ts apply
node ../../node_modules/@medusajs/cli/cli.js exec src/scripts/setup-wellness-catalog.ts
```

If the runtime image contains only compiled output, run these operations through a
release runner retaining the source workspace and dependencies; do not assume the
source script is present in the compiled server image. A migration/setup error stops
the release: preserve the previous image and database backup, inspect the error, and
rerun the dry run before retrying. Do not delete translation tables or categories as
a rollback shortcut. No staging or production operation was performed for this fix.

## Setup is reconciliation, not ongoing synchronization

`apply` restores manifest English names, sibling ranks and Arabic names on every
matched category. It overwrites subsequent Admin renames, reorderings and Arabic
label edits, including when a category is matched by its unchanged handle. Existing
IDs, products, assignments and unrelated categories are retained. Use native Admin
for routine edits after setup; rerun `apply` only for deliberate reconciliation.
The dry run identifies matched categories but is not a field-by-field diff.

## Recorded MVP limits and owner decisions

- Reading the locale in the root layout makes storefront pages dynamic. Category
  requests use `no-store`; React `cache` deduplicates only within that request and
  locale. Every page view therefore needs at least one Medusa category request
  (additional requests beyond 50 categories), with up to an 8-second timeout per
  request and no full-page CDN caching. This preserves Admin updates on refresh.
  Directory failure renders the existing retry state and leaves unfiltered shopping
  usable. If traffic/latency warrants caching, measure first and agree a short
  per-locale revalidation period and freshness expectations before changing it.
- Seif/native-speaker review of the Arabic manifest wording remains open. No labels
  were silently changed in the review follow-up.
- The unrelated active/public `supplements` root and its existing assignments remain
  intact. Missing Arabic text falls back to English with a development warning.
  Seif must decide whether to translate it, reorganize it, or change its visibility
  through native Admin. Do not delete it merely to show exactly five roots.
