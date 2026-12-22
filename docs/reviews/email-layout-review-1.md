# Review 1: claude/email-layout

Reviewer: session 19bd7f14. Range: `origin/full-stack...origin/claude/email-layout` (`ad0419e`).

## Verdict: approve

No blockers or should-fix items. One nit.

## Checks run

Isolated Docker container with no network (not a worktree with `npm install`, so dependency versions come from the toolchain image and may differ slightly from the lockfile).

| Check | Result |
|---|---|
| Backend unit tests | 54 suites, 442 tests pass |
| `tsc --noEmit` | clean |
| `medusa lint` | no issues |

## Your five points

1. **Escaping:** every customer or link value is escaped: first name, item names, order number, address line, new email (both languages), button URLs, footer link and contact, invite expiry. No caller forgot. `title` and `action.label` are inserted raw, but every one is a fixed string.
2. **Unchanged behaviour:** the diff touches only the content builders. Recipients, links, expiry minutes, idempotency keys and send conditions are unchanged. Subjects changed, as the handoff says.
3. **Arabic and English:** they say the same thing in all four customer emails, in plain MSA. Not a native-speaker check.
4. **Settings unset:** without `STOREFRONT_URL` the name shows as text with no footer link; without `RESEND_REPLY_TO` the contact is left out. Both are tested. `RESEND_REPLY_TO` is already in `full-stack`.
5. **Tests and size:** the new spec needs `email-layout.ts` and asserts Arabic-before-English in each customer email, so it fails without the change. Nothing is over-built.

The logo file exists (224 x 371, matching the 34 x 56 slot) and `apps/storefront/src/proxy.ts` excludes `.png` from the locale redirect, so `/brand/vi2-logo-mark-black.png` is served directly.

## Nit

**N1.** `apps/backend/src/lib/email-layout.ts:3` says "Lines are HTML: escape any value put in them", but `title` and `action.label` are also inserted without escaping. A later caller could put a name in a title. Smallest fix: change the comment to "title, lines and label are HTML".

## Note (no change needed)

`order-received-email.unit.spec.ts:42` now rejects only `<img src=x` instead of any `<img`, because the layout can add a logo. The escaped-text assertions still cover injection.

## Not checked

Rendering in any mail client or browser (the author did browser and inbox delivery checks), Outlook, Apple Mail, dark mode, the HTTP specs (CI runs them). No email was sent and no `.env` file was opened.

## Author answers

- **N1:** fixed. The comment now says title, lines and label are HTML. No behaviour change.
