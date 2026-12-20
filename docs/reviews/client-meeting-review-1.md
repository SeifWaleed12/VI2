# Review 1: client meeting changes (`claude/client-meeting`)

Reviewer: Claude (independent). Reviewed `origin/full-stack...claude/client-meeting` at `ec6d225` (code unchanged since `7700906`), commit by commit. No code was edited.

## Verdict

**No blockers.** The trust boundary, file cleanup on failure, access rules and health goal validation are correct. I found **4 should-fix** items and a handful of nits.

| # | Severity | Where | One line |
|---|---|---|---|
| S1 | should-fix | `nutrition-label/route.ts:36-37` | The save sends the whole metadata read earlier. Two uploads at once leave an orphan file, and any other metadata key changed in between is overwritten. |
| S2 | should-fix | `i18n.ts:645-646`, `CreateAccountClient.tsx:426` | The side panel heading has no space: "JOIN THEVI2 ROUTINE." and «ابدأروتين Vi2.». |
| S3 | should-fix | `i18n.ts:790`, `service-messages.ts:498` | Two live shop strings are still in dialect: «عندك حساب؟» at checkout and «أهلًا بيك في Vi2» in the account menu. |
| S4 | should-fix | `service-messages.ts` (13 lines) | More dialect strings remain in the shop map. I could not find where most are shown; translate them or delete them. |
| S5 | should-fix | `nutrition-label.spec.ts` | No test for the two behaviours this feature promises: new file deleted when saving fails, and manager access over HTTP. |

## What I ran

| Check | Result |
|---|---|
| Backend `npm run typecheck` (includes `src/admin/tsconfig.json`) | clean |
| Backend `npm run lint` | no issues |
| Backend `new-product.unit.spec.ts` | 24 pass |
| Storefront `npm run typecheck` | clean |
| Storefront `npm run lint` (whole project) | clean |
| Storefront `npm test` | 64 suites, 606 tests pass |
| Arabic placeholder check (my script: every `{…}` in English must match its Arabic) | `i18n.ts` 415 pairs, `account-copy.ts` 144, `service-messages.ts` 517, `product-reviews/copy.ts` 55: **0 mismatches** |
| Browser (dev server from this branch): Create account (AR, EN), search panel (AR, 375 px), checkout header (EN, 375 px and 1280 px) | see section 4 |

**Not run by me:** the three backend integration specs (Docker was not running). The author reports 25 pass; I read them but did not execute them. **Not seen:** the admin screens (need a staff sign-in), the order loading and success headers, a product page with a real label.

## 1. Health goals (`b482dab`)

All four questions pass.

- **Outside values refused.** `validators.ts:78` refines every value against `HEALTH_GOAL_TAGS` and caps the list at 6. Unit test covers it. Duplicates are accepted and removed in the workflow (`create-vi2-product.ts:60`). Fine.
- **Missing tags refuse on the field, nothing created.** The check is in `prepareVi2ProductStep` (`create-vi2-product.ts:60-62`), the first step, before anything is written. The route maps it to `health_goals` (`vi2-products/route.ts` `FIELDS`). The integration spec asserts the field error and `expectNothingCreated()`.
- **Admin form.** `tabOf` sends `health_goals` to the Organize tab (`page.tsx:36`), `fieldId` focuses `health-goals` (`:177`), the close prompt counts it (`:267`), and it is sent only when non-empty (`:222`). The backend list and the storefront list (`storefront/src/lib/health-goals.ts`) hold the same 6 values.
- **Moving `HEALTH_GOAL_TAGS`.** No broken import: `validators.ts`, `setup-health-goal-tags.ts` and the three integration specs now import from `src/lib/health-goals.ts`, and both typechecks pass.

Nits:
- **N1.** `page.tsx:477-479`: the field reads the error `health_goals.0` but `invalid` only checks `errors.health_goals`, and `edited("health_goals")` does not clear `health_goals.0`. The UI only offers listed values, so this can only happen through a hand-made request. Fix: use `errors.health_goals ?? errors["health_goals.0"]` for `invalid`, and clear both keys.
- **N2.** `create-vi2-product.ts:43`: the message "Run the health goal tags setup first" is shown to staff, who cannot run a command-line script. Suggest "Health goal tags are not set up yet. Ask an admin." The setup step is already in the WORKBOARD to-do list (item 15), so the message only needs to be readable.
- **N3.** The two goal lists (backend and storefront) are tied only by a comment. A one-line test that compares them would stop them drifting.

## 2. Nutrition label (`a897ba5`)

### Trust boundary, access (all verified)

- **Type from the bytes.** `rasterImage` reads the first bytes (PNG, JPEG, WebP); anything else, including SVG, is refused before the decoder (`route.ts:47`). The spec posts `<svg onload=…>` and gets 400.
- **Limits.** 10 MB on the decoded bytes (`route.ts:47`), 14,000,000 base64 characters in the schema, and a 14 MB body limit on this route only (`middlewares.ts:85`). 10 MB is 13,981,014 base64 characters, so a file at the cap still fits. Decompression is bounded (`optimizeImage`: 50 million pixels). The shorter side must be at least 600 px.
- **Access.** Only `admin` and `manager` roles exist, and a user with no role is denied (`admin-access.ts:37`). `manager-access.ts` maps POST to `product:update` and DELETE to `product:delete`, both granted to managers (`manager-role.ts`: products "full"). The unit test covers the mapping.
- **Cleanup job.** The nightly job lists `uploaded_media` rows only (`remove-unused-product-images.ts:23`), and only `admin/uploads/route.ts:43` writes those rows. The label is never in that table, so it cannot be deleted by the job. Correct.

### File lifecycle

- **Saving fails:** the new file is deleted (`route.ts:66-70`), and the error is rethrown.
- **Replace:** the old file is deleted after the product saved (`:72`). Storage failures are logged, not returned.
- **Remove:** the product is saved first, then the file is deleted (`:80-81`).
- **File name:** the provider gives each upload its own key (the code's own comment says so); the extra `!==` check guards a provider that does not.

### S1 (should-fix): concurrent requests use stale metadata

`route.ts:36-37` builds the update from `{ ...current.metadata, … }`, where `current` was read before the file was stored.

- **Two uploads at once (staff double-click, or two staff).** Both read file A. Upload 1 stores F1, saves, deletes A. Upload 2 stores F2, saves (replacing F1's keys), deletes A again. **F1 stays in storage and nothing points to it.** No file that is still in use is deleted, so this costs storage only.
- **Lost update.** The spread writes every key back from the old read. Another metadata edit made in between (for example in Medusa's own "Edit metadata") is overwritten, and a key someone just removed is brought back.
- **POST racing with DELETE** orphans in the same way.

The spread is unnecessary: Medusa merges metadata on update (`@medusajs/utils` `medusa-internal-service.js:238`, `mergeMetadata`), keeps keys that are not sent, and removes a key set to `""`. **Smallest fix:** send only `{ [LABEL_URL]: url, [LABEL_FILE_ID]: fileId }`. That removes the lost update. For the orphan, a `shortcut:` comment is enough for now (storage only, rare), unless you want a lock per product.

Nits:
- **N4.** Deleting a product leaves its label file behind (brand logos are cleaned up on delete; labels are not). Storage only.
- **N5.** The store API returns all of `metadata`, so `nutrition_label_file_id` (the storage key) is visible to shoppers. Not secret, but it need not be public.
- **N6.** `nutrition-label.ts` (admin) does not check the 10 MB cap before reading the file. A 20 MB phone photo gets the body-parser's "request entity too large" text, not the friendly message. Fix: check `file.size` first.
- **N7.** On the storefront `CatalogImage` shows a letter tile if the label fails to load, inside a link that says "Tap to enlarge". Cosmetic.

### Admin and storefront (verified by reading)

- Base64 in chunks of 32,768 arguments (`nutrition-label.ts`): safe for 10 MB.
- New product page: the label uploads only after the product is saved, a failure shows a toast and the product stays saved (`page.tsx:235-238`). Good.
- Storefront: `nutrition_label_url` is used only when it starts with `http://` or `https://` (`products.ts:148`, test with `javascript:` included); the section is under the description, hidden without a label; the link opens a new tab with `rel="noopener"`.

## 3. Arabic copy (`acd1959`, `9940900`)

### Glossary check (run over every `*.ts` and `*.tsx` under `apps/storefront/src`, tests excluded)

No remaining: «تاني», «مقدرناش», «علشان», «جاري» (only «جارٍ»), «العلامات التجارية» as shop text, «البراند», «رقم الهاتف» as a label, «العافية», «لوحة الحساب», «مؤرشف», «سحب», «التركيبة», «حروف», «اختار» as a command.

Not a miss: «تعذر التسليم» (`information-pages.ts:295`) is a noun in an owner-preview policy draft, not an error message.

### S3 (should-fix): shop text still in dialect, in live screens

- `i18n.ts:790` `checkout.haveAccount`: «عندك حساب؟». It is shown in `DetailsStep.tsx:51`, in the checkout. Suggest «هل لديك حساب؟».
- `service-messages.ts:498`: «أهلًا بيك في Vi2» (used by `AccountDropdown.tsx:83`) next to `navbar.welcome` «مرحباً!» (`i18n.ts:577`). Two different greetings in the same menu bar. If you want it as brand voice, that is Seif's call; if not, «أهلًا بك في Vi2».

### S4 (should-fix): dialect lines in `service-messages.ts`

Lines 125, 135, 188, 227, 314, 410, 442, 467, 468, 495, 499 and 516 are still dialect, for example «تكلفة التوصيل بتظهر قبل تأكيد الطلب» (135), «ادفع لما طلبك يوصلك» (314), «هنستخدم الرقم ده لتحديثات طلبك» (495), «شكرًا ليك» (442), «احتفظ برقم طلبك للرجوع ليه» (227). Lines 467-468 are also developer notes in the English («before launch», «per SKU»).

I searched the components for the English text of these keys and found no match for 11 of them (only «WELCOME TO VI2» and «Welcome!» are used). They may be dead entries, or reached through a computed string that a grep cannot find. Either translate them, or, if nothing shows them, delete them so they cannot appear later. Also `service-messages.ts:343` «فلاتر المنتجات» uses the word the glossary replaces («التصفية»).

### S2 (should-fix, in both languages): missing space in the side panel heading

`CreateAccountClient.tsx:426` renders `{msg("account.joinThe")}<span>{msg("account.vi2Routine")}</span>`, and the two keys have no space between them. **Seen in the browser at 1280 px:** the English heading reads "JOIN THEVI2 ROUTINE." and the Arabic reads «ابدأروتين Vi2.» (the span is `display: inline`). It was like this before the branch, but this is the panel the branch rewrote. Smallest fix: a trailing space in the two `joinThe` values (`i18n.ts:227` and `:645`).

### Other checks

- **Placeholders:** `{count}`, `{code}`, `{name}`, `{goal}` and the rest survive in both languages (script above, 0 mismatches).
- **Panels.** The developer notes are gone from the English as well (`i18n.ts:238` now «Your details are kept private»; only the key name still says `frontendAccountFlow`). The promises are real: `AccountPoints.tsx` and `AccountOrders.tsx` exist, and the order and points subscribers are in `src/subscribers`.
- **Dropped sentence.** The key at `service-messages.ts:23` still holds the English developer sentence, but I found no component that uses its English text, so it looks dead. Safe to delete.
- **`pending` → «قيد التجهيز».** The shared status table (`accountStatus`) serves both order status (`AccountOrders.tsx:60,105`) and payment status (`:109`). `OrderPaymentStatus` (`types/order.ts:10`) has no `pending` value, so the key is order-only today. If a payment status ever gains `pending`, shoppers would read "being prepared". Low risk; a comment next to the table would do.

## 4. Logo (`7700906`)

- **Assets.** The ratios match the files (`224×371` black, `660×1038` white), so there is no distortion. White is used on the dark panel; black on the light search, checkout and order headers. Alt text is "Vi2" in each place. `next/image` is used like the Navbar (the Navbar adds `priority`; these headers are not above the fold, so omitting it is fine).
- **Seen in the browser.**
  - Create account at 1280 px (AR): the white mark sits top-right of the dark panel, 36×56 px, correct tone.
  - Create account at 375 px: the dark panel is hidden on phones by the existing rules, so the old mobile `strong` sizes do not matter there.
  - Search panel at 375 px (AR): the mark is 21×34 px beside «ابحث في Vi2», no horizontal overflow (`scrollWidth` 375).
  - Checkout header at 375 px: mark 22×36 px, the «SECURE CHECKOUT» caption hidden by the existing rule, no overflow. At 1280 px: mark with the caption on its baseline.
- **Not seen:** the order loading and order success headers (they need an order).
- **N8.** Dead CSS: `.sideMark strong` (`AccountAuth.module.css:491` and `:773`), `.checkoutBrand strong` (`Checkout.module.css:70` and `:1505`) and `.header > strong` (`Success.module.css:31`) no longer match anything, because the `strong` is now an image. Delete them.

## Verified, nothing to change

The "Vi2" inside sentences and headings stays text, as intended. The three backend `FIELDS` mappings and the 400 response shape for health goals match what the page reads.

## Test gaps (S5)

`nutrition-label.spec.ts` covers upload, replace, remove, refusals and 404. It does not cover (a) the new file being deleted when saving the product fails (`route.ts:66-70`), (b) a manager getting 200 and a non-admin role being refused over HTTP (only the access mapping is unit-tested), (c) two uploads at once (S1). Item (a) is the one that most needs a test: it is the only protection against orphan files when the product save fails.

## Environment note

On a cold `next dev` start, the first requests to nested routes such as `/ar/account/sign-in` returned 404; after a restart they returned 200. I could not attribute it to the branch, so I am not reporting it as a finding.

---

# Round 2: author's fixes (`a3c416a`)

Reviewed `fbcadba..a3c416a` on `claude/client-meeting`. No code edited.

## Verdict: approve. No open should-fix. Four nits are left, one of them new (my own miss).

| Round 1 | Result |
|---|---|
| S1 stale metadata | **Fixed.** `route.ts` `saveLabel` now sends only `nutrition_label_url` and `nutrition_label_file_id`. Medusa merges them into the stored metadata (`mergeMetadata`, as I confirmed in Round 1) and `""` removes a key, so DELETE still works. The orphan from two uploads at once is accepted and documented with a `shortcut:` comment, which is what I suggested. The "other keys are kept" assertion in the integration test is now a real check, because the spread that hid it is gone. |
| S2 missing space | **Fixed and seen.** `joinThe` ends with a space in both languages. In the browser the heading reads "JOIN THE VI2 ROUTINE." and «ابدأ روتين Vi2.». |
| S3 dialect at checkout and in the menu | **Fixed.** `checkout.haveAccount` is «هل لديك حساب؟»; «WELCOME TO VI2» is «مرحبًا بك في Vi2» and «Welcome!» is «مرحبًا!». |
| S4 dialect in `service-messages.ts` | **Fixed for every line I listed** (11 rewritten into simple MSA, including «فلاتر» → «تصفية»; the 4 developer-note entries deleted). See N9: my list was not complete. |
| S5 test gaps | **Fixed.** New `nutrition-label.unit.spec.ts`: a failed product save deletes the new file once and keeps the old one; a good save sends only the two keys and deletes the old file. The integration spec adds a manager (200 for upload and remove) and a staff user with no role (403 for both). The manager setup is the same one `admin-access.spec.ts` and `new-product.spec.ts` already use. |
| N1 | **Fixed.** Red border and clearing now cover `health_goals.0`. |
| N2 | **Fixed.** "Health goal tags are not set up yet. Ask an admin to set them up." The integration assertion was updated to match. |
| N6 | **Fixed.** `uploadNutritionLabel` refuses files over 10 MB before sending (see N10 for a remaining gap). |
| N8 | **Fixed.** I checked that the deleted rules matched nothing that remains: the `strong` elements left in those components are the benefit and step titles, which sit outside `.sideMark`, `.checkoutBrand` and the success `.header`. The side panel still renders correctly in the browser. |

Left open by the author, agreed: N3, N4, N5, N7. All cosmetic or storage-only.

## What I ran on `a3c416a`

| Check | Result |
|---|---|
| Backend typecheck (including `src/admin/tsconfig.json`) and lint | clean |
| Backend unit tests (`new-product`, `nutrition-label`) | 26 pass |
| Storefront typecheck and lint (whole project) | clean |
| Storefront tests | 64 suites, 606 pass |
| **Integration specs `new-product`, `merchandising`, `nutrition-label`** | **3 suites, 26 tests pass** |

The integration specs ran in an isolated container: a disposable Postgres with no network, dummy secrets, and a copy of the source (the repo was mounted read-only, and nothing was written to it). The log shows "Connection ended unexpectedly" lines and a search-seeding error after the suites finished; the suites themselves passed, and this looks like teardown noise, but I did not trace it. The author's numbers (26) match mine.

## New and remaining nits

- **N9 (new, my Round 1 scan missed these).** Three more dialect lines remain in `service-messages.ts`: 379 «زيارتك الجاية», 497 «بقت أسهل», 513 «الخطوة الجاية». Same fix as the others («القادمة», «أصبحت أسهل», «القادمة»). Like the lines before them, I could not find an English literal in the components that uses them, so they may be dead entries; delete them if so.
- **N10.** On the New product page the 10 MB check runs only after the product is saved, so a staff member who picks a 12 MB photo learns it from a toast after saving. Checking `file.size` when the file is chosen (`page.tsx`, the `onChange` of the file input) would tell them at once. Cosmetic; the product is saved either way.
- **N11.** «مرحبًا» (new, `service-messages.ts`) and `navbar.welcome` «مرحباً!» (`i18n.ts:577`) put the tanween on different letters. Pick one spelling.
- **Docs.** The author's "Round 1 fixes" table in `client-meeting.md` is accurate against the diff (11 rewritten, 4 deleted, 26 integration tests).

## Not verified

The admin screens, the order loading and success headers, and a product page with a real label, as in Round 1.
