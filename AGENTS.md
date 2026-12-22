# AGENTS.md - Vi2

Egyptian health and wellness e-commerce: Medusa v2 backend (`apps/backend`) and Next.js storefront (`apps/storefront`), in an npm/Turborepo workspace. The installed versions in each `package.json` are authoritative.

Read `docs/WORKBOARD.md` before starting a task.

Priorities: correctness, security, maintainability, testability, performance.

## 1. Rules

- Use Medusa's native capabilities before custom ones. Never modify Medusa core or `node_modules`.
- The storefront talks only to the Medusa API. No direct PostgreSQL, Odoo, Paymob or Bosta access.
- Business rules live in the backend. Never trust prices, totals, stock, discounts, shipping cost, identity or payment success sent by a client. A payment timeout is not a payment failure.
- Secrets stay server-side and out of logs. Customer data is scoped to the signed-in customer.
- Enforce authorization on the server, validate all untrusted input, use HTTPS in production and configure CORS deliberately.
- Never edit a production schema by hand; use migrations.
- Do not invent business rules, data ownership, API contracts or provider behavior. If it is unclear, ask.
- External calls have a timeout, bounded retries and idempotency.
- Make the smallest change that fully solves the task. No unrelated refactors, and no new dependency, service or abstraction without a real need.
- Every behavior change has a test. Never delete or weaken a test to make a change pass.
- A change to permissions, roles, auth or `medusa-config.ts` is also checked in the running app (start the backend, sign in, call the affected routes).

## 2. Owner decisions

- Two roles only: `admin` and `manager` (Catalog Manager).
- Login is email and password. Phone OTP and OAuth are Phase 2.
- Paymob, Bosta and Odoo: their requirements are still being collected (`RD vs1.pdf` and an unanswered questionnaire that is not in git). Do not build, stub or guess them until Seif releases the work. Odoo is parked, so Medusa holds stock.
- The full list is under "Decided" in `docs/WORKBOARD.md`. MVP limits are in `docs/MVP-SCOPE.md`.

## 4.1 Code quality

Owner rule (2026-11-02): every line written or changed follows Clean Architecture, SOLID and sections 4.1 and 4.2. Reviewers report a breach as a finding, the same as a bug. Do not rewrite existing code unless the owner asks.

SOLID and Clean Architecture, applied through Medusa's primitives: dependencies point inward, one business rule lives in one place, routes and components stay thin. Add an interface or layer only when it removes real coupling or duplication. Comments explain why.

## 4.2 Where code goes

Backend:

| Code | Home |
|---|---|
| HTTP parsing, input validation, response shape | Route or middleware, nothing else |
| Multi-step write that needs rollback | Workflow with compensation |
| Business decision | Plain function in `src/lib`, testable without a server |
| Data for a custom feature | Medusa module |
| External system | Provider or adapter module; callers never see its client |
| Event or scheduled work | Subscriber or job that calls the same code as the route |

`src/lib`, `src/modules` and `src/workflows` never import from `src/api`, `src/subscribers`, `src/jobs` or `src/admin`.

Storefront:

| Code | Home |
|---|---|
| Markup and user input | Page or component |
| Screen state and behavior | Hook beside the screen |
| A customer action spanning several API calls | Named function outside the component |
| Medusa calls and data mapping | `src/lib/medusa/services` |
| Pure helpers and checks | `src/lib`, which never imports from `app`, `components`, `context` or `providers` |
| Customer-facing text | A message key in `src/lib/i18n.ts`, in English and Arabic |

A value that decides behavior is one named constant. Known breaches are listed under "Architecture debt" in the workboard: fix the part you touch.

## 5. Commands

Package manager is npm. Run from the root:

```bash
npm run check          # test + typecheck + lint
npm run backend:dev    # port 9000
npm run storefront:dev # port 3000
```

Backend HTTP and module tests need PostgreSQL:

```bash
cd apps/backend
npm run test:integration:http
npm run test:integration:modules
```

## 6. How we work

- One Claude session is the reviewer. Every other session is an author. The reviewer does not edit the author's code.
- A task that changes files starts in your own worktree, on `claude/<task>` from a freshly fetched `origin/full-stack`, without being asked. Never switch the main `vi2` folder's branch. `full-stack` is the main branch; never commit to it or to `main`.
- After the merge, check the worktree has nothing uncommitted, unpushed or linked, then ask Seif before removing it.
- When done: run the checks, commit only your files, write `docs/reviews/<task>.md` (branch, base commit, commits, checks, what was not checked, data changed outside git, a prompt for the reviewer), push.
- The reviewer writes `docs/reviews/<task>-review-<round>.md` on the same branch. The author fixes, answers in that file and pushes again.
- Only Seif merges.
- Ask Seif before changing `package.json`, the lockfile, an `AGENTS.md` or `docs/decisions/`, and before any recursive delete or worktree removal.
- Never link a worktree's `node_modules` to another folder; run `npm install` in the worktree.

## 7. Off-limits

`.env` files, `.medusa/`, `node_modules/`, applied migrations, generated build output, other sessions' folders. No destructive database command without explicit confirmation.

## 8. References (read only when the task needs them)

`docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `docs/INTEGRATIONS.md`, `docs/DATA-OWNERSHIP.md`, `docs/TESTING.md`, `docs/CATALOG-CONTRACT.md`, `docs/DEPLOYMENT.md`, `docs/decisions/`. `docs/archive/` is history: do not follow it.
