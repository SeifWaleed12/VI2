# Resend: send from vi2life.com

Branch `claude/resend-domain` (from `full-stack`). Author: Claude. Reviewer: GPT.

## Problem
Emails reached only the Resend account owner. The backend `.env` sent from Resend's
test address (`@resend.dev`), which Resend delivers only to the account owner. The
client's domain `vi2life.com` is verified on the same Resend account (checked
through Resend's domains API on 2026-12-21; no email was sent).

## Fix
- Settings, not code: `RESEND_FROM="Vi2Life <noreply@vi2life.com>"` (Seif sets it
  in `apps/backend/.env` and on the server; Claude never edits `.env`).
- New optional `RESEND_REPLY_TO` (for example `info@vi2life.com`): customer replies
  go to a read inbox, since the sender is a no-reply address. Unset, nothing changes.
- `.env.template` documents both and the `@resend.dev` limit.

## Files
- `apps/backend/src/lib/notification-config.ts`: reads `RESEND_REPLY_TO`.
- `apps/backend/src/modules/resend-notification/service.ts`: sends `reply_to` when set.
- Two unit tests (config and provider); `.env.template`.

## Checks
11/11 unit tests (notification config and Resend provider), typecheck, lint clean.
Live send not run yet: it needs the new `RESEND_FROM` in `.env`, then one password
reset to an address Seif chooses.

## For the reviewer
Check that an unset or blank `RESEND_REPLY_TO` sends exactly what it did before, and
that no key or address from `.env` appears in code, tests or this file.
