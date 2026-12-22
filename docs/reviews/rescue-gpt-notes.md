# Rescue design docs and Odoo review notes

Asked by Seif on 2026-12-22. Branch `claude/rescue-gpt-notes`, from `origin/full-stack` d01c956.

Six files that existed only uncommitted in the old `vi2-gpt-review` folder, copied unchanged:
`apps/storefront/DESIGN.md`, `apps/storefront/PRODUCT.md` (written 2026-10-10) and
`docs/reviews/odoo-{integration-plan,module,orders,stock-sync}.md`.

Not checked: whether DESIGN.md and PRODUCT.md still match the storefront, or whether the Odoo
findings were later fixed. Odoo is parked. `.impeccable/design.json` was not copied. No tests run (docs only).

## Prompt for the reviewer

Review `claude/rescue-gpt-notes` against `origin/full-stack`: check the six files hold no secrets, and
say where DESIGN.md or PRODUCT.md contradict the current storefront.
