# Review: client meeting changes (health goals, nutrition label, Arabic copy, logo)

Author: Claude. Reviewer: GPT. These are the changes Seif asked for after the client meeting on 2026-12-19.

**Branch:** `claude/client-meeting`, from `origin/full-stack` `ac4c59d`.

**Five commits:**
1. `b482dab` Health goals on the New product page.
2. `a897ba5` Nutrition facts label photo per product.
3. `acd1959` The nutrition section is called «القيم الغذائية».
4. `9940900` One Arabic voice for the shop.
5. `7700906` The Vi2 logo replaces the "VI2" text marks.

## Prompt for the reviewer

> You are reviewing branch `claude/client-meeting` of the Vi2 monorepo (Medusa 2 backend in `apps/backend`, Next.js 16 storefront in `apps/storefront`). Read `AGENTS.md`, `apps/backend/AGENTS.md`, `apps/storefront/AGENTS.md` and this file first. Review `git diff origin/full-stack...claude/client-meeting` commit by commit.
>
> For each finding, give:
> - the file and line;
> - what goes wrong, with concrete inputs;
> - its severity: blocker, should-fix or nit;
> - the smallest fix.
>
> Read the connected code, not only the diff. Do not change any code.
>
> You write the review; there is none yet. Create `docs/reviews/client-meeting-review-1.md` with your findings. Commit only that file to `claude/client-meeting` and push it, so the author can read it.
>
> Check in particular:
>
> 1. **Health goals (`b482dab`)**
>    - Can a value outside `HEALTH_GOALS` be saved through the API? (zod in `src/api/validators.ts`.)
>    - When the goal tags are missing, is the save refused on the `health_goals` field with nothing created? (`prepareVi2ProductStep` in `src/workflows/create-vi2-product.ts`; the error mapping in `src/api/admin/vi2-products/route.ts`.)
>    - Does the admin form send, show errors for, and dirty-check the field correctly? (`src/admin/routes/products-new/page.tsx`.)
>    - Moving `HEALTH_GOAL_TAGS` into `src/lib/health-goals.ts`: did it break any import?
> 2. **Nutrition label (`a897ba5`)**
>    - Route: `src/api/admin/products/[id]/nutrition-label/route.ts`.
>    - Trust boundary:
>      - the type is checked from the bytes (`rasterImage`), and SVG is refused;
>      - the 10 MB file cap and the 14 MB body limit apply to this route only (`middlewares.ts`);
>      - access is managers and admins only.
>    - File lifecycle:
>      - if saving fails, the new file is deleted;
>      - the old file is deleted on replace and on remove;
>      - the label is not in `uploaded_media`, so the nightly cleanup can't delete it.
>      - Look for any path that leaves an orphan file or deletes a file still in use, including two uploads at once.
>    - Metadata: other `product.metadata` keys must be kept. On removal, both keys become `""`.
>    - Admin:
>      - the widget (`src/admin/widgets/product-nutrition-label-widget.tsx`);
>      - the upload after create on the New product page: if it fails, the product is still saved and a toast tells staff;
>      - `src/admin/lib/nutrition-label.ts`: base64 in chunks.
>    - Storefront:
>      - `nutrition_label_url` is used only if it is `http(s)` (`services/products.ts`);
>      - the section sits under the description and is hidden when there is no label;
>      - the link opens in a new tab with `rel="noopener"`.
> 3. **Arabic copy (`acd1959`, `9940900`)**
>    - The rules are in `docs/reviews/client-meeting-arabic-copy.md`, approved by Seif:
>      - shop text (buttons, errors, loading, statuses, checkout, account) is simple Modern Standard Arabic;
>      - brand taglines and the two checkout prompts («هنوصّل فين؟» and «هنوصّل الطلب لمين؟») stay Egyptian;
>      - each idea gets one term, as listed in the report's glossary.
>    - Report any Arabic string still in the old voice, or using a term the glossary replaces:
>      - Egyptian dialect, such as «تاني», «مقدرناش» or «علشان»;
>      - «جاري» or «تعذّر»;
>      - «العلامات التجارية» or «البراند»;
>      - «الفلاتر»;
>      - «رقم الهاتف».
>    - Report wording that is now wrong or awkward Arabic, or a meaning that changed from the English.
>    - Check `{count}`, `{code}`, `{name}` and `{goal}`: every placeholder must survive in both languages.
>    - Two changes also touch English:
>      - the Create account and Sign in side panels had developer notes ("without connecting any backend yet", "FRONTEND ACCOUNT FLOW"). They now promise points and order tracking. Check that both features exist (`AccountPoints`, `OrderList`).
>      - the service-messages line «قواعد العروض النهائية…» (unfinished promotion rules) was dropped from the Arabic.
>    - Order status `pending` is now «قيد التجهيز». Is that key used only for order status, not payment?
> 4. **Logo (`7700906`)**
>    - `src/components/Vi2Mark.tsx` replaces standalone "VI2" text in:
>      - the Create account and Sign in side panels (white mark, dark panel);
>      - the search panel header;
>      - the checkout header;
>      - the order loading and success headers.
>    - Check each spot:
>      - the right tone for its background;
>      - alt text;
>      - layout at 375 px and 1280 px (mobile sizes in `AccountAuth.module.css` targeted the old `strong`);
>      - `next/image` use matches the Navbar and Footer.
>    - "Vi2" inside sentences and headings is text on purpose.
>
> **How to run the checks.** Never print or edit `.env` files.
> - Backend, from `apps/backend`:
>   - `npm run typecheck`
>   - `npm run lint`
>   - `npx jest src/api/__tests__/new-product.unit.spec.ts`
>   - Integration tests: `integration-tests/http/new-product.spec.ts`, `merchandising.spec.ts` and `nutrition-label.spec.ts`. They need the test database credentials in your environment.
> - Storefront, from `apps/storefront`:
>   - `npm run typecheck`
>   - `npm run lint`
>   - `npm test`
> - Before saving with health goals in a dev database, run `npx medusa exec ./src/scripts/setup-health-goal-tags.ts` once.

## Verified by Claude

| Check | Result |
|---|---|
| Backend typecheck and lint | clean |
| Backend unit tests (`new-product`) | 24 pass |
| Backend integration tests (`new-product`, `merchandising`, `nutrition-label`) | 25 pass |
| Storefront typecheck | clean |
| Storefront lint (changed files) | clean |
| Storefront tests | 64 suites, 606 tests pass |

**Seen in the browser:**
- the Arabic Create account page with the new text and the white logo;
- the search panel with the logo.

## Not verified

- **Admin screens:** the Health goals field, the label upload box and the product widget have not been seen on screen. Signing in to the admin needs Seif.
- **Checkout and order confirmation headers:** these need an order in progress, so the logo there has not been seen on screen.
- **A storefront product page with a real label:** not seen.
- **Arabic copy:** not checked page by page on mobile.
- **Doc to update:** `docs/CATALOG-CONTRACT.md` still says product metadata is not part of the contract. The storefront now reads `nutrition_label_url` from metadata. It is a shared doc, so it waits for Seif.
- **Test-payment text:** the checkout's test-payment texts still mention Medusa. They are replaced when Paymob goes live.

## Round 1 fixes (after `client-meeting-review-1.md`)

| Finding | Fix |
|---|---|
| S1 stale metadata | The route sends only the two label keys; Medusa merges metadata, so other keys edited meanwhile are kept. The rare orphan from two uploads at once has a `shortcut:` comment. Unit test checks the keys sent. |
| S2 missing space | `account.joinThe` ends with a space in both languages. |
| S3 dialect at checkout and in the menu | «هل لديك حساب؟»; the account menu greeting is «مرحبًا بك في Vi2» and «مرحبًا!», matching `navbar.welcome`. |
| S4 dialect in `service-messages.ts` | 10 lines rewritten in simple MSA (and «فلاتر» → «تصفية»). The 4 developer-note entries nothing uses are deleted. |
| S5 test gaps | New unit test: the new file is deleted and the old one kept when the product save fails. Integration test: a manager can upload and remove; staff with no role get 403. |
| N1 | The field's red border and clearing now cover `health_goals.0` too. |
| N2 | Staff message: "Health goal tags are not set up yet. Ask an admin to set them up." |
| N6 | The admin refuses files over 10 MB before sending, with the normal message. |
| N8 | The dead `strong` rules are deleted from the three CSS files. |

**Not changed:**
- N3: no test compares the two health goal lists yet.
- N4: a deleted product leaves its label file behind (storage only).
- N5: the file id is public in the metadata.
- N7: a label that fails to load shows a letter tile.

All four are cosmetic or storage-only, and each is listed here for a later pass.

**Checks:**
- Backend typecheck and lint: clean.
- Backend unit tests (`new-product`, `nutrition-label`): 26 pass.
- Backend integration tests:
  - `new-product`: 20 pass;
  - `nutrition-label` and `merchandising`: 6 pass.
- Storefront typecheck and lint (whole project): clean.
- Storefront tests: 606 pass.

## Round 2 fixes (after round 2 in `client-meeting-review-1.md`)

The reviewer approved round 2, with no should-fix left. The three remaining nits are fixed:
- **N9:** the last three dialect lines in `service-messages.ts` now say «القادمة» and «أصبحت أسهل».
- **N10:** the New product page refuses a label over 10 MB as soon as it is picked, with a toast.
- **N11:** one spelling across the storefront: «مرحبًا».

**Checks:**
- Backend typecheck and lint: clean.
- Storefront typecheck: clean.
- Storefront tests: 606 pass.
