# Production Planning shifts in the mock

## Behavior

- Create and edit planning with a required Day or Night shift. New and legacy mock plans default to Day. New plans default to the current Singapore business date.
- Treat configured lane capacity as capacity per shift. Identify each reservation by the physical lane (`BcResourceId`), production due date, and shift. Day and Night never consume each other's capacity. The configured panel group still applies.
- Only processed plans with unscanned bundles reserve space. First Stock In or report gap validation releases the affected bundles. A slot expires the day after its production due date in Asia/Singapore.
- Changing shift preserves the selected products, quantities, and bundle calculation. Reload lane availability and recalculate lane allocation and Extra. Changing the date still resets sales order selection because its eligibility depends on the due date.
- Check capacity again immediately before Process in the mock API. If the balance changed, refresh the lane options and return to Auto Lane.
- Display shift in planning summary, list, and detail.

## Scope and verification

This change applies to `fe-html` and its in-memory mock API. Reservations are shared by operations within the running mock instance.

Verify independent shifts and dates, overflow rejection in the same slot, Draft behavior, and release after Stock In or report validation.
