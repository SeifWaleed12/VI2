# Review 1: Resend reply-to (`claude/resend-domain`, `53834d7`)

Reviewer: Claude (independent). Reviewed the single commit `53834d7` on top of `ac4c59d` in a separate worktree. No code was changed, no `.env` file was opened or printed, and nothing was sent to Resend.

## Verdict: approve

No blockers, no should-fix items. Three nits.

## The five checks

1. **Unset or blank `RESEND_REPLY_TO` sends the same request as before: yes.**
   - `notification-config.ts:18` trims the value, and `:37` adds `reply_to` only when the trimmed value is non-empty (`...(replyTo ? { reply_to: replyTo } : {})`). Unset and blank (`""`, `"  "`) both leave the key out of the provider options.
   - `service.ts:40` adds `reply_to` to the request body only when the option is truthy. With no option, the body is the same keys in the same order as before (`from`, `to`, `subject`, `html`, `text`). The existing test at `service.unit.spec.ts:15` (`toEqual` on the whole parsed body) still passes and covers this.
2. **Field name and format match Resend's REST API: yes, by my reading.** The REST body field is `reply_to` (a string, or an array of strings); the Resend SDK's `replyTo` is converted to `reply_to` before sending. A plain address such as `info@vi2life.com` is valid. I could not confirm this against the live API (the rules forbid calling Resend), and the Resend SDK is not installed here (the provider uses `fetch`), so this rests on Resend's documented API, not on a run.
3. **No key or `.env` content: confirmed.** I scanned the whole diff for key-shaped strings (`re_…`, `sk_`, `AKIA`, long tokens) and found none. The tests use `re_test` and `key`. The only committed env file is `.env.template`, whose new lines are empty (`RESEND_REPLY_TO=`) or comments. `vi2life.com` and `info@vi2life.com` are the client's public domain and inbox, not values copied from an `.env`.
4. **The tests fail without the change: confirmed by running them.** I ran the two new test files against the base source (`ac4c59d`, in a temporary worktree). Result: **2 failed, 9 passed**. The config test failed because `reply_to` was absent from the options, and the provider test failed with `Expected: "info@example.com"`, `Received: undefined`. With the change, all 11 pass.
5. **Over-built: no.** Two conditional lines, one optional field in `Options`, two tests, template text. Nothing else.

## Findings

### Blocker
None.

### Should fix
None.

### Nit
- **N1. `docs/WORKBOARD.md:355`** (staging to-do 13, "Set `RESEND_API_KEY` and `RESEND_FROM`") does not mention the optional `RESEND_REPLY_TO`. Fix: add "optionally `RESEND_REPLY_TO` (for example `info@vi2life.com`)". Without it, the server may go live with replies going to the no-reply address.
- **N2. `notification-config.unit.spec.ts:17-20`**: the new test covers a value with spaces but not a blank one. Blank is covered only by reading the code. Fix, one line: `expect(providers({ ..., RESEND_REPLY_TO: "  " })[1].options).not.toHaveProperty("reply_to")`.
- **N3. `.env.template:19-22`**: the example now carries the client's real brand and domain («Vi2Life <noreply@vi2life.com>»); the old text used a placeholder (`yourdomain.com`). It is not a secret and it is a template, but a template that other deployments copy is easier to misuse with real addresses in it. Fix: keep `yourdomain.com` in the template and leave the real values to the handoff doc and the server's settings.

## Commands run (in the review worktree, from `apps/backend`)

| Command | Result |
|---|---|
| `npx jest --runInBand src/lib/__tests__/notification-config.unit.spec.ts src/modules/resend-notification` | 2 suites, **11 tests pass** |
| `npm run typecheck` (includes `src/admin/tsconfig.json`) | exit 0, clean |
| `npm run lint` | exit 0, no lint issues |
| The two new test files run against the base source `ac4c59d` | **2 failed, 9 passed** (the new tests fail without the change, as they should) |
| Secret scan of `git diff ac4c59d HEAD` | no matches |

Not done: no live send (not allowed), and the Resend field name was not checked against the live API (see check 2).
