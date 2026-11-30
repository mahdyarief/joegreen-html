# WP-5 / WP-6 verification

## Executed

`node scripts/inventory-render-check.mjs` — PASS:

- Runs the HTML renderer used for non-empty Auto Bundle results, catching the former undeclared `editable` reference. Checks escaped names, counts, remainder labels and empty states.
- Runs the selected-source volume and detail Sources / PO renderers with repeated SO lines, separate Without SO / Extra groups, partial volume, different allocated lanes and repeated PO items.
- Drives the actual Draft page through Select Sources → Auto Bundle → Auto Lane → Summary using a bounded outlet harness. The harness verifies JavaScript render branches and saved-calculation hydration; it does not parse HTML, implement a browser DOM, or certify visual behavior.
- Executes each Inventory page's initial render with real mock API responses, including all Planning detail tabs, through the same outlet harness.

`node scripts/inventory-check.mjs` — PASS:

- QR normalization; item-code mapping; three-month boundaries; source-panel allocation; automatic bundle division and lane capacities.
- Dry-mass/density concrete volumes, missing-input errors and real-mode estimates.
- Initial physical bundle/balance consistency and Stock Out of an existing in-stock bundle; subsequent Stock In/Out balances/history, low-stock filters, duplicate/unknown-outcome safeguards.
- Broken Product quantity/category reason validation and filtered reports.
- Adjustment output/source invalidation and offcut accounting.
- Derived report status coverage, stale lane conflicts, validation and returned SO quantities visible to Monitor.
- Planning Draft creation/update/process/delete, version guards, calculated volume snapshots and processed SO counter updates; Monitor pagination.
- Regular/Extra PO separation and linking of Extra source allocations to the shared Extra PO.

Inventory JavaScript syntax and `git diff --check` — PASS.

## NOT RUN

Browser interaction, console, 390px overflow, dark-mode visuals and exact visual comparison remain **NOT RUN**. Chrome/Chromium process startup is blocked by the host sandbox (`spawn EPERM` / Access denied). Passing API and renderer checks does not establish browser acceptance.

## Approved port boundaries

- Basecoat/Tailwind components replace Ant Design widgets.
- Manual entry and keyboard scanners are supported; camera is optional and omitted.
- Legacy Stock Management and QR Generator routes remain skipped by owner decision.
- Mock data/mutations reset on reload. Generated QR uploads can be `null`, displayed as Pending/unavailable.
- Lane PDF print/download uses the plan-approved printable HTML shortcut.

No additional functional exception is claimed from the lack of browser access. Use each menu's acceptance checklist to complete browser verification.
