# O-1 Odoo module and client review

Reviewed commit `515e46e` only, based on `claude/work` at `ba47399`. O-0 remains unresolved, so this review covers source and mocked tests only; no credentials or live Odoo instance were used.

### [P2] Restrict plaintext HTTP to loopback

`apps/backend/src/lib/odoo-config.ts:23-25` accepts any `http:` URL outside production, while `apps/backend/src/modules/odoo/service.ts:84-88` sends the API key in every JSON-RPC request body. If a development or staging environment points at a remote Odoo host over HTTP, the integration transmits the credential without transport encryption. The template intends HTTP only for a local test server; enforce that by allowing HTTP only for loopback hosts and require HTTPS for other hosts in every environment.

The O-1 module otherwise has a focused service boundary, a 10-second request timeout, concurrent sign-in promise reuse, auth-cache invalidation, categorized failures, SKU lookup validation, and a config gate that leaves the backend usable when Odoo is absent. The mocked tests cover the key response and failure cases, but were not run in this review. The real connectivity check remains correctly blocked on O-0. Once D1 identifies the Odoo version, confirm whether this JSON-RPC client is acceptable or migrate to JSON-2 where required.

## Re-review: `b36e1d2` on `odoo`

Reviewed the requested O-1 commit against `full-stack` (`b36e1d2` only).

The prior plaintext-HTTP finding is resolved: `odoo-config.ts` compares the parsed hostname against exactly `localhost`, `127.0.0.1`, and `[::1]`; the tests reject remote HTTP hosts and `localhost.example.com`. The module addition is additive in `medusa-config.ts`: the full-stack translation, product-review, brand, EDA, loyalty, RBAC, Resend notification, Redis, and file-provider entries remain registered alongside Odoo. The code is otherwise retained from the earlier reviewed implementation. Failed sign-in promises clear themselves; concurrent first calls share the cached authentication promise. The API key is sent to Odoo but is not logged, and there is no customer-facing path in this O-1 scope. JSON-RPC and production-without-Odoo-until-O-2 remain the documented O-0/O-2-gated shortcuts.

### [P2] Do not let a stale auth failure clear a newer sign-in

`apps/backend/src/modules/odoo/service.ts:39-46` unconditionally sets `this.uid = undefined` when any call made with a cached uid returns an auth error. With overlapping calls, one request can fail using the old uid, trigger a successful new sign-in on another request, and then a later old-uid failure can clear that newer cached login. The next Odoo call signs in again; several delayed failures can cause repeated authentication requests. Invalidate only the cache generation/promise used by the failing request, and add a test where an old request fails after a newer sign-in has succeeded.

The implementation correctly shares the initial sign-in by inspection, but the added service tests exercise sign-in calls sequentially, not concurrently. Claude's reported unit/type/lint results were not rerun in this review. The live Odoo check remains gated on O-0. **One open P2; O-1 needs this cache-invalidation race fixed before approval.**

## Recheck: `375ed58`

Reviewed only `375ed58` against its parent `b36e1d2`.

The P2 is resolved. `call()` retains the sign-in promise used for that request and clears the cache only if that same promise is still current. The delayed auth failure from the older UID therefore cannot evict the newer UID 8 sign-in. The `signIn()` rejection handler also cannot clear a later promise: its cached promise remains non-null until its own catch handler clears it, so another call cannot install a replacement first.

Both tests' request ordering is valid. The stale-failure test issues the shared UID 7 authentication, starts two calls (first failure, second held), starts and completes a new UID 8 sign-in, releases the older failure, then checks that the fourth call reuses UID 8. Its six-request assertion catches another authentication. The simultaneous-first-call test starts both calls before resolving the shared authentication and verifies one authenticate plus two calls using UID 7.

**Approved. No open problems in this recheck.** No tests were rerun and no live Odoo call was made; O-0 remains the live-check dependency.
