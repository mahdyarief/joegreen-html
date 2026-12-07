# Sales Order Planning Monitor

## Scope And Status

Sales Order Planning Monitor provides read-only List, Overview, and Lines
routes at `/inventories/sales-order-planning-monitor`. It uses the generated
SDK and the dedicated monitor permission. The monitor does not write to the
database; exact verification coverage is recorded in the existing QA checklist.

The monitor is separate from the QR workflow. Its dedicated permission is
`inventory.sales_order_planning_monitor.read`, applied to navigation and routes.
Planning links additionally require
`inventory.production_planning.read`. The previous sample-data prototype is no
longer the active reader.

## Behavior

- List supports Order ID/Customer PO, Company, Project, and Planning Status
  search/filter controls.
- List retains the prototype's nine columns, fixed table layout/column widths,
  two-line Project code/name and fixed icon View action. Count header tooltips
  explain line counts rather than PCS. Invalid URL/filter values keep the title
  and controls visible with Reset; validation still prevents the API request.
  Empty results have a specific message; an empty later page offers an info
  notice and Go to first page while retaining filters. These presentation
  changes do not alter API parameters, permission or server pagination.
- Order ID displays the application `orderCode`. Existing Order detail's SO
  Number remains the separate `bcSalesOrderNo` value.
- Planning Bundles uses Order ID; PO Number (BC) identifies the BC Production
  Order.
- Text inputs use 500 ms debounce and URL state.
- List Order ID/Customer PO search has a 300px flex basis; Company/Project use
  240px and Planning Status 208px. Controls wrap and remain full-width on mobile.
  Detail Item Code search retains its existing sizing.
- A List API failure keeps filter controls mounted and provides Reset/Retry,
  allowing correction of invalid searches without editing the URL.
- Detail shows Overview and paginated PANEL lines with expandable Processed
  allocations. Draft allocations are excluded.
- Detail follows the prototype's existing Card/DisplayItemValue Overview,
  Order ID, two-line Project, Company Name and existing Order Status badge.
  Panel Lines has separate heading/filter and table sections. Main/allocation
  tables use fixed prototype widths, wrapping labels and existing empty/page
  recovery. Allocation columns use PO NUMBER (BC) and ALLOCATED QTY (PCS).
  Normal Refresh buttons are omitted, matching the prototype; Expand All remains
  above the table. Error Retry actions remain available. SDK reads, permissions, 10/20 pagination and return state are retained.
- Allocation links open the shared Production Planning detail with a return
  action to the same Monitor Detail and its line filters/page. The original
  Monitor List filters/page are retained independently in navigation state.
- Lines defaults to 10/max 20, with explicit URL validation instead of silent
  clamping; List permits up to 100. Malformed numeric SO links show a recoverable
  error without an API request. Invalid filters/pagination offer Reset filters;
  an empty out-of-range page offers Go to first page.
- Expand All/Collapse All applies only to allocated lines on the visible page.
  Expansion uses embedded allocations; page/filter/data refresh clears expansion.
  No per-line request, all-page fetch, polling or allocation truncation is added.
- Overview and Lines retain independent reads and error-only Retry actions.
  No normal Refresh buttons, polling or automatic refresh are added. Reopen or
  reload the page to refresh both sections. A Lines failure preserves Overview, shows the API message and hides
  stale allocation rows. Allocation-limit errors advise smaller/narrower requests;
  inconsistent quantities advise administrator review without changing counters.
- Status labels and types use the real SDK contract; active controls do not import
  the sample-data store. Optional labels and null BC PO remain dashes.
- List and Detail share tooltip wording for panel-line counts. Detail explains
  Ordered/Planned/Remaining PCS, line versus overall SO status, and per-Lane
  allocated PCS. Planned means Processed planning allocation, not Stock In;
  Drafts are excluded. Quantity headers wrap onto two lines to accommodate help
  icons without changing table data or API behavior.

QR, stock, and BC operational progress remain outside this monitor contract.
The monitor reads planning allocations and SO state only; it does not infer
stock progress from Yard capacity or create operational records.

## Source Map

Detail debug uses the shared `VITE_PRODUCTION_PLANNING_DEBUG_ENABLED` flag and
`app/components/planning-monitor-debug.tsx` local fixtures/controls. Presets cover
mixed status, multi-allocation, long text, 25-line pagination, empty results,
Overview error and Lines error. Retry recovers locally. Item codes retain
real-looking templates without per-line artificial suffixes. Empty
means no matching lines: a visible DEBUG-NO-MATCH filter yields zero rows while
Overview retains the full SO totals; clearing that filter restores local rows.
Filters/pagination use
the existing controls; OFF restores the saved real search URL. Planning sample
links are plain text; permission is not bypassed. Real query observers are disabled
while active; previously started reads may finish. No writer/cache insertion is
added. Debug is presentation/local-flow simulation, not BE integration acceptance.
Its verification is tracked in the existing QA checklist.

Debug removal boundary: `useMonitorDetailDebug` owns scenario state, fixture
selection, local filtering/page projection, Retry recovery, controls/banner and
saved-search restoration in the single debug module. The route retains only
the hook/import, `debug.active` query/link guards, local-or-real query projections,
controls/notice and expansion-reset key. There are no debug changes in SDK,
query adapters, permission helpers or shared filter business rules.

To disable, set the shared env flag false (owner handles environment lifecycle).
To remove only Monitor debug, remove its module/import/hook; use remote query
results directly, remove the debug guards/nodes and expansion debug key, and
restore the Planning link condition to permission alone. Keep the shared env
flag if Planning/Lane debug is still used. No storage cleanup or API/DB operation
is needed. Debug and live verification remain separate; see the QA checklist.

| Source | Responsibility |
| --- | --- |
| `app/queries/sales-order-planning-monitors.ts` | Generated-SDK query keys and live read adapters |
| `app/components/sales-order-planning-monitor-controls.tsx` | Search and filter controls |
| `_dashboard.inventories.sales-order-planning-monitor` | Real List, Overview, Lines, and local allocation expansion |

## Ownership And Verification

The backend repository owns contracts and business rules. Follow its permanent
Production Planning/Monitor references and discussion checkpoint; do not duplicate
endpoint schemas here or inherit QR/Stock/Yard acceptance.

The [existing Planning browser QA checklist](../../testing/stock_movement/production-planning-stock-report-browser-test.md)
owns B5 cases, selected LOCAL List/Detail/quantity/navigation evidence,
owner-reported build/typecheck/manual checks and unverified variants. Debug
walkthroughs do not prove API integration. Build/typecheck and environment
lifecycle remain owner-run. Main owns V1 disposition and Z1 acceptance.
