# Sales Order Planning Monitor

| | |
|---|---|
| Menu path | `/inventories/sales-order-planning-monitor` (sidebar group: Inventory) |
| Visible to | INTERNAL |
| Permission | `inventory.sales_order_planning_monitor.read` (route guard). Allocation links to planning detail also need `inventory.production_planning.read` |
| Work package | WP-6 |
| Depends on | WP-0 `filter-bar.js`, `lib/format.js`, `status-badge.js` (order status from WP-0 `display-order-status` extension). `planning-shared.js` (formatters, `headerHint`, `monitorHints`) from `production-planning.md` |
| Size | ~176 route LOC + 129 LOC controls. Complexity **Low** (read-only) |
| Status | Implemented with mock API; browser NOT RUN |

Read first: `fe-feat-166/docs/features/stock_movement/sales-order-planning-monitor.md`. This menu is read-only and makes no writes.

## Routes

| Hash path | Page file to create (`fe-html/js/pages/inventories/`) | Source (`fe-feat-166/app/routes/`) | Permission |
|---|---|---|---|
| `/inventories/sales-order-planning-monitor` | `so-planning-monitor-list.js` | `_dashboard.inventories.sales-order-planning-monitor._index/route.tsx` | `inventory.sales_order_planning_monitor.read` |
| `/inventories/sales-order-planning-monitor/:id` | `so-planning-monitor-detail.js` | `_dashboard.inventories.sales-order-planning-monitor.$id._index/route.tsx` | same |

Shared filter controls, `useMonitorControls` and `AllocationStatusTag` come from `app/components/sales-order-planning-monitor-controls.tsx`. Port them as `so-planning-monitor-controls.js`. Put `monitorHints` in `planning-shared.js`, because the Production Planning SO picker uses it too.

Back link: the list stores its query in `sessionStorage["monitor-list-search"]`. The detail's "Back to Sales Order Planning Monitor" link uses it (`lib/production-planning-navigation.ts:9-15`).

## Screens

### List (`_index/route.tsx`)

- Title "Sales Order Planning Monitor". Description "Track Sales Order panel quantities allocated to processed production planning." (`:32`). No header action.
- Filters (`controls.tsx:107-129`). Text inputs commit after a 500 ms debounce. Any change sets `page=1`.
  | Control | Placeholder (also aria-label) | Query param | Width hint |
  |---|---|---|---|
  | search | "Search Order ID or Customer PO" | `search` | basis 300px |
  | search | "Search Company Name" | `company` | basis 240px |
  | search | "Search Project Name" | `project` | basis 240px |
  | select (clearable), aria "Planning Status" | "All Planning Statuses" | `status` | `NOT_PLANNED` "Not Planned", `PARTIAL` "Partial", `FULL` "Full" |
- Pagination: `page`, `pageSize` (default 10, max 100; `controls.tsx:38-81`). Validation messages:
  - "The page settings are not valid. Select Reset filters to continue."
  - "The Planning Status filter is not valid. Choose another status or select Reset filters."
  - These show as a warning inside the table empty area, with a "Reset filters" button. The filters stay visible and no request is made.
- Table (`:22-28`, fixed layout, about 1395 px, horizontal scroll):
  1. ORDER ID: `orderCode`.
  2. CUSTOMER PO: or "-".
  3. PROJECT: code (xs muted), then name. "-" when absent.
  4. COMPANY NAME: `Project.Customer.company` or "-".
  5. PANEL LINES ⓘ `monitorHints.panelLines`, right-aligned.
  6. FULL ⓘ, right-aligned.
  7. PARTIAL ⓘ, right-aligned.
  8. NOT PLANNED ⓘ, right-aligned.
  9. ACTION: sticky right, eye icon, title "View detail" → `/:id`.
- Hint texts: copy `monitorHints` exactly from `controls.tsx:13-27`.
- Empty and error states (`:37`):
  - API error: "Unable to load Sales Orders. Select Retry to try again." with "Reset filters" and "Retry".
  - Page > 1 with no rows: "This page is empty. Go to the first page to view Sales Orders." with "Go to first page".
  - Otherwise: "No Sales Orders found. Try changing or clearing the filters.".
- Pager shows "a-b of N".

### Detail (`$id._index/route.tsx`)

- `:id` must match `/^[1-9]\d*$/`. Otherwise show the error alert "Invalid Sales Order monitor link." and the link "Back to Sales Order Planning Monitor" (`:53`).
- Loading: "Loading Sales Order monitor...". Error or not found: the alert with the API message, or "Sales Order not found.", plus "Retry Overview" and the back link (`:54-55`).
- Title = `orderCode`. Description "Sales Order Planning Monitor". Back link "Back to Sales Order Planning Monitor" (`:63`).
- Card "Overview" (box icon; `:65-82`):
  - Grid: ORDER ID; CUSTOMER PO; PROJECT (code muted, then name); COMPANY NAME; ORDER STATUS (`displayOrderStatus(status)`, reuse the WP-0 order-status badge); PLANNING STATUS ⓘ `monitorHints.orderStatus` (allocation badge).
  - Muted tile row: PANEL LINES ⓘ, FULL ⓘ, PARTIAL ⓘ, NOT PLANNED ⓘ.
- Section heading "Panel Lines". Filters: "Search Item Code" (`search`) and "All Planning Statuses" (`status`). The `controls.tsx` `detail` variant sets `useMonitorControls(20)`, so `pageSize` max is 20.
- "Expand All" / "Collapse All" button above the table, right-aligned. It covers only visible rows that have allocations. Disable it when there are none or while loading/error. Expansion resets on page, filter or reload (`:40-43`, `:91`).
- Lines table (`:44-52`):
  1. SALES ORDER LINE: `displayOrder`, right-aligned.
  2. PRODUCT / ITEM CODE: name (bold), then `itemCode ?? snapProductCode` (muted).
  3. LENGTH (mm): "-" when null.
  4. SALES ORDER QTY (PCS) ⓘ `ordered`.
  5. PLANNED QTY (PCS) ⓘ `planned`.
  6. REMAINING TO PLAN (PCS) ⓘ `remaining`.
  7. PLANNING STATUS ⓘ `lineStatus`: badge Full green, Partial orange, Not Planned default (`controls.tsx:32-36`).
- Expanded row: an allocations sub-table (`:103-123`):
  - PLANNING CODE: a link to `#/inventories/production-planning/{planningId}?monitor={orderId}`, only with `inventory.production_planning.read`. Plain text otherwise.
  - PO NUMBER (BC): or "-".
  - YARD / LANE: "{yardCode} / {laneCode}".
  - INITIAL PLAN (PCS) ⓘ = `allocatedQty`.
  - RETURNED TO SO (PCS) ⓘ = `returnedPcs`.
  - CURRENT PLAN (PCS) ⓘ = `currentPlannedPcs`.
  - Summary row "Allocation Total (PCS)" with the three sums.
- Lines pager: "a-b of N" with a page-size select of 10 / 20 only (`:126`).
- Lines empty and error states (`:58`, `:95`):
  - "There is too much planning detail to display. Show fewer rows per page or narrow your filters." for code `PRODUCTION_PLANNING_MONITOR_ALLOCATION_LIMIT`.
  - "Planning quantities do not match this Sales Order. Contact your administrator for help." for `PRODUCTION_PLANNING_DATA_INCONSISTENT`.
  - Otherwise "Unable to load panel lines. Select Retry to try again.", with "Retry".
  - Page > 1 with no rows: "This page is empty. Go to the first page to view panel lines." with "Go to first page".
  - Otherwise use the table's empty state.
  - A lines error keeps the Overview.

## Data (mock API)

- Source calls (`app/queries/sales-order-planning-monitors.ts`):
  - `listSalesOrderPlanningMonitors({page,pageSize,search,companyName,projectName,planningStatus})`
  - `getSalesOrderPlanningMonitor({id})`
  - `listSalesOrderPlanningMonitorLines({id,page,pageSize,itemCode,planningStatus})`
- `js/api/sales-order-planning-monitors.js`, key `salesOrderPlanningMonitors`:
  - `list({page,pageSize,search,companyName,projectName,planningStatus})` → `{ data: PlanningMonitorRecord[], meta }`.
  - `get(id)` → `PlanningMonitorOverview`, or `fail("Sales Order not found.")`.
  - `lines(id, {page,pageSize,itemCode,planningStatus})` → `{ data: PlanningMonitorLine[], meta }`.
  - Optional: SO id 9999 fails with `Object.assign(new Error("..."), { code: "PRODUCTION_PLANNING_MONITOR_ALLOCATION_LIMIT" })`, to exercise that message.
- No own mock array. **Derive everything** from `mock/production-plannings.js` (owned by `production-planning.md`):
  - Records come from `salesOrders` (ids, orderCode, customerPoNumber, Project).
  - Line fields: `quantity`, `qtyProductionPlanned` and `qtyRemainingToPlan` from each SO line. `planningStatus` is `FULL` when remaining is 0, `NOT_PLANNED` when planned is 0, otherwise `PARTIAL`.
  - SO-level status: `FULL` when every line is FULL, `NOT_PLANNED` when none is planned, otherwise `PARTIAL`. Count the lines per status for the record counters.
  - `status` (order status) is a static field added to each SO in the planning mock, e.g. `order_confirmed`.
  - `allocations` come from the **PROCESSED** plannings' sources whose `OrderItemId === line.id`, joined to their `lanes` and `pos` to give `{ id, planningId, planningCode, bcProdOrderNo, yardCode, laneCode, allocatedQty, returnedPcs, currentPlannedPcs }`.
  - `returnedPcs` defaults to 0, or comes from `production-plan-report` validations if that mock records them. `currentPlannedPcs = allocatedQty - returnedPcs`.
  - Drafts never count.
- Make sure the planning mock has at least 1 SO with 25 panel lines (pages 2 and 3 at size 10), 1 SO with multiple allocations on one line, and SOs in all 3 statuses.
- Filters: `search` matches `orderCode` or `customerPoNumber`. `companyName` and `projectName` are case-insensitive contains. `itemCode` matches `itemCode ?? snapProductCode`.

## Business logic to port

- `useMonitorControls` (`controls.tsx:38-105`) becomes a plain function `monitorControls(query, setQuery, maxPageSize)`. It returns `{ text, status, page, pageSize, validationError }`, plus a debounced `setText` that commits after 500 ms.
- The status-derivation helpers above live in the API module, not the page.
- No third-party libs.

## Basecoat mapping notes

- Expandable rows: render a second hidden `<tr><td colspan="8">` holding the sub-table, toggled by a chevron button in a leading 48 px column. Add an `sr-only` header "Expand planning allocations".
- The table "summary" row becomes a `<tfoot>` row in the sub-table.
- The empty state with actions renders in `.empty` inside the table area. Keep the filters mounted when there is an error.

## Acceptance checklist

- [ ] The list filters debounce 500 ms, write `search,company,project,status,page`, and survive a reload.
- [ ] `?status=BAD` shows the exact status validation text and "Reset filters". Reset clears the whole query.
- [ ] `?pageSize=500` on the list, or `?pageSize=50` on the detail, shows the page validation text.
- [ ] Clicking the View icon opens the detail. Back returns to the list with its previous filters.
- [ ] `/sales-order-planning-monitor/abc` shows "Invalid Sales Order monitor link.".
- [ ] Expand All expands only the visible rows that have allocations. Changing the page collapses them.
- [ ] The allocation Planning Code link opens the planning detail with "Back to SO Monitor". Without `inventory.production_planning.read` it is plain text.
- [ ] Processing a plan in Production Planning changes the Planned/Remaining columns and the status here (shared mock).
- [ ] The allocation total row sums Initial, Returned and Current.

## Out of scope / deviations / open questions

- Skip `app/components/planning-monitor-debug.tsx` (`useMonitorListDebug`/`useMonitorDetailDebug`), since it is debug only.
- `location.state` back links become sessionStorage (list) and `?monitor=` (planning detail return).
- Order status values come from the WP-3 orders mock vocabulary. Coordinate if the planning mock SOs should reuse `mock/orders.js` ids.


## Execution status — 2026-11-30

Implemented list/overview/line filters, validated URL state, line pagination and expandable processed allocations. The read model derives from the shared planning/SO fixture, including quantities returned by lane validation.

- **Executed / PASS:** JavaScript syntax checks and dynamic imports for all 13 inventory routes.
- **Executed / PASS:** `node scripts/inventory-check.mjs` — pure allocation/QR/item-code/date logic, stock balances/history, adjustment mutations, Broken Product validation, planning Draft/Process/version behavior, report conflict/validation and Monitor quantity consistency.
- **NOT RUN:** browser interaction, console, 390px layout and dark-mode visual acceptance. Host sandbox blocks Chrome/Chromium process startup; no browser PASS is implied. The acceptance checklist above remains the browser QA handoff.


## Requirement changes — 2026-12-05

From [workflow/requirement.md](../../../workflow/requirement.md). Tick `[x]` with the date when done; never delete a task, strike it (`~~…~~`) and say why. Log in [requirement-changes.md](../requirement-changes.md). Line numbers are from 2026-12-05.

### PRD-01 "Panel Line" → "Order Line" — Change

- [x] **PRD-01.1** (2026-12-05, already in the code; verified on list and detail pages) Rename the column / label "Panel Lines" → "Order Lines".
  Where: `so-planning-monitor-detail.js`. Done when: no "Panel Line" text on the detail page.
- [x] **PRD-01.2** (2026-12-05, already in the code; verified on list and detail pages) Rename the hints ("Number of panel lines…" → "Number of order lines…", same for full / partial).
  Where: `planning-shared.js:21` `monitorHints`. Done when: tooltips say "order lines".
- [x] **PRD-01.3** (2026-12-05, already in the code; verified on list and detail pages) Rename list column, filters and any label built from `panelLines` (keep the data key).
  Where: `so-planning-monitor-list.js`, `api/sales-order-planning-monitors.js:6`. Done when: a text search of the
  rendered UI finds no "Panel Line".

### PRD-02 Monitor follows BC — Verify

- [x] **PRD-02.1** (2026-12-06, mock) Add one mock SO marked closed in BC.
  Where: mock data behind `api/sales-order-planning-monitors.js`. Done when: the SO exists in mock data.
- [x] **PRD-02.2** (2026-12-06, mock) Hide closed SOs from the monitor and from planning source selection.
  Where: `api/sales-order-planning-monitors.js`, `api/production-plannings.js` `salesOrderCandidates`. Done when:
  the closed SO appears in neither.

### Decision 2026-12-05 (open question 11): closed SO by sync, kept for audit

- [x] **PRD-02.3** (2026-12-09) An SO closed in BC becomes **Closed** at the next sync: hidden from the monitor and planning sources
  (PRD-02.2), but the order stays in Order List with status Closed, detail and history read-only. Nothing is deleted. The mock applies a simulated BC close in Journey 1.24 and verifies the closed SO is absent from both processing views (2026-12-06).
  Where: mock BC sync in `js/api/sales-order-planning-monitors.js`, `js/api/orders.js` status. Backend B17. Done when:
  the closed mock SO is gone from the monitor and shows as Closed in Order List.
  - Result 2026-12-09: verified in browser by `scripts/order-detail-closed-check.mjs` (exit 0, 1440×900 viewport screenshots). After `syncClosedSalesOrders`, SO-C015/03/2026/12/000001 is absent from the monitor list and from `salesOrderCandidates`; the order remains listed as Closed with all permissions false and exactly one "Closed in Business Central" log row after a duplicate sync; detail + history readable. Also covered at API level by `scripts/journey-1-acceptance-check.mjs` (sync idempotency, permissions). Not verified: the planning-source UI picker not showing a closed SO (only the candidates API count = 0); "Confirm a plan → SO lines closed in BC" (workflow PRD-02 acceptance, backend behaviour); a separate closed-filter list screenshot; Print / replacement-claim on closed orders. `mountOrderApproval` relies on `permissions()` forcing `canReview=false` for `order_closed`.
  - EO blocker & alignment note (2026-12-10):
    - **Blocked by BC API (`B4`, `B17`):** EO (`backend` + `integration` worker) currently only supports **SO Staging push** (`POST /actJGPSOEntries` + `CreateSOFromStaging`). No Business Central API/contract is available yet to (a) pull Closed Sales Order status from BC (`B17`), or (b) close SO lines in BC when a production plan is processed. Adding the `order_closed` status and sync worker is deferred until BC endpoints are ready.
    - **No intermediate `order_confirmed`-only filter change on EO Monitor:** Confirmed orders in EO are already blocked from cancellation (`CancelOrderUseCase` rejects `order_confirmed`, orders with BC staging history, or orders with committed panel allocations) and cannot have items/quantities edited, while `on_delivery`/`delivered` transitions are currently disabled. Retaining the existing Monitor eligibility (`firstConfirmedAt IS NOT NULL`) is safe for all new orders and preserves legacy planning history until `order_closed`, the Monitor open-only filter (`B4`), and the BC sync worker (`B17`) ship together.

### Integrated staging samples (2026-12-07)

- [x] The Monitor lists the H038/04 sample delivery as Not Planned. Simulated December orders C031/03 and A021/01
  show Partial and Full. Search accepts the original Order ID, Sales Order number or Customer PO. View Order opens
  the original order for staff with permission.
- [x] C031/03 shows 4 planned of 55 pcs on the 3,000 mm line. A021/01 shows 16 planned of 16 pcs. Expand the
  line to open its Production Planning Detail. The remaining C031/03 pieces are available for further planning.
- [x] (2026-12-07) Release all confirmed December sample orders in the mock and show their Customer POs. The Monitor
  has 30 Sales Orders with panel lines. C032/04 has 40 and 15 pcs in two
  shifts. G006/02 has a draft and remains Not Planned. Older saves keep edits when the extra SOs and plans are added.
- [x] (2026-12-07) The processed M3 plan `PP-20261218-008` appears in the allocations of C031/03, C004/04,
  C006/07, C042/02 and C046/01. C031/03's 3,000 mm line shows both its earlier 4 pcs and the 24 pcs from this plan.
  Its other available quantities and each SO's remaining balance stay available to planning.
- [x] (2026-12-08) Monitor lines link to the grouped three- and four-SO processed samples, with remaining pieces
  calculated from all their processed lane allocations. The four-SO draft adds no allocations to the Monitor.

## Requirement changes — 2026-12-28

[Stock In reconciliation plan](../inventory-stock/inventory-management.md#stock-in-reconciliation-implementation-plan) · Browser QA pending.

- [x] (2026-12-28) P0 Replace independent summation in js/api/sales-order-planning-monitors.js with the shared PO-line breakdown. Never add the shortage again to an inclusive total. Current allocation equals initial minus cumulative returned. Match summed current allocations to SO line planned PCS.
- [ ] P1 In so-planning-monitor-detail.js expose return components and link to bundles by planning, lane and source IDs. Preserve filters and permissions. Verify multiple SO lines sharing a product, multiple lanes and a new allocation after return. Keep the original return history visible.
