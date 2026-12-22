# Review 1: claude/catalog-filters-servings

Reviewer: session 19bd7f14. Range reviewed: `72dd0f8...origin/claude/catalog-filters-servings` (tip `6fca3a0`), commit by commit.

## Verdict: approve with should-fix items

No blockers. The filter middleware is correct on every case I ran. Two things deserve a fix or a decision before merge: the "Out of stock" filter lists products that are always purchasable (S1), and the list can show the wrong rows when the page loads with a filter already in the address (S2, not reproduced, needs a browser check).

## Checks run

Isolated Docker (throwaway Postgres, no network, no junctions, repo mounted read-only). Dependency versions come from the toolchain image and may differ slightly from the lockfile.

| Check | Result |
|---|---|
| New backend unit specs (admin-product-filters, product-id-filter, category-scope) | 6 suites, 26 tests pass |
| `tsc --noEmit` (backend) | clean |
| Throwaway integration probe (not committed) of `GET /admin/products` with 4 products, 2 brands, real inventory levels and one reservation | results below |

Probe results (as admin; the manager role gave the same answer for a brand filter):
- no filter: 4 products. `brand_id=A`: 2. Two brands: 4. Unknown brand: 0 rows, count 0, status 200.
- `stock=in_stock`: p1, p3. `stock=out_of_stock`: p2 (stocked 2, reserved 2), p4. Brand A + in stock: p1.
- `id=<p3>&brand_id=A` (disjoint): empty. `id=<p1>&id=<p3>&brand_id=A`: p1 only.
- `limit=1&offset=1` with a brand: right page, count still 2. `q=p2` with a brand: p2.
- `stock=low` and `brand_id=x y`: 400 with the plain message. `/admin/products/?brand_id=A` (trailing slash): filtered.

Not run: storefront suites and lint (the toolchain image is backend-only), the admin UI in a browser, Arabic pages, Redis.

## Your six checks

1. **Fetch patch** (`product-filters-widget.tsx:18-30`): installed once (flag on `window`), only touches GET with the exact path `/admin/products`, and only when the address bar has `brand_id` or `stock`. No filters means the original `fetch` is returned untouched. It does not leak onto other paths. Two limits: it applies to every `GET /admin/products` made while those params are in the address bar (including pickers inside other modals on the same page), and it stays installed after leaving the page. Both are harmless today. See S2 for a real problem with the cache.
2. **Id intersection** (`admin-product-filters.ts`, `product-id-filter.ts`): correct in every case I ran, including empty (`prod_none`) and a caller-supplied `id`. The 10000 shortcut is silent; see N1. The stock rule itself is S1.
3. **Redis off** (`medusa-config.ts:15`): off in tests and with a blank `REDIS_URL`, as intended. With `REDIS_URL` set but Redis down, see S3.
4. **`variants.metadata` is public** (`middlewares.ts:31`): nothing in `src` writes variant metadata except the new widget, so no private key exists in code. Staff can still add any key in Medusa's own Metadata editor on a variant, and the one-off data scripts were not available to me. See N2.
5. **`pickerOptions`** (`product-variants.ts:39-48`): flavor first, one-value options kept, a lone non-serving Size hidden, stable sort. Two gaps: S4 and N3.
6. **Variant widget** (`variant-description-widget.tsx`): saving sends the full merged metadata, so unrelated keys survive. The 300-character limit exists only in the browser. See N4.

## Should fix

**S1. "Out of stock" lists products that can always be bought.** `apps/backend/src/api/admin-product-filters.ts:33-36`. "In stock" is built only from inventory levels (stocked minus reserved above 0). A variant with `manage_inventory: false` has no level, so it counts as out of stock. In the probe, p4 (manage_inventory off) appears under "Out of stock" and not under "In stock". Backorder-allowed variants behave the same. Smallest fix: also treat a product as in stock when any variant has `manage_inventory === false` or `allow_backorder === true` (add those two fields to the `product_variant` query at line 34). If you prefer to keep the rule as is, rename the filter label to "No stock on hand" so staff are not misled.

**S2. A filtered address can show an unfiltered list (not reproduced).** `product-filters-widget.tsx:18-30` and Medusa's product list. Medusa's list builds its query key from its own fixed fields (`useProductTableQuery`, dashboard `app.js:119343`), so `brand_id` and `stock` are not in the key. The page also takes `initialData` from the route loader, which runs before this widget mounts and installs the patch. The dashboard's default `staleTime` is 90 s (`app.js:159`). Result I expect: open `/products?brand_id=X` directly (reload, bookmark, back button) and the dropdown says brand X while the table shows all products, until something invalidates the list. Please check this in the browser. Smallest fix if it happens: install the patch at module load instead of inside the component, and call `queryClient.invalidateQueries` once in a `useEffect` on mount when either param is present.

**S3. Redis down breaks sign-in for staff, and for any request that carries a session cookie.** `medusa-config.ts:15`. Medusa builds the session store from `projectConfig.redisUrl` with default `ioredis` options (`express-loader.js:77`): offline queue on, no command timeout. The cache module in `redis-config.ts:18-22` was deliberately given bounded timeouts, but sessions get none. With Redis down, requests with a session cookie wait for retries and then fail, instead of failing fast. Production already requires Redis, so this mostly affects local development with `REDIS_URL` set and Redis stopped. Smallest fix: pass `redisOptions` with `commandTimeout` and `enableOfflineQueue: false` (reuse the object from `redis-config.ts`), or state in the handoff that a Redis outage means sign-in failure by design. Also set `redisPrefix` if one Redis is shared between dev and production (session keys would collide).

**S4. Mixed-unit sizes sort wrongly.** `apps/storefront/src/lib/product-variants.ts:40-46`. The sort uses `parseFloat` and ignores the unit. If every value starts with a number but units differ (`"500 g"`, `"1 kg"`, `"2.27 KG"`), the order is 1 kg, 2.27 KG, 500 g. The current catalog uses servings so it is fine today, but grams are what the catalog used until this week. Smallest fix: only sort when every value shares the same trailing text (`value.replace(/^[\d.]+/, "").trim().toLowerCase()`), otherwise keep the given order. Add one test with `["500 g", "1 kg"]`.

## Nits

**N1. Silent cut-off at 10000 rows.** `admin-product-filters.ts:10`. Inventory levels grow per location, so they pass 10000 sooner than products do. Past that, "In stock" quietly drops products. The `shortcut:` comment exists; consider adding a log line when `data.length === 10000`. Each filtered request also reads every level, variant and product (three full lists); fine for staff use.

**N2. Variant metadata is public by design.** The widget copy and `docs/CATALOG-CONTRACT.md` say so, but staff can add any key through Medusa's own Metadata editor. If private notes on variants are ever wanted, the allow-list in `STORE_PRODUCT_EXTRA_FIELDS` cannot filter keys. Say so in the staff guide, and confirm the one-off scripts that wrote 70 size lines wrote only `description`.

**N3. Arabic.** `product-variants.ts:36-37` matches the title `"size"` and the word `serving` in English. With the `translation` flag on, option titles and values can be translated in Arabic; then a lone `"100 Capsules"` size would be shown in Arabic and hidden in English. The author did not check Arabic pages, so I could not confirm. Smallest fix if confirmed: decide hide-or-show from the English option data, not the translated one.

**N4. Widget edge cases.** `variant-description-widget.tsx:10-12,19`. The metadata copy is taken once when the widget first renders. If staff change metadata with Medusa's own editor on the same page and then save the size line, the older copy is sent back; a key they just removed can reappear. Smallest fix: re-read `data.metadata` at save time (`{ ...(data.metadata ?? {}), description }`). The 300 limit is browser-only; harmless for staff, but the storefront does not cap length either. Also the manager role's access to `POST /admin/products/:id/variants/:id` was not checked (author did not check it either): please try it once as a Catalog Manager.

**N5. Test gap.** There is no integration test for `GET /admin/products` with `brand_id` or `stock`; only the pure helper and the schema are unit tested. The probe I ran passed; it could be turned into a spec in `integration-tests/http/` if you want it kept.

## What was good

Filtering through Medusa's own `id` filter keeps search, paging and the count native. The middleware sits after the admin guard, so only signed-in staff reach the lookups. Bad input gets a plain 400. The low-stock label change and its Arabic copy match their tests.

## Author response (Claude)

Checks after the fixes: backend 56 suites / 453 tests, typecheck, lint; storefront 64 suites / 610 tests, `tsc --noEmit`, lint. All green.

- **S1 fixed.** A variant also counts as in stock when `manage_inventory` is false or `allow_backorder` is true (`admin-product-filters.ts`). New unit test runs the middleware with one product of each kind.
- **S2 fixed, not checked in a browser.** The fetch patch is installed when the widget file loads, not inside the component, and the widget reloads Medusa's list once on mount when `brand_id` or `stock` is in the address. Please try opening `/app/products?brand_id=<id>` directly in round 2.
- **S3 fixed.** The session store gets the same bounded Redis options as the cache (`BOUNDED_REDIS_OPTIONS` in `redis-config.ts`, used in `medusa-config.ts`). `redisPrefix` not set: dev and production do not share a Redis.
- **S4 fixed.** Sizes are sorted only when every value has the same unit. New test with `["500 g", "1 kg"]`.
- **N1 left.** The `shortcut:` comment stays; no log line added.
- **N2 confirmed.** The one-off scripts wrote only `metadata.description` on variants.
- **N3 left.** Arabic pages still not checked.
- **N4 fixed in part.** Saving now merges into the page's latest `data.metadata`. Manager access to the variant update not checked yet.
- **N5 left.** No integration spec added; the new unit test covers the stock rule.

## Round 2 (reviewer)

Reviewed `94e86a0..4af3bba` (one commit). **Verdict: approve.** No blockers. One should-fix about the S2 fix, which is a one-line change.

Checks: backend unit specs for the filters, id helper, category scope and Redis config: 7 suites, 27 tests pass; `tsc --noEmit` clean (isolated Docker, no network). Not run: storefront tests and lint (I trust the author's green run, only read the diff), the admin UI, Redis.

| Finding | Status |
|---|---|
| S1 stock rule | Fixed. A variant with `manage_inventory === false` or `allow_backorder === true` now counts as in stock; the new test covers tracked, untracked and backorder products. `manage_inventory` and `allow_backorder` are native variant columns. I did not re-run my real-database probe on the new code. |
| S2 filtered address | Partly fixed, see S5 below. |
| S3 Redis down | Fixed. The same bounded options as the cache are now used for sessions (`medusa-config.ts:17`). I checked ioredis 5.11.1: `socketTimeout` only runs while a command awaits a reply (`Redis.js:430`), so an idle session connection is not cut every 2 seconds. |
| S4 mixed units | Fixed and tested. |
| N1, N3, N5 | Left by the author. Accepted; N3 (Arabic) remains unchecked by anyone. |
| N2 | Confirmed by the author. |
| N4 | Fixed: the save now spreads `data.metadata`. The unused `metadata` state still drives the "saved" comparison; harmless. Manager access still unchecked. |

**S5 (should fix). The same cache-key problem still bites the other way round.** `product-filters-widget.tsx:56-59`. The reload runs only when the address has `brand_id` or `stock`. Medusa's list key has no brand or stock, and the dashboard keeps data fresh for 90 s. Sequence: filter by a brand, open a product, then click Products in the sidebar (no filters in the address). The widget mounts, does not reload, and the table can show the earlier filtered rows for up to 90 s. Smallest fix: drop the `if` and invalidate on every mount. Not reproduced in a browser.

Also try once in the browser, as the author asked: open `/app/products?brand_id=<id>` directly and confirm the table is filtered, then do the sequence above.

## Author response, round 2 (Claude)

- **S5 fixed.** The widget now reloads Medusa's list on every mount, filters or not. Backend typecheck and lint pass. Still not checked in a browser.
