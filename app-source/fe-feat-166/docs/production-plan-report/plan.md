# Production Plan Report — Frontend Plan

Status: **Approved general plan → FE implementation plan** (2026-11-23)
Size: **L**
BE counterpart (contract source of truth): `backend-feat-166/docs/production-plan-report/plan.md`
Dependency: BE PR merges first → regenerate SDK (`app/sdk`, never hand-edited).

## 1. Goal

New Inventory menu **Production Plan Report** that monitors, per PROCESSED Production
Planning and per **Lane**, how many planned bundles were stocked in. If a lane is short,
a user can **Validate** it with a note (irreversible): the lane becomes Not Completed and
the gap PCS return to the Sales Order line, so the SO is selectable again in Create
Production Plan for the gap quantity only.

The old **Stock Report** page is removed from Stock Management. Legacy QR batches are not
shown; planning bundle QR data lives in `/inventories/production-planning/:id?tab=bundles`.

## 2. Business rules (from BE plan §3)

| Level | Status | Rule |
| --- | --- | --- |
| Lane | `ON_CHECKING` — "On Checking" | stock-in < planned, not validated |
| Lane | `COMPLETED` — "Completed" | stock-in = planned (automatic) |
| Lane | `NOT_COMPLETED` — "Not Completed" | validated with gap (note shown) |
| Planning | `ON_CHECKING` — "On Checking" | any lane On Checking |
| Planning | `FULL_STOCK_IN` — "Full Stock-In" | all lanes Completed |
| Planning | `PARTIAL_STOCK_IN` — "Partial Stock-In" | none On Checking, ≥1 Not Completed |

- Validate: per lane, only when `lane.canValidate` (On Checking, stock-in > 0, permission). Note required (1..1000 chars). Irreversible.
- Counts are in bundles (PCS shown as secondary). Stock-out is not shown.
- Percentage: 2 decimals, `—` when null.
- Filter by production **due date** range (max 3 months), status, yard, planning code search.

## 3. Current state (evidence)

| Area | Evidence |
| --- | --- |
| Sidebar Inventory menu | `app/routes/_dashboard/sidebar.tsx:162-190` |
| Stock Report entry button | `app/routes/_dashboard.inventories.stock-management._index/route.tsx:80-86` |
| Stock Report route/queries | `app/routes/_dashboard.inventories.stock-management.stock-report/*`, `app/queries/stock-reports.ts`, `app/hooks/use-stock-report-queries.ts`, `app/lib/stock-report.ts`, `app/queries/index.ts:14,48` |
| Permission constants | `app/lib/permission.tsx:10-16` |
| Planning detail tabs (`?tab=bundles`) | `app/routes/_dashboard.inventories.production-planning.$id._index/route.tsx:35-37`, `planning-detail-tabs.tsx` |
| Placeholder stock-in progress on planning pages | `app/lib/production-planning-progress.ts` (always Not Generated / 0) |
| Stock-in result reasons rendered raw | `app/routes/_dashboard.inventories.stock-management._index/partials/stock-process-result-modal.tsx:203-210` |
| Routing | `react-router` flat routes (`app/routes.ts`) |
| Query keys | `@lukemorales/query-key-factory`, registered in `app/queries/index.ts` |

## 4. Routes & files

| New file / folder | Purpose |
| --- | --- |
| `app/routes/_dashboard.inventories.production-plan-report._index/route.tsx` | List page: header, summary cards, filter, table |
| `…production-plan-report._index/plan-report-summary.tsx` | 4 cards: Planned Bundles, Stock-In Bundles, Gap Bundles, % Stock-In (+ counts per status) |
| `…production-plan-report._index/plan-report-filter.tsx` | Due-date range (default: current month in config TZ), status select, yard select (reuse `/dropdown/production-planning-yards`), code search |
| `…production-plan-report._index/plan-report-list.tsx` | Table (see §5.1), row click → detail |
| `…production-plan-report._index/hooks/use-plan-report-search-params.ts` | URL-synced filters + pagination (pattern of `useInventoriesQrGeneratorSearchParams`) |
| `app/routes/_dashboard.inventories.production-plan-report.$id._index/route.tsx` | Detail: overview card + lane cards |
| `…production-plan-report.$id._index/plan-report-overview.tsx` | Planning code (link to planning detail), due date, yard, SO count, totals, status |
| `…production-plan-report.$id._index/plan-report-lane-card.tsx` | Lane header (code, counts, status tag, Validate button / validation info) + SO table |
| `…production-plan-report.$id._index/validate-lane-modal.tsx` | Note textarea + irreversible warning + confirm |
| `app/queries/production-plan-reports.ts` | `summary`, `list`, `detail` query keys |
| `app/lib/production-plan-report.ts` | Status labels/colors, percentage formatter, filter defaults/validation, all UI strings |
| `app/components/plan-report-status-tag.tsx` | Shared status tag for lane & planning |

## 5. UI

### 5.1 List table columns
Planning Code · Production Due Date · Yard · SO Count · Lanes (`completed / total`, tooltip with per-status counts) · Planned Bundles · Stock-In Bundles · Gap · % Stock-In · Status.
Default order from BE (due date desc). Empty state: "No production plan in this period".

### 5.2 Detail
- Overview card (status tag, totals, link "Open Production Planning" → `/inventories/production-planning/:id?tab=bundles`).
- One card per lane (sorted by lane code):
  - Header: lane code · `stockIn / planned` bundles (PCS secondary) · gap · status tag.
  - `ON_CHECKING` + `canValidate` → **Validate** button.
  - `ON_CHECKING` + stock-in 0 → disabled button, tooltip "Validation needs at least one stocked-in bundle".
  - `NOT_COMPLETED` → info box: note, validated by, validated at, gap bundles/PCS, "Returned to Sales Order: N pcs".
  - SO table: Source (SO code / "Without SO" / "Extra") · Product (code – name, length) · Planned · Stock-In · Gap · Returned PCS (only when validated).

### 5.3 Validate modal
- Title "Validate Lane {laneCode}".
- Summary: planned / stock-in / gap bundles & PCS and the SO lines that will receive the returned PCS (from lane rows).
- Warning (antd `Alert type="warning"`): "This action is irreversible. Missing bundles will be recorded as gap, their quantity returned to the Sales Order for re-planning, and further stock-in or undo for this lane will be rejected."
- Note textarea (required, max 1000, counter). Confirm button disabled until valid.
- On success: toast, invalidate `productionPlanReports.*`, `productionPlannings.*`, `salesOrderPlanningMonitors.*`, and SO dropdown queries used by Create Production Plan.
- On 409 (`PLAN_REPORT_LANE_ALREADY_VALIDATED`, `…_COMPLETED`, `…_NO_STOCK_IN`): show BE message, refetch detail.

## 6. Permissions & navigation

- `app/lib/permission.tsx`: add `INVENTORY_PRODUCTION_PLAN_REPORT_READ = "inventory.production_plan_report.read"` and `…_VALIDATE = "inventory.production_plan_report.validate"`.
- Sidebar (`sidebar.tsx`): add "Production Plan Report" under Inventory after "Sales Order Planning Monitor", path `/inventories/production-plan-report`, permission `read`, icon (reuse `ChartIcon`/`GraphIcon`).
- Routes guard with `read`; Validate button rendered only with `validate` (BE also enforces).

## 7. Remove Stock Report

- Delete route folder `_dashboard.inventories.stock-management.stock-report/` (incl. `debug/`).
- Remove the "Stock Report" button and `isAllowedStockReport` from `stock-management._index/route.tsx`.
- Delete `app/queries/stock-reports.ts`, `app/hooks/use-stock-report-queries.ts`, `app/lib/stock-report.ts` (move any reused date-range helper — e.g. 3-month validation / config timezone default — into `app/lib/production-plan-report.ts` first), unregister in `app/queries/index.ts`.
- Remove `INVENTORY_STOCK_REPORT_READ` from `permission.tsx` once unused.
- Remove `docs/features/stock_movement/stock-report.md` and `docs/testing/stock_movement/production-planning-stock-report-browser-test.md` stock-report parts; update `docs/README.md` index.
- Mutation-refresh code that invalidates `stockReports` keys → invalidate `productionPlanReports` instead: `qr-generator.add/route.tsx:51` (drop it), `stock-management.$id/stock-movement-undo-modal.tsx:77`; also add `productionPlanReports._def` invalidation after stock-in in `modal-stock-in.tsx`.

## 8. Stock-in / undo messages

- `stock-process-result-modal.tsx`: map reason codes to labels (keep raw code fallback); add `PLANNING_LANE_VALIDATED` → "Production plan for this lane has been validated".
- Undo modal (`stock-management.$id/stock-movement-undo-modal.tsx`): new blocker `PLANNING_LANE_VALIDATED` with same message; confirm it already renders BE blocker text, otherwise add mapping.

## 9. Edge cases (UI)

| # | Case | UI |
| --- | --- | --- |
| U1 | QR not generated yet (stock-in 0) | lane On Checking, Validate disabled with tooltip |
| U2 | Lane completes while modal open | 409 → message + refetch, modal closes |
| U3 | Two users validate same lane | second gets 409 ALREADY_VALIDATED → refetch |
| U4 | User lacks validate permission | no button; info only |
| U5 | Date range > 3 months / invalid | inline filter error, no request |
| U6 | Planning without SO (WITHOUT_SO/EXTRA rows) | Source shows "Without SO"/"Extra", Returned PCS "—" |
| U7 | Deep link to non-PROCESSED / missing planning | 404 state with back link |
| U8 | Long product names / many lanes | clamp with title tooltip; cards stack on mobile width |

## 10. Testing & docs

- Unit (pure helpers in `app/lib/production-plan-report.ts`): status label/color mapping, percentage formatting, filter validation/defaults.
- Manual checklist: `docs/testing/production-plan-report/production-plan-report-browser-test.md` — list filters/pagination, detail lanes, validate happy path + each 409, SO reappears in Create Production Plan with gap qty, stock-in rejection message, undo blocked, permission variants, Stock Report menu gone.
- Feature doc: `docs/features/production-plan-report.md` (after implementation; replace this plan's decisions there) and link from `docs/README.md`.
- `npm run typecheck` + build.

## 11. Out of scope

- QR generation from planning and the bundles tab QR data (other branch).
- Replacing the placeholder progress in `production-planning-progress.ts` on Production Planning list/detail (can reuse the report data later — separate change).
- Mobile app scan UI.
- Stock-out view, BC, undo of validation.

## 12. Implementation order

1. Pull BE swagger, regenerate SDK.
2. `lib/production-plan-report.ts`, permissions, query keys.
3. List page (summary + filter + table) → detail page → validate modal.
4. Sidebar entry; stock-in/undo reason mapping.
5. Remove Stock Report + query invalidation updates.
6. Docs + manual checklist + typecheck/build.
