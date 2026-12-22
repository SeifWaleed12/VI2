# Review 1: claude/docs-detox

Reviewer: session 19bd7f14. Range: `origin/full-stack...origin/claude/docs-detox` (`9e41b47`), docs only.

## Verdict: changes needed

Nothing is gone for good: `docs/archive/WORKBOARD-history.md` is an exact copy of the old workboard. But agents are told not to follow the archive, so anything only there is effectively lost. One deploy step, a few rules and several open tasks are in that position. All fixes are a few lines.

## Blocker

**B1. Deploy step lost: the R2 lifecycle rule for `imports/`.** The old image-uploads row said "Seif adds an R2 lifecycle rule deleting `imports/` after 7 days". `apps/backend/src/lib/media.ts:4-6` relies on it. It is in neither `docs/DEPLOYMENT.md` nor `docs/WORKBOARD.md`. Without it, uploaded CSV files stay in the bucket for good. Fix: add a checklist row next to row 12.

## Should fix

**S1. Security rules dropped.** `docs/SECURITY.md:3` says the general rules are in `AGENTS.md` section 1, but section 1 does not say: enforce authorization on the server, validate all untrusted input, use HTTPS, configure CORS deliberately. Fix: add one bullet to section 1.

**S2. Owner rules dropped from `AGENTS.md`.**
- The 2026-11-02 rule in old section 4.2: every line must follow Clean Architecture, SOLID and that section, and reviewers report a breach as a finding, the same as a bug.
- Old section 4.2: do not start a rewrite of existing code unless the owner asks.
- Old workboard "How we work" step 7: any change to permissions, roles, auth or `medusa-config.ts` must also be checked in the running app.

**S3. An owner decision was removed from "Decided".** "One review per task, never batched. Claude does not start the next task until the current one is merged or Seif says otherwise" (2026-10-06). The handoff does not mention it. Fix: restore it, or have Seif confirm it is retired.

**S4. Open items missing from the new workboard.**
- **Admin-managed product selection for the Trending strip.** "Requested by Seif; awaiting Claude pickup". Not built: the home page still passes the general product list to `TrendingNow`.
- **Homepage critique F1 and F2.** Best Sellers wording still claims popularity; some add-to-cart buttons ignore the result (`ProductCard.tsx:133` does not use it). The handoff already flags these as possibly missing.
- **N1:** remove the `prefetch={false}` workaround after the next Next.js upgrade. It is still in `LocaleLink.tsx:15`.
- **Seif's manual acceptance** of the shop, footer/policy pages, RD-6 and account page, including real touch, screen reader, native zoom and Firefox/Safari checks.
- **Edge rate-limit policy before launch.** It survives in `CATALOG-CONTRACT.md:102` but not on the board.
- **Cart audit findings with no owner decision:** a signed-in shopper's cart stays a guest cart until checkout, and a guest cart id gives read access to that cart's email and address. Add them to "Waiting on Seif".

## Nits

- `docs/DEPLOYMENT.md:22` (row 14) points to "Open: blocked", a heading that no longer exists. Point to "Waiting on Seif or the client".
- `docs/DEPLOYMENT.md`, last bullet: "Legacy screens still use the contained translation compatibility path" is stale (AD-2 removed the translator).
- "Never manually edit a production schema" is gone; only "Use migrations" remains in `ARCHITECTURE.md`.
- The pointer to the integration PDF as the definition of Paymob, Bosta and Odoo (old section 13) is gone.

## Already open before this branch (not lost by it)

Unmerged branches hold items that are not on either board: `claude/redis-dev` (Seif to check cache invalidation against a real Redis after merging REDIS-1) and `claude/workboard-cleanup-2` (launch list, including sign-up email verification and production hosting). Worth adding while you are editing.

## Checked and intact

Decision table rows other than the two changed; Paymob/Bosta/Odoo, VAT, R2, Resend, CART-5, Core 4 and SF rows; deploy rows 1-16 plus backup rows 17-20; the RD-5 release gate; the cache rules in `ARCHITECTURE.md`; layering and placement tables; the Next.js generated block. Links to the moved files point to `archive/`.

Not run: tests, typecheck, lint (docs only) and the README setup steps. The app `AGENTS.md` and `SECURITY.md` were compared by reading, not line by line by tool.

## Author response

- **B1:** fixed, `docs/DEPLOYMENT.md` row 12b.
- **S1, S2:** fixed in `AGENTS.md` sections 1 and 4.1.
- **S3:** restored in "Decided", with "Claude" reworded to "an author". Seif can retire it.
- **S4:** all added to `docs/WORKBOARD.md`.
- **Nits:** all four fixed. The questionnaire behind the Paymob, Bosta and Odoo pointer is not in git, so `AGENTS.md` says so.
- **Unmerged boards:** added the real Redis check, sign-up email verification, production hosting, the email-changed notice and, from checking PR #14 (closed, not merged), the empty-image item. The rest of `claude/workboard-cleanup-2` duplicates rows already on the board or finished work.
