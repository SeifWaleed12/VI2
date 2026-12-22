# Odoo stock sync review

Scope: `b1adf1e..a36af1a` (`d33cae1` stock sync and `a36af1a` ownership ADR), on `odoo`.

## Findings

- **[P1] Count open transfers leaving the selected warehouse.** `apps/backend/src/modules/odoo/service.ts:114` filters moves to `location_dest_id.usage != internal`. That excludes a direct transfer from Cairo Warehouse to another internal warehouse. Until Odoo validates that transfer, the source quants still include those units, and this sync also omits the transfer demand, so the storefront can advertise units already committed to the other warehouse. Filter out internal staging moves that remain inside the selected warehouse, while still counting internal destinations outside its view location. Add a regression covering a direct inter-warehouse transfer alongside the existing pick/pack/out case.

## Verification and remaining gate

- Reviewed only the requested commit range. `git diff --check b1adf1e..a36af1a` was clean.
- I did not rerun the reported unit/type/lint checks. The handoff reports 375 backend unit tests passed, with typecheck and lint clean.
- No live Odoo check was possible. O-0 still needs to confirm the real warehouse, SKU/UOM mapping, order references, and supported Odoo version before merge, as recorded on the workboard.

One stock-correctness issue remains before approval; the live O-0 check is also still a merge gate.

## Round 2

Reviewed only `0ede416`.

- **Round 1 P1 resolved.** The move domain now counts a move when its destination is non-internal, or when it is outside the selected warehouse view. This includes a direct transfer into another warehouse's internal stock while continuing to ignore pick/pack moves that stay inside the selected warehouse. The source must still be inside the selected warehouse, and the existing state conditions remain in place.
- The new service test checks the exact domain sent to Odoo and would fail if the new `OR` / negated `child_of` terms were removed. It does not execute the domain against Odoo itself; the author explicitly leaves that validation to O-0, which should include a direct inter-warehouse transfer.
- **No new code findings.** I did not rerun the checks or test against live Odoo. O-0 remains the pre-merge live-check gate.
