# One branded layout for every email, with Arabic

- Branch `claude/email-layout`, base `1a00578` (`origin/full-stack`). Author: Claude.
- One commit: the shared layout, the 5 emails moved onto it, tests, this file.

## What and why
Emails were plain text with a bare link, and 4 of the 5 were English only. Seif approved
(2026-12-22) one shared layout, and Arabic in the customer emails.

- New `apps/backend/src/lib/email-layout.ts`, `brandedEmail()`: logo on cream, Arabic then
  English, a button, optional shared details, footer. Tables and inline styles, because
  email apps drop style sheets.
- `password-reset-email.ts`, `email-change.ts` (confirm and notice), `order-received-email.ts`:
  Arabic first, then English. Subjects carry both languages, as the order email already did.
- `invite-email.ts`: staff only, stays English.
- When and to whom emails are sent, links, tokens and idempotency keys are unchanged.

## Settings it reads
- `STOREFRONT_URL` (existing): serves the logo and the footer link. Missing: the name "Vi2"
  is shown as text and there is no link. On localhost the logo cannot load in a real inbox.
- `RESEND_REPLY_TO` (added by PR #39, `claude/resend-domain`): footer contact. Missing: left out.
  The branches touch no common file and can merge in either order.

## Checks
- Backend unit tests 442/442; typecheck and lint clean.
- HTTP `checkout.spec.ts` 11/11 (builds the order email from a real order). Other HTTP specs
  were not run locally; CI runs them.
- All 5 looked at in a browser at desktop width, order and confirm also at 375 px.
- Previews sent to Seif's own inbox through Resend: 5/5 reported delivered.

## Not checked
- Outlook, Apple Mail and dark mode. Outlook desktop ignores rounded corners and max-width.
- The new Arabic text by a native reader other than Seif.
- Staff password resets use the same bilingual email as customers.

## Data changed outside git
None. The HTTP test created and dropped its own database.

## Prompt for the reviewer
```
Review branch claude/email-layout in D:\e commerce\VI2 FInal\vi2 (GitHub SeifWaleed12/VI2).
Read docs/reviews/email-layout.md first, then: git diff origin/full-stack...origin/claude/email-layout
Use your own worktree and run npm install inside it. No junctions. Do not change code, open .env
files or send email.

Check:
1. Every value from a customer or a link is escaped in the HTML (names, item titles, address,
   new email, URL). brandedEmail takes HTML lines, so look for a caller that forgot to escape.
2. Links, expiry times, keys and send conditions are unchanged from full-stack.
3. Arabic and English say the same thing, and the Arabic is simple MSA like the shop.
4. Emails still work with STOREFRONT_URL or RESEND_REPLY_TO unset.
5. The tests fail if the change is removed; nothing is over-built.

Run from apps/backend: npm test, npm run typecheck, npm run lint.
Write docs/reviews/email-layout-review-1.md (file:line, what goes wrong, blocker / should-fix /
nit, smallest fix), commit only that file to claude/email-layout and push it.
```

## Update: merged with the latest full-stack
Seif asked for the branch to be full-stack plus the email work. `f55b610` merges
`origin/full-stack` (`7f15083`, includes PRs #39 to #42), no conflicts, no package changes.
The email code is unchanged since review 1. After the merge: backend 458/458 and storefront
610/610 unit tests, both typechecks and backend lint clean. HTTP tests not rerun (CI runs them).
