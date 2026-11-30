# WP-1 / WP-2 verification

Implementation: `Executed` for Master Data Truck, User Management, Role Management, Product, Customer Management, Project Management, and Yard Configuration. All 31 routes are registered with the source permissions. The new domain pages consolidate list/add/detail/edit exports into `*-page.js`; the route contract and paths are unchanged. Existing Truck implementation was retained and reviewed.

## Executed

`node scripts/master-data-check.mjs` — PASS:

- Truck pagination/order, duplicate configuration and tolerance guards, create/update/delete.
- Real permission registry: 91 entries, Internal 84 and External 10; permission group indeterminate state, implied permission closure, incompatible audience rejection.
- Role duplicate/protected deletion guards; account Internal filtering, pagination, create/update/delete, password exclusion, own/protected-account guards.
- Panel code `PX1006407600XXXXW30`; product inactive, ever-published and BC locks; BC product search/import/status.
- Customer/project joins; preserved foundation project IDs/names; assignments and removals; manual allowed-product membership/self-collection, BC-linked membership restriction.
- Yard capacity bounds/precision, integer-millimetre totals, candidate consumption, optimistic version conflicts, create/update.
- Every registered Master Data route module imports successfully.
- Audit corrections: BC import uses each selected candidate's dimensions, wire, UoM, weight and normalized code instead of copying another Product Master; missing import IDs produce warning summaries; the protected Admin guard remains attached to its UUID after renaming; Truck detail disables upload/remove as well as form controls; out-of-order Yard lane responses cannot replace the latest selection.
- `node scripts/master-data-render-check.mjs` — PASS: executes the actual Product form template for add/detail/inactive states and the actual BC result table renderer for New/Imported/Conflict/Completed/Unknown states, escaped values and the five-row selection cap. This is template execution, not a browser test.
- Source parity corrections include field placeholders, wired-thickness choices, Yard table column order/action titles, breadcrumbs, BC status tooltips/variants, domain-specific import summaries and optional-password edit payloads. Customer User detail retains an external user's current role label even when reached from a Project's User Management link.
- Source Form.Item rendering now places 18px bold labels inside controls at top 12px/left 18px, with large 79px controls and content padding above 43px. Form grids use 36px spacing; compact BC search and small Yard lane controls retain their source sizes. Product production references render as disabled inputs, and Truck/Yard custom labelled controls follow the same source geometry. Renderer assertions cover these classes and retained compact sizes; this check makes no browser or visual acceptance claim.
- Main Master Data lists and Customer Users now use source simple pagination. Quick jump is enabled except on the main Customer list; the 10/20/50/100 size chooser follows AntD's default total-over-50 threshold. Project detail's local Allowed Products pagination remains simple without extra route-level markers.

JavaScript syntax and `git diff --check` — PASS. No changes were made to router, dashboard layout, shared DOM/form helpers or theme CSS. Domain forms preserve disabled identity controls while requests run and restore the same locks after errors.

## NOT RUN

Browser interaction, console, 390px page overflow, dark visuals and exact visual parity are NOT RUN. This environment prevents Chrome/Chromium startup (`spawn EPERM`; native headless launch reports Access denied). Source and API checks do not imply browser acceptance. Use the existing per-menu acceptance checklists for UI follow-up.

## Deliberate implementation details

- BC integration is simulated in the owning API modules. Product and Customer jobs complete on the first poll; Project jobs complete on the second. Real queues and presigned uploads are outside this mock port.
- Customer User Project assignment, Yard candidates and the Project Customer filter use searchable Basecoat popover pickers. Original ID-valued selects are retained hidden for FormData/validation; selected values, read-only locks and request cleanup are preserved.
- The customer-user account table retains a visual inert checkbox in User Management. No bulk action exists in the source.
- Product and Customer creation entry points remain disabled/absent as specified. Product `/add` remains available by URL with its permission guard.
- Unregistered `role-list.js`, `role-form.js`, and `role-detail.js` appeared from concurrent workspace work and were preserved. The registered Role Management flow uses `role-page.js`.
