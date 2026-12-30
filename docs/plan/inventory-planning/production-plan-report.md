# Production Plan Report

| | |
|---|---|
| Menu path | `/inventories/production-plan-report` (sidebar group: Inventory) |
| Visible to | INTERNAL only. The route also redirects non-INTERNAL users to `/403` (`_index/route.tsx:188-196`) |
| Permission | `inventory.production_plan_report.read` (route guard and stock-in tab). The Validate action needs `inventory.production_plan_report.validate`. The planning tabs need `inventory.production_planning.read`. |
| Work package | WP-6 |
| Depends on | WP-0 `modal.js`, `lib/format.js`, `status-badge.js` MAP extension. `planning-shared.js` (`formatPlanningCount`, `formatPlanningPercentage`, `headerHint`, `reportHints`) from `production-planning.md`. Stock-report period validators: reuse them if WP-5 ports `app/lib/stock-report.ts`, otherwise port them here |
| Size | ~470 route LOC (without `debug/`) + 20 summary cards + 14 hints. Complexity **Medium** (one write: Validate Lane) |
| Status | Implemented with mock API; browser NOT RUN |

Background: `fe-feat-166/docs/production-plan-report/plan.md` is the original plan. **The shipped route differs from it.** The list has only a due-date range filter (no status, yard or search filter) and uses a lanes table rather than lane cards. Follow the route source, not the plan — **except the filters: Owner decision 2026-11-30 is to ADD the plan's status, yard and code-search filters** (see "Added filters" below).

## Routes

| Hash path | Page file to create (`fe-html/js/pages/inventories/`) | Source (`fe-feat-166/app/routes/`) | Permission |
|---|---|---|---|
| `/inventories/production-plan-report` | `production-plan-report-list.js` | `_dashboard.inventories.production-plan-report._index/route.tsx`, `app/components/production-plan-report-summary-cards.tsx` | `inventory.production_plan_report.read` + INTERNAL |
| `/inventories/production-plan-report/:id` | `production-planning-detail.js` and `production-planning-stock-in.js` | `_dashboard.inventories.production-plan-report.$id/{route,report-overview}.tsx` | same |

`:id` is the **planning id**. The report link carries the physical lane ID and the selected date, shift and yard. Direct detail links without filters use the last report query in `sessionStorage["report-list-search"]` for the back link.

## Screens

### Current mock list

The main report now shows [Lane Usage by Shift](production-plan-report-lane-usage.md). The stock-in list behavior below is historical reference.

### Linked production samples (2026-12-08)

- Open Production Plan Report from a processed plan to review Stock In & Validation. Open Cutting List from either
  detail entry for the same date, yard and shift.
- `PP-20261202-002` has all four bundles stocked in. `PP-20261223-003` has nine QR labels printed and awaits Stock In.
- `PP-20261218-008` has five SOs, six lanes, 156 planned pcs and 37 planned bundles. Eleven bundles were stocked in.
  Lane M3-02 has one invalid QR after validation. Its six unscanned pcs are open for planning again on the linked SO.
  The Cutting List still shows 156 planned pcs and 20.74 m³. The Packing List shows 37 planned bundles, 36 printable
  labels, and the shared printed and invalid QR states in its expanded bundle rows.

### Previous stock-in list (`_index/route.tsx`)

- Title "Production Plan Report". It has no description and no header action (`:121`).
- Timezone: the source fetches `v1OrdersConfigGet` for the timezone (`:40-53`). In the mock, use the constant `"Asia/Singapore"` and make no request. Skip the "Loading application timezone" spinner.
- **Filter**: field "Production Due Date", as a range with two `input type=date` (From / To) and `min=1001-01-01`, `max=9998-12-31` (`:128-149`). Query params:
  - `dueDateFrom` / `dueDateTo`. They default to the first and last day of the current month in the timezone. Changing them sets `page=1`. Clearing resets them to the defaults.
  - `page`, `pageSize` (default 10).
  - The source picker disables ranges over 3 months. With native inputs, validate instead.
  - Validation messages (`app/lib/stock-report.ts:18-38`): "Enter a valid date range." / "Dates must be between 01 Jan 1001 and 31 Dec 9998." / "End date must be on or after start date." / "Date range must not exceed 3 months." / "Enter a valid page and page size (1-100).".
  - A period error shows under the field. A pagination error shows as red text. Both show a "Reset filters" button (`:150-153`), which restores the defaults with `page=1&pageSize=10`.
  - When invalid, make no requests and render neither the summary nor the table.
- **Added filters (Owner decision 2026-11-30, from `docs/production-plan-report/plan.md` §4 `plan-report-filter.tsx`)**, same row as the date range:
  - Search input, placeholder "Search planning code", debounced 500 ms → `search` (case-insensitive substring on planning code).
  - `select.select` "All Status" (default, removes param) / "On Checking" / "Full Stock-In" / "Partial Stock-In" → `status` (`ON_CHECKING|FULL_STOCK_IN|PARTIAL_STOCK_IN`).
  - Yard select "All Yards" → `yard` (id), options from `api.productionPlannings.yards({search})` (label `{code} - {name}`; WP-6 Production Planning owns it).
  - Any change sets `page=1`. "Reset filters" also clears these. The summary cards use the **same** filters as the table.
- **Summary cards** (`components/production-plan-report-summary-cards.tsx`): a 4-card grid (1 / 2 / 4 columns). Each card has a coloured top border, the label with a hint ⓘ, and a big tabular value ("—" while there is no data). Cards:
  | Label | Value | Hint | Top border |
  |---|---|---|---|
  | Planned Bundles | `plannedBundles` | `reportHints.planned` | neutral |
  | Stock-In Bundles | `stockInBundles` | `reportHints.stockIn` | green (`--chart-*`) |
  | Gap Bundles | `gapBundles` | `reportHints.gap` | amber |
  | % Stock-In | `formatPlanningPercentage(percentageStockIn)` ("—" when null, else "x.xx%") | `reportHints.percentage` | sky |
  - While fetching, show a skeleton or pulse over the cards. On error, show the red text "Unable to load summary." (`_index/route.tsx:156-161`).
- **Table** (`:88-115`, about 1230 px, small rows). Copy the hint texts from `app/lib/production-plan-report-hints.ts:2-13`. Columns:
  1. PLANNING CODE: `code`.
  2. PRODUCTION DUE DATE: `YYYY-MM-DD`.
  3. YARD: `yardCode`.
  4. SO COUNT ⓘ `soCount`, right-aligned.
  5. CLOSED LANES / TOTAL, right-aligned: "{completed+notCompleted} / {laneCount}". Its title tooltip is `${reportHints.closedLanes} Completed: n. Not Completed: n. On Checking: n.`.
  6. PLANNED BUNDLES ⓘ, right-aligned.
  7. STOCK-IN BUNDLES ⓘ, right-aligned.
  8. GAP ⓘ, right-aligned.
  9. % STOCK-IN ⓘ, right-aligned.
  10. STATUS ⓘ `status`: badge `ON_CHECKING` "On Checking" orange, `FULL_STOCK_IN` "Full Stock-In" green, `PARTIAL_STOCK_IN` "Partial Stock-In" blue (`:23-27`).
  11. ACTION: sticky right, eye icon, title "View detail" → `/:id`.
- Empty and error states (`:166-170`):
  - API error: red text with the API message.
  - Page > 1 with no rows but count > 0: "No reports on this page." with the link button "Go to first page".
  - Otherwise: "No production plan reports found for the selected period.".
  - A 403 from any read → `navigate("/403")` (`:116`).
- Pager: "a-b of N" (numbers formatted).

### Previous detail (`$id/route.tsx`, `report-overview.tsx`)

The shipped React route is described below. The mock now mounts the same stock-in workflow in the shared detail's Stock In & Validation tab.

- Title = `data.code`, falling back to "Production Plan Report Detail". Back link "Back to Production Plan Report". Header action "Open Production Planning" (outline, rounded), shown with `inventory.production_planning.read` (`route.tsx:118-119`).
- States (`:121-132`):
  - Invalid UUID: red "Invalid Planning ID.".
  - Error block with an icon:
    - "Unable to load Production Plan Report." (bold red)
    - the API message
    - "Refresh this page, or return to the report list and open the report again. If the problem continues, contact an administrator."
  - Loading: spinner.
- **Overview card** "Overview" (`report-overview.tsx:16-33`):
  - Grid: PLANNING CODE, PRODUCTION DUE DATE (`YYYY-MM-DD`), YARD, SALES ORDER COUNT ⓘ, CLOSED LANES / TOTAL ⓘ (same tooltip as the list), REPORT STATUS ⓘ (badge).
  - Muted tile row: PLANNED BUNDLES ⓘ, STOCK-IN BUNDLES ⓘ, GAP BUNDLES ⓘ, % STOCK-IN ⓘ.
- "Expand All" / "Collapse All" (small outline, right). It applies to the visible lanes on the current page.
- **Lanes table** (`route.tsx:79-89`). Lanes are sorted by `laneCode` and paginated client-side at 10 / 20 per page. Changing the page collapses all rows. Columns:
  - LANE.
  - PLANNED ⓘ, STOCK-IN ⓘ, GAP ⓘ: each cell is `quantity(b,p)`, i.e. "n bundles" over a muted "n PCS".
  - STATUS ⓘ `laneStatus`: COMPLETED "Completed" green, NOT_COMPLETED "Not Completed" blue, ON_CHECKING "On Checking" orange.
  - ACTION (only with `.validate`): for ON_CHECKING rows, a check-circle icon button (aria "Validate Lane {code}"). It is disabled unless `canValidate`. Its tooltip is `reportHints.noStockIn` when `stockInBundles===0`, otherwise "Validate Lane. " + `reportHints.validate`.
- **Expanded lane** (`:140-152`):
  - NOT_COMPLETED lanes first show a "Lane Validation" box: a `<dl>` with Note (pre-wrap), Validated by, Validated at ("DD/MM/YYYY hh:mm:ss A"), Gap (`quantity`), and Returned to Sales Order ("n PCS", or "—" when null).
  - Then the sources sub-table (`:68-78`):
    - SOURCE: for SO, `orderCode`; otherwise a badge "Extra" (orange) or "Without SO" (purple).
    - PRODUCT / ITEM: name (bold), then the item code (muted).
    - LENGTH: "n mm".
    - PLANNED ⓘ, STOCK-IN ⓘ, GAP ⓘ: as above.
    - RETURNED TO SO (PCS) ⓘ: "n PCS", or "—".
- **Validate Lane modal** (`:155-216`, 900 px, scrollable body):
  - Title "Validate Lane {laneCode}".
  - Warning alert "This validation is permanent", with bullets:
    - "Gap bundles become invalid. SO gap quantities can be planned again." when the SO gap > 0, otherwise "Gap bundles become invalid. No quantity will be returned to Sales Orders.".
    - "Further Stock In and re-IN are blocked. Eligible Stock Out remains allowed.".
  - Info grid: PLANNING CODE, PRODUCTION DUE DATE, YARD, LANE. Tiles: PLANNED, STOCK-IN, GAP, and TO RETURN TO SO ⓘ "Only the gap assigned to Sales Orders will be released. Gaps from Without SO and Extra are excluded.".
  - Form:
    | Label | Input | Req | Rules |
    |---|---|---|---|
    | Reason for validation * | textarea (2-4 rows), placeholder "Why will the remaining bundles not be stocked in?", maxlength 1000 with a counter | yes | Trimmed length 1..1000. The help text is "Required, up to 1,000 characters. Saved with your name and validation time." |
  - When the SO gap > 0, a heading "Sales Order quantities to return" and a table: SO CODE, PRODUCT / ITEM, LENGTH, RETURNED TO SO (PCS) = `gapPcs`. Otherwise the muted text "No SO quantity to return. This gap belongs to Without SO or Extra.".
  - Footer: "To Return to SO: **n PCS**" on the left; "Cancel" and "Confirm Validate" (dark, disabled until the note is valid) on the right.
  - While posting, the modal cannot be closed and the button shows loading.
  - Payload: `{ note: note.trim(), expectedStockInBundles: lane.stockInBundles }`.
  - On success: close the modal, show the success toast "Lane validated" with the response `message` as description (`:96`), and reload the detail.
  - On error: an inline alert "Validation was not completed." with the message. For a 409 (stale `expectedStockInBundles`), show the locked state instead (`:163-174`):
    - "Lane data has changed".
    - The message.
    - "Refresh, then close this dialog to review the latest Lane status.".
    - The button "Refresh Report", then "Report refreshed. Close this dialog to review the Lane." once refreshed.
    - Cancel becomes "Close" and "Confirm Validate" is hidden. The footer label becomes "Preview return quantity:".

## Data (mock API)

- Source calls (`app/queries/production-plan-reports.ts`, `hooks/use-planning-inventory-{queries,mutations}.ts`):
  - `getProductionPlanReportSummary({dueDateFrom,dueDateTo})`
  - `listProductionPlanReports({dueDateFrom,dueDateTo,page,pageSize})`
  - `getProductionPlanReport({id})`
  - `validateProductionPlanReportLane({id,laneId,productionPlanReportValidateBody})`
  - `v1OrdersConfigGet` (timezone; replaced by a constant)
- `js/api/production-plan-reports.js`, key `productionPlanReports`:
  - `summary({dueDateFrom,dueDateTo,status,yard,search})` → `{ plannedBundles, stockInBundles, gapBundles, percentageStockIn }`. `percentageStockIn` is 2-decimal, or null when planned is 0.
  - `list({dueDateFrom,dueDateTo,status,yard,search,page,pageSize})` → `{ data: ProductionPlanReportListRecord[], meta }`, sorted by due date desc.
  - `get(id)` → `ProductionPlanReportDetailResponseData`, or `fail("Production plan report not found.")`.
  - `validateLane(id, laneId, { note, expectedStockInBundles })`. Reject when the lane is not ON_CHECKING, `stockInBundles === 0`, or `expectedStockInBundles !== lane.stockInBundles`, using `Object.assign(new Error("Lane data has changed. Refresh the report."), { status: 409 })`.
    - On success:
      - Set `reportStatus = "NOT_COMPLETED"`, `canValidate = false`, `validation = { note, validatedAt: now, validatedBy: { id, fullName } }`, and `returnedPcs` = Σ SO source `gapPcs` (null for non-SO sources; the SO sources get their own `gapPcs`).
      - Recompute the planning-level counters and status.
      - Add the SO gap back to `qtyRemainingToPlan` in `mock/production-plannings.js` `salesOrders`, so the Monitor and the Planning SO picker see it.
      - Return `{ message: "Lane validated successfully." }` (assumed copy; the backend text is localized).
- Mock data: **derive** it from the PROCESSED plannings in `mock/production-plannings.js`. Do not create a separate array of records. Keep a small `mock/production-plan-reports.js` that holds only the per-lane `stockIn` state and the validations (keyed by `planningId:laneId`).
  - Per lane: `plannedBundles` and `plannedPcs` come from the poLines of that lane. `stockInBundles` and `stockInPcs` come from the bundles with status IN_STOCK or STOCK_OUT. `gap = planned - stockIn`.
  - Lane status: COMPLETED when gap = 0, NOT_COMPLETED when validated, otherwise ON_CHECKING. `canValidate = ON_CHECKING && stockIn > 0`.
  - Planning status: ON_CHECKING if any lane is ON_CHECKING, FULL_STOCK_IN if all lanes are COMPLETED, otherwise PARTIAL_STOCK_IN.
  - Sources per lane come from the poLines joined to the sources. Copy `orderCode`, `itemCode`, `productName`, `lengthMm`, the quantities and `sourceType`.
  - Coverage needed: at least 12 processed plans in the current month (2 pages), at least 1 plan in each status, a lane with stock-in 0 (disabled Validate), a lane already NOT_COMPLETED with a note, and a lane whose gap includes both SO and Extra sources.

## Business logic to port

- `getStockReportPeriodError(from, to)` and `getStockReportPaginationError(page, size)` (`app/lib/stock-report.ts:18-38`), plus `STOCK_REPORT_MIN_DATE/MAX_DATE`. The 3-month check uses dayjs `add(3,"month")`. Port it with `Date` (set the month +3 and compare ISO strings). Add one `console.assert` for 31 Jan → 30 Apr being allowed and → 1 May rejected.
- `quantity(bundles, pcs)` and `returned(value)` render helpers (`$id/route.tsx:27-30`).
- `soGap` / `soReturns` (`:114-115`): SO sources only.
- Report status maps (`_index/route.tsx:23-27`, `$id/route.tsx:24`). Put them in `planning-shared.js` or the page.
- No third-party libs. Replace the AntD RangePicker with two native dates.

## Basecoat mapping notes

- RangePicker → a `.field` "Production Due Date" containing two `input type=date` in a `flex gap-2`. Show the error in `[role=alert]` and set `data-invalid` on the field.
- Summary cards → `.card` with `border-t-2` + a token colour class (e.g. `border-t-[var(--chart-2)]`). No raw hex.
- The `Spin` overlay on the cards → `animate-pulse` on the grid while loading.
- The lanes table uses client pagination → slice in the page and use `dataTable` meta `{page,pageSize,total}`. A 10/20 size select sits next to the Prev/Next pager.
- Expandable rows → a hidden `<tr><td colspan>` per lane with a chevron toggle, as in `sales-order-planning-monitor.md`.
- Modal footer with a left label and right buttons → `openModal({ footer })` with `flex justify-between`.
- `useBlocker` / `beforeunload` while posting: add a `beforeunload` guard during the mock call only (remove it in cleanup). Skip the router blocker.

## Acceptance checklist

- [ ] A customer account (EXTERNAL) opening `#/inventories/production-plan-report` lands on `/403`.
- [ ] Defaults to the current month. Changing the range updates `dueDateFrom/dueDateTo`, resets `page=1`, and reloads both the cards and the table.
- [ ] Status, yard and search filters narrow both the table and the summary cards, write `status`/`yard`/`search` to the URL, reset `page`, and survive reload. Mock covers ≥ 2 yards and every status.
- [ ] A range over 3 months or with end < start shows the exact message + "Reset filters", and makes no request.
- [ ] Cards show "—" during load or error. % Stock-In shows two decimals.
- [ ] The Closed Lanes cell tooltip lists the Completed / Not Completed / On Checking counts.
- [ ] Detail: lanes are sorted by code. Expand shows the sources, and for a validated lane, the "Lane Validation" box.
- [ ] The Validate icon appears only with `.validate` and only on On Checking lanes. It is disabled when stock-in is 0, with the `noStockIn` tooltip.
- [ ] Confirm Validate is disabled until a note is entered. On success, the toast "Lane validated" shows, the lane becomes "Not Completed", the planning status recomputes, and the SO remaining increases in the Monitor.
- [ ] Simulating a 409 (e.g. a stock-in change in the mock) shows "Lane data has changed" with "Refresh Report" and the Close button.
- [ ] ~~"Open Production Planning" opens the planning detail for the same id.~~ (2026-12-07, planning tabs are in the shared detail.)

## Out of scope / deviations / open questions

- Skip `_index/debug/report-debug.tsx` and `report-fixtures.ts` (`ReportDebugControls`, `useReportDebug`, `isDebugReportId`).
- Timezone config request: replaced by a constant.
- Uncertain-outcome lock (`InventoryWriteOutcomeUnknownError`, "Validation result is unconfirmed") cannot be mocked meaningfully. Implement only the 409 conflict lock.
- Success toast description: the real copy comes from the backend. The mock text is an assumption.
- Owner decision 2026-11-30: status, yard and search filters are added (see "Added filters").


## Execution status — 2026-11-30

Implemented period/status/yard/code filters and summaries, derived lane/source report, expansion and Validate Lane including note and expected-count conflict lock. Validation returns SO gap PCS to the shared planning/Monitor counters and prevents further Stock In on closed lanes.

- **Executed / PASS:** JavaScript syntax checks and dynamic imports for all 13 inventory routes.
- **Executed / PASS:** `node scripts/inventory-check.mjs` — pure allocation/QR/item-code/date logic, stock balances/history, adjustment mutations, Broken Product validation, planning Draft/Process/version behavior, report conflict/validation and Monitor quantity consistency.
- **NOT RUN:** browser interaction, console, 390px layout and dark-mode visual acceptance. Host sandbox blocks Chrome/Chromium process startup; no browser PASS is implied. The acceptance checklist above remains the browser QA handoff.


### Source parity correction pass — 2026-11-30

Summary and table reads preserve independent error states. Period inputs expose the supported bounds and inline validation. Validate Lane includes the note counter, disabled controls during save, the locked conflict footer, and Refresh Report behavior. Browser visual acceptance remains NOT RUN; see [verification](../../testing/wp5-wp6-checks.md).


## Requirement changes — 2026-12-07

- [x] (2026-12-07) **PRD-09.6** Both production routes render one plan detail. Clicking a Processed plan in the report table or lane dialog opens Stock In & Validation and highlights that lane. Back restores the report filters. Report-only users see the stock-in tab, and validation requires its existing permission. Journey 1.6 follows the report link and validates the lane.
- [x] **PRD-09.7** (2026-12-11) Show saved Draft allocations in the table with used length, balance, utilisation and Draft status. A planner can click a Draft item to reopen the exact lane in Auto Lane, add panel pieces, save, and see the updated figures when returning to the report. Draft allocations do not reserve lanes. A Processed plan keeps its flag and Stock In & Validation link.
  Verified in Chrome 1440×900. For M2-01 on 7 Dec Day, adding one 4,300 mm panel to the Draft changed used length from 17.2 to 21.5 m, balance from 32.8 to 28.5 m, and utilisation from 34% to 43%. The Processed plan still opened Stock In & Validation for the selected lane.

## Requirement changes — 2026-12-05

From [workflow/requirement.md](../../../workflow/requirement.md). Tick `[x]` with the date when done; never delete a task, strike it (`~~…~~`) and say why. Log in [requirement-changes.md](../requirement-changes.md). Line numbers are from 2026-12-05.

### PRD-07 QR generated from the plan — Verify

- [x] **PRD-07.1** (2026-12-09) Confirm a processed plan generates one QR per bundle, status Not Generated → Generated → Printed,
  and stock does not change before a scan.
  Where: `api/production-plan-reports.js` (`hasGeneratedQr`), `lib/bundleQrSheet`. Done when: all three hold.
  Result 2026-12-09: verified in the browser by [prd07-qr-check.mjs](../../../scripts/prd07-qr-check.mjs) on plan
  PP-20261230-010 — 20 planned bundles, 20 unique bundle codes, every lane Not Generated → QR Generated after codes
  exist; marking one lane's labels printed via `productionPlanReports.markQrPrinted` moves only that lane
  QR Generated → QR Printed (others stay QR Generated), and stock levels (`api.stock.items`) are unchanged before
  any scan. Exclusions: the Not Generated leg uses an in-page mock-only tweak (the shipped processed bundles already
  carry codes); per-yard bulk print and physical NIIMBOT printing are not exercised (NIIMBOT is app-only,
  decided 2026-12-06).

### PRD-09 Production Plan Report: summary first — Change

- [x] **PRD-09.1** (updated 2026-12-11) The table lists all lanes for the yard with usage and remaining length.
  Where: `production-plan-report-list.js`. Done when: lanes 1–20 show on one screen.
  Usage uses the PRD-11 thresholds. Allocated capacity below 95% is amber, 95–100% is green, and above 100%
  is red with an Over label. Empty lanes use a neutral 0% badge.
- [x] **PRD-09.2** (2026-12-05, already in the code) Add the yard's concrete m³ to the summary.
  Where: same file, volume from `production-planning-volume.js`. Done when: m³ equals the cutting list total for the
  same yard / shift.
- [x] **PRD-09.3** (2026-12-05, already in the code) Lane detail opens on click (not the first thing shown).
  Done when: clicking the lane opens its details.
- [x] **PRD-09.4** (2026-12-05, already in the code) Add a link to the Cutting List (task PRD-08.9). Done when: the link works.
- [x] **PRD-09.5** (2026-12-05, already in the code) Planned vs scanned QR count per plan (shared with INV-03.1). Done when: both numbers show.

- Historical result 2026-12-05 (PRD-09): verified on :54316. The report list at the time
  (`production-plan-report-list.js`) shows every lane of the yard with a usage bar (YARD-1, 5 Dec, Day: 9 lanes,
  6 used), concrete 6.72 m³ (taken from `cuttingList`, so it always equals the Cutting List), lane detail in a dialog
  on click, and an "Open cutting list" link. Plan detail shows planned vs stock-in (scanned) bundles, one QR per
  bundle (PP-202612-023: 17 / 3). Listing the unscanned QR stays with INV-03.1.

### INV-03 Unused QR returned to the planner — Gap

- [x] **INV-03.1** (2026-12-06, mock) Plan shows planned vs scanned QR counts and lists unscanned QR.
  Where: `production-planning-stock-in.js`, `js/api/production-plan-reports.js`. Done when: 10 planned / 9 scanned
  shows 1 unscanned QR.
- [x] **INV-03.2** (2026-12-06, mock) Cancel an unscanned QR with a reason (broken / not produced); its quantity returns to the SO line.
  Done when: the SO line shows the quantity open again.
- [x] **INV-03.3** (2026-12-06, mock) A cancelled QR cannot be scanned in (links to INV-01.2).
- [x] (2026-12-09) ~~**INV-03.4**~~ No separate "keep" path — the 2026-12-05 decision (cancel via
  Validate lane + quantity change at scan) is already recorded in `workflow/requirement.md:1477` and
  `docs/plan/requirement-changes.md:439`, and Validate lane is built (INV-03.2). No mock work remains.
  **Decided 2026-12-05:** cancel via Validate lane (built) + quantity change at scan.

## Requirement changes — 2026-12-05 (SYNC: web ↔ mobile)

From [workflow/requirement.md §3.2](../../../workflow/requirement.md#32-target-journey-and-web--mobile-sync-sync).
The meeting's journey: the planner plans once on the web, the packer scans **the same QR** in the mobile app. The
mobile mock is `mobile/` (mirrors `../inventory-scanner`); plan only, code later. Tick `[x]` with the date when done;
never delete a task. Log in [requirement-changes.md](../requirement-changes.md).

### SYNC-01 One QR source: the web plan — Change

- [x] **SYNC-01.1** (2026-12-09, mock) Mobile Planning tab lists **web plans**, not "BATCH-…" QR batches: plan code, production date,
  yard, shift, lanes, bundles, Stock In / Stock Out progress (`mobile/data.js`, `mobile/screens/planning.js`; verified in Journey 1.5).
  Updated 2026-12-11: show product names and specifications from Product Master alongside the item code, with a count
  for plans containing more than two products. ~~Show the name and specification before the code in the Create Production Plan picker.~~
  Struck 2026-12-11: the mobile creation flow is superseded by SYNC-01.4.
- [x] **SYNC-01.2** (2026-12-09, mock) Mobile plan detail groups bundles by lane (lane code, product, length, bundles, stocked in), with
  the QR image and PDF actions kept (`mobile/screens/batch.js`; verified in Journey 1.5 & `--chain`).
  Updated 2026-12-12 by user decision. Mobile Plan Detail shows Stock In progress only (Penpot 07).
- [x] ~~**SYNC-01.3** (2026-12-09, mock) Hide mobile Create Production Plan from planners and packers and keep it
  behind `inventory.qr_batch.create` for admins as a fallback (Q16, Q24).~~ Struck 2026-12-11: all production-plan
  creation moves to the web (SYNC-01.4).
- [x] **SYNC-01.4** (2026-12-11) Remove mobile Create Production Plan access for all roles. An Admin and a Warehouse
  user can open an existing web plan in mobile Planning. The creation action and its direct mobile route are unavailable.
  Verified 2026-12-11 in `scripts/mobile-acceptance-check.mjs`: Admin and Loading Team (the seeded scanner role;
  'Warehouse' is only `ROLE_ID.WAREHOUSE` in `js/mock/roles.js`) see no create button, list 13 web plans, and
  `#/planning/new` redirects to `#/planning`.
- [x] **SYNC-01.5** (added 2026-12-11, user request; prototype 2026-12-11) Mobile Planning list filters by Date (production due date),
  Yard and Shift, next to search and the Stock In status filter. Designed in Penpot (board 03); implemented in
  `mobile/screens/planning.js` with the Stock In status as one chip row, options from the plans (`planningFilterOptions`)
  and the filters in `listBatches` (`mobile/data.js`).
  Done when: Date 31/12/2026 + Yard M2 lists only PP-20261230-010; changing Shift to Day lists none and says why.
  Verified 2026-12-11 in `scripts/mobile-acceptance-check.mjs`: the pair lists 1 plan · 20 bundles (PP-20261230-010);
  Shift Day lists 0 with "No production plans found" and **Clear filters** returns the full list.

### SYNC-03 Same label on web and app — Verify

- [x] **SYNC-03.1** (2026-12-09, mock) A plan bundle code printed on the web QR label is accepted by the mobile scanner (manual entry and
  demo chips). Where: `mobile/screens/scanner.js`, `mobile/data.js` (`findBundle`). Verified in Journey 1.4–1.5 and `--chain`.
- [x] **SYNC-03.4** (2026-12-11) Verify an authorized worker can open a web-created plan in mobile Planning, print a
  bundle QR from Plan Detail, and scan the same bundle code in the app. NIIMBOT output on supported hardware is
  verified separately.
  Verified 2026-12-11 in `scripts/mobile-acceptance-check.mjs`: plan PP-20261218-008 opened in mobile Planning, the
  print sheet contains PP-20261218-008-B13, and that bundle completes Stock In.
- [ ] ~~**SYNC-03.2** Label shows the customer *(proposed, `[1:20:11]`)*. Where: QR label render in
  `production-planning-stock-in.js` and the mobile batch PDF preview.~~ Struck 2026-12-10: unconfirmed proposal, outside prototype scope.

### SYNC-06 Unused QR handled once, seen on both — Verify / Change

- [x] **SYNC-06.1** (2026-12-06, mock) After **Validate lane** on the web, the lane's unscanned bundles are `INVALID` in the app too
  (needs SYNC-08.1). Where: `js/api/production-plan-reports.js` (`validateLane`, sets `INVALID`), `mobile/data.js`.
- [x] **SYNC-06.2** (2026-12-06, mock) The app rejects an `INVALID` bundle at scan with a clear message and shows it under Invalid in the
  plan detail. Where: `mobile/screens/scanner.js`, `mobile/screens/batch.js`. Done when: plan 10, scan 9, validate →
  scanning the 10th fails.
- [x] (2026-12-09) ~~**SYNC-06.3**~~ Same decision as INV-03.4 — "no keep; cancel only" is recorded
  in `workflow/requirement.md:1477` and `docs/plan/requirement-changes.md:439`; there is nothing left to build in the
  mock. **Decided 2026-12-05:** no "keep"; cancel only (existing validate).

### SYNC-10 BC from one path — Verify (backend)

- [x] **SYNC-10.1** (2026-12-09, mock) Stock in of a plan bundle shows the lane's BC Production Order and a BC output status (posted /
  failed + retry), same as the QR-batch path (`mobile/data.js`, web Stock Management detail). Mock covers this in Journey 1.21 and `scripts/journey-1-acceptance-check.mjs` (idempotent retry); live backend remains under B14.

### Decisions 2026-12-05 (open questions 16, 24, 28)

- [ ] ~~**SYNC-03.3** QR labels print on **NIIMBOT** from the web as well as the app (Q28). The web has no NIIMBOT print
  today (`fe-feat-166`, `fe-html`). Where: label print action in `production-planning-stock-in.js`; backend / print
  method B18: Web Bluetooth (Chrome / Edge), porting the app's protocol from
  `inventory-scanner/src/services/niimbot/blePlxAdapter.ts` and `labelRenderer.ts` (decided 2026-12-06). Done when: one plan bundle prints on NIIMBOT from the web and scans in the app.~~
  Struck 2026-12-06 (user): NIIMBOT print is app-only; the web only monitors live quantities (SYNC-06).

## Requirement changes — 2026-12-28

[Stock In reconciliation plan and CO032 acceptance case](../inventory-stock/inventory-management.md#stock-in-reconciliation-implementation-plan) · P0 · Browser QA pending.

- [x] (2026-12-28) Extract a shared per-PO-line breakdown from js/api/production-plan-reports.js. Separate physical receipt PCS, Custom Qty shortage, existing adjustment returns, outstanding unscanned PCS and posted validation returns. Count each original allocation once. Exclude invalidated replacements from pending. Preserve historical planned minus covered PCS separately from actionable pending PCS.
- [x] (2026-12-28) In js/pages/inventories/production-planning-stock-in.js show pending bundles and PCS, return breakdown and total before and after validation. Keep stock-only returns inapplicable. Show already returned, additional return, projected total and affected QR IDs before confirming.
- [x] (2026-12-28) Re-read eligibility at confirmation in the mock API. In js/lib/production-lane-validation.js release only still-open SO quantities. Reject stale or repeated requests without partial writes. Preserve stocked and stocked-out statuses. Lock the lane, invalidate remaining unused QR and clear actionable pending. Verify 6 already returned + 18 newly released = 24 total.
- [x] (2026-12-28) Require a separate checkbox, reason and fresh preview to validate a processed lane with zero receipts.
- [x] (2026-12-28) Gate the first plan receipt on recorded print or download for the scanned QR. Browser verification pending.
- [x] (2026-12-28) Print QR on every lane row, next to View Bundle QR, prints the lane's printable labels. The SO · Bundles dialog, also opened from the SO Planning Monitor, prints and downloads only that source; other sources in the lane stay Not Printed. Where: `production-planning-stock-in.js`. Verified in the browser by `scripts/prd07-qr-check.mjs` on PP-20261229-009.
- [x] (2026-12-28, owner decision) The lane row shows Print QR only while the lane is QR Generated or QR Printed. On Checking, Completed, Not Completed and Not Generated rows have no button. View Bundle QR, both dialogs and Print/Download All Lanes are unchanged, so an On Checking lane can still print its remaining labels, which the first Stock In needs. Verified by `scripts/prd07-qr-check.mjs` on PP-20261218-008 and PP-20261229-009.

## Requirement changes — 2026-12-29

Owner decision on PM-INV-04 ([log](../requirement-changes.md)). Prototype.

- [x] **INV-03.5** (2026-12-29) In `deriveReport` (`js/api/production-plan-reports.js`) an original bundle adjusted
  before Stock In counts as received once stocked-in result bundles of the original length cover all its planned
  pieces (6 → 3 + 3: one received is not enough, both complete it). Bundle count, PCS, gap and percentage use the same
  count. Works for SO, Without SO and Extra sources (trace: INV-04.15 in
  [Adjustment](../inventory-stock/adjustment.md#requirement-changes--2026-12-29)). A lane with a replacement received
  shows On Checking. A bundle received short through Adjust quantity still counts as received.
- [x] **INV-03.6** (2026-12-29) Validate Lane is offered when an adjusted original is not covered, even with nothing
  pending and with zero receipts (existing reason and confirmation). The lane becomes Not Completed and stays so.
  What the Adjustment returned is not returned again; the dialog says how many PCS were already returned.
- [x] **SYNC-06.4** (2026-12-29, owner decision) Original-length result QR still unscanned when the lane is validated
  become invalid and their SO pieces return to the SO line once (Without SO / Extra return nothing). Recut results stay
  valid. Results already stocked in keep their status and are locked against re-IN; Undo follows the validated-lane
  rule. Where: `applyLaneValidation` (`js/lib/production-lane-validation.js`), `deriveReport` (`resultCodes`,
  `resultReturns`). The return is recorded on the original bundle, so it shows as Adjustment Return on the lane that
  planned the pieces.
- [x] **SYNC-06.5** (2026-12-29) A result QR over two lanes of the same SO line is voided whole by the first
  validation, with all of its SO pieces. The other lane shows its pieces as returned, stays closable and returns
  nothing twice.
- [x] **INV-03.7** (2026-12-29) Before validation an unscanned replacement shows as pending: one pending bundle per
  original still waiting, with the pieces expected (`pendingBundles`, `pendingPcs`). The Validate dialog lists these QR
  under QR TO INVALIDATE and their pieces in ADDITIONAL RETURN, the total and the SO table (new LANE column, for pieces
  planned on another lane). `validationKey` covers the result QR, so a scan or Adjustment after the dialog opened is
  rejected without writes.
- Checks: `scripts/stock-in-reconciliation-check.mjs`, `scripts/web-stock-in-adjustment-check.mjs`.

Owner decision on PM-INV-09 ([log](../requirement-changes.md)). Prototype.

- [x] **INV-03.8** (2026-12-29, owner decision) Historical shortfall (`gapPcs` in `deriveReport`,
  `js/api/production-plan-reports.js`) measures the first receipt from production: planned PCS minus PCS received at
  Stock In, or through replacements for an original adjusted before Stock In (INV-03.5). Pieces received and later
  returned by an Adjustment do not add to it: planned 6, received 6, Adjustment returns 2 gives 0. Before, the code
  subtracted a received bundle's Adjustment return from its covered PCS (the example gave 2); no task text described
  that, so nothing is struck. Received short 6 → 5 stays 1, also when an Adjustment returns 1 more. Adjustment
  Return, Returned to SO, lane status, Validate Lane and Undo are unchanged. The value shows only in the Lane
  Validation card of Stock In & Validation (web); mobile and the SO Planning Monitor do not use it. Check:
  `scripts/stock-in-reconciliation-check.mjs`.

## Requirement changes — 2026-12-30

Owner decision: Adjustment only after Stock In ([log](../requirement-changes.md)). Prototype.

- [x] **INV-03.9** (2026-12-30) A new Adjustment starts only from `IN_STOCK` bundles (INV-04.19 in
  [Adjustment](../inventory-stock/adjustment.md#requirement-changes--2026-12-30)), so no new original is adjusted
  before Stock In. INV-03.5 to INV-03.7, SYNC-06.4, SYNC-06.5 and the "adjusted before Stock In" part of INV-03.8 now
  apply to records saved before this rule only. Their code in `deriveReport` and `validateLane` is unchanged: those
  records still read, stock in and validate. Validate Lane, lane statuses and SO returns are unchanged.
  Check: `scripts/stock-in-reconciliation-check.mjs` and `scripts/web-stock-in-adjustment-check.mjs` build those
  records with the mock-only `createLegacyAdjustment`.
