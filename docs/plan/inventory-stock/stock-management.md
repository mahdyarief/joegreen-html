# Stock Management (Legacy)

> **SKIPPED — Owner decision 2026-11-30: legacy menus are not ported.** The menu was removed from `js/menu.js`. Keep this doc only as a reference for pieces other docs reuse (source file paths, mock/PDF approach). Do not build its routes.

| | |
|---|---|
| Menu path | `/inventories/stock-management` (sidebar group: Inventory, label "Stock Management (Legacy)") |
| Visible to | INTERNAL |
| Permission | `inventory.item.read` (list). Detail `inventory.stock_movement.read`. Scan History needs `inventory.scan_report.read_all` or `read_own`. Stock Report needs `inventory.stock_report.read` |
| Work package | WP-5 |
| Depends on | WP-0 `modal.js`, `lib/format.js`. From `inventory-management.md`: `stock-list-view.js`, `movement-filter.js`, `scan-input.js`, `stock-logic.js` (incl. `resultModal`, `typeBadge`), `api.stock` |
| Size | ~4.1k source LOC (of which ~400 is debug-only and ~430 is commented code in `modal-stock-out.tsx`). Complexity High |
| Status | SKIPPED by owner decision |

Read `fe-feat-166/docs/features/stock_movement/{scan-report,stock-report,undo}.md` for the rules behind each screen. This doc keeps only what the UI needs.

## Routes

| Hash path | Page file to create (`fe-html/js/pages/...`) | Source (`fe-feat-166/app/routes/...`) | Permission (route) |
|---|---|---|---|
| `/inventories/stock-management` | `inventories/stock-management-list.js` | `_dashboard.inventories.stock-management._index/*` | `inventory.item.read` |
| `/inventories/stock-management/scan-report` | `inventories/scan-report.js` | `_dashboard.inventories.stock-management.scan-report/*` | none on the route. The page checks `read_all \|\| read_own`, else `navigate("/403", { replace: true })` (`route.tsx:44`, `:70-74`) |
| `/inventories/stock-management/stock-report` | `inventories/stock-report.js` | `_dashboard.inventories.stock-management.stock-report/*`, `app/hooks/use-stock-report-queries.ts`, `app/lib/stock-report.ts` | `inventory.stock_report.read` |
| `/inventories/stock-management/:id` | `inventories/stock-management-detail.js` | `_dashboard.inventories.stock-management.$id/*` | `inventory.stock_movement.read` |

List `scan-report` and `stock-report` **before** `/:id` in `routes.js`. Helpers for this menu only go in `js/pages/inventories/stock-legacy-logic.js`.

## Screens

### List `/inventories/stock-management` (`_index/route.tsx`)
- `document.title` "Stock Management (Legacy) | JOE Green". Title "Stock Management (Legacy)". Description "Track, update, and optimize inventory levels in real time." (`:63-70`).
- Header actions (`:71-101`), in a wrapping flex row:
  - "Scan History" (outline, scan-barcode icon) → `#/inventories/stock-management/scan-report`. Needs `read_all` or `read_own`.
  - "Stock Report" (outline, bar-chart icon) → `#/inventories/stock-management/stock-report`. Needs `inventory.stock_report.read`.
  - "Create" dropdown. This is the same markup and permission rules as `inventory-management.md`, but the items open the **legacy** Stock In modal and Stock Out modal.
- Filter and table: `renderStockFilter` + `renderStockList(el, ctx, { showReadErrors: false })`. Without `historyPath`, "See History" links to `#/inventories/stock-management/{id}`. With `showReadErrors: false`, a fetch error simply shows an empty table (`stock-management-list.tsx:32`, `:99-101`).

### Legacy Stock In modal (`partials/modal-stock-in.tsx`)
`openModal({ size: "lg" })` (900 px), title "STOCK IN". It has 2 steps: `scan` → `form`.
- Scan step (`:361-425`): `scanInput` with placeholder "QR Scan (enter bundle ID like BATCH-A001)" and button "Scan". The keyboard wedge and camera parse the QR with `parseQR` (only `?code=`; ignore input without `?`). Manual entry sends the trimmed text as is.
- `handleScan(code)` (`:230-247`):
  - empty → toast warning "Please enter a bundle ID".
  - the bundleCode is already in the list → warning "This bundle has already been scanned".
  - Otherwise call `api.stock.qrBundle(code)` (`GET /v1/qr/bundle/:code`) and clear the input.
  - Result (`:204-227`): no data → error "Bundle not found". `IN_STOCK` → error "This bundle is already in stock". Status not QR_GENERATED/STOCK_OUT → error "This bundle cannot be stocked in". Otherwise append it and toast success "Bundle scanned successfully". An API error shows its message, or "Failed to scan bundle".
- "Item List" table (`:139-193`): `#`, `BUNDLE ID` (`bundleCode`), `ITEM CODE` (`Item.itemCode`), `ITEM NAME` (`ProductMaster.name`), `BC PRODUCTION ORDER` (`Batch.bcProdOrderNo ?? "-"`), `BC PROD. LINE` (centered, `Batch.bcProdOrderLineNo ?? "-"`), `PIECES / BUNDLE` (centered), `ACTION` (ghost trash button, removes the row by bundleCode). Empty text: scan icon + "Please scan the QR code on the bundle".
- Footer, scan step: a full-width dark button "CONFIRM", disabled with 0 rows (with 0 rows a click toasts warning "Please scan at least one bundle").
- Form step (`:427-471`): "Summary of Stock In Items" table grouped by `itemCode + bcProdOrderNo + bcProdOrderLineNo` (`:79-116`), with columns `#`, `ITEM CODE`, `ITEM NAME`, `BC PRODUCTION ORDER`, `BC PROD. LINE` (centered), `TOTAL QUANTITY` (centered, Σ piecesCount). Then the "Item List" table (same columns). Then a bordered "GRAND TOTAL" box with a bag icon and "{Σ piecesCount} Items" (text-2xl).
- Footer, form step: "BACK" (→ scan) and a full-width dark "Confirm" (spinner while posting).
- Submit (`:257-341`): `api.stock.legacyStockIn(bundleIds)` → `{ total, successCount, failedCount, results: [{ bundleId, status, reason? }] }`. Map results to bundleCode. Close this modal, open `resultModal({ type: "stock-in", … })` with FAILED reason = `reason`, then reset the state and reload the list. An error toasts its message, or "Failed to stock in".
- Closing resets the step, input and list (`:343-349`).

### Legacy Stock Out modal (`partials/modal-stock-out.tsx`)
Only `renderScanBundlesStep` is live. The select-order step, customer/project/order selects and order-fulfillment table are commented out (`:74-202`, `:245-295`, `:574-625`, `:676-687`, `:751-783`). **Do not port them.**
- `openModal({ size: "xl" })` (1100 px). Title "STOCK OUT", bold, left-aligned.
- Body (`:627-749`, scrolls at max 600 px): `scanInput` with placeholder "QR Scan (enter bundle ID like BATCH-A001)", button "Scan", camera and wedge using `parseQR`.
- `handleBundleScan` (`:338-355`): empty → warning "Please enter a bundle code". If any row's `QrBatchId === code` → warning "This bundle has already been scanned". This compares against the batch id, so it rarely matches. That is a source bug; **port it as is** and note it. Then call `api.stock.qrBundle(code)`.
- Result (`:306-336`): no data → "Bundle not found". Status ≠ IN_STOCK → "This bundle is not in stock". Otherwise append it with `isDifferentProject = Batch.ProjectId !== null && Batch.ProjectId !== projectId`. Here `projectId` is always undefined, so every bundle with a non-null `ProjectId` is flagged. No success toast.
- "Scanned Bundle List" (h5) table, small (`:524-567`): `#`, `BUNDLE ID` (`Batch.batchCode || "-"`, again a source quirk), `ITEM CODE`, `ITEM NAME`, `PIECES / BUNDLE` (centered), `TOTAL QTY` (centered, = piecesCount), `ACTION` (trash). Rows with `isDifferentProject` get a destructive tint background. Same empty text as Stock In.
- If any row is flagged (`:709-728`), show red text "* One or more bundle(s) belong to a different project (highlighted above). By proceeding, you acknowledge that these bundles will be assigned to this project and a PO Reproduce will be created automatically." and a checkbox "I understand and agree to proceed."
- A "GRAND TOTAL" box shows "{Σ} Items" (text-xl).
- Footer: a full-width dark "CONFIRM", disabled when there are 0 rows or when flagged rows exist without the checkbox. Submit guards (`:442-456`): "Please scan at least one bundle", "Please agree to proceed with bundles from different projects". Then `api.stock.legacyStockOutManual(bundleIds)` (`POST /v1/stock-movements/stock-out-manual`) → `resultModal({ type: "stock-out" })`. An error toasts its message, or "Failed to stock out".

### Detail `/inventories/stock-management/:id` (`$id/route.tsx`, `stock-management-detail.tsx`)
- `document.title` "Stock Management | JOE Green". Title "Stock Management - {ProductMaster.name ?? "-"}". Description `itemCode`. Back: the source uses `history.back()` (`backUrl={-1}`). Pass `backUrl: "/inventories/stock-management"` to `pageTitle`. Action: the "Current Stock:" card with `stockPcs ?? 0`.
- Filter: `renderMovementFilter` (shared).
- Table (`stock-management-detail.tsx:117-345`). The source uses browser-local `toLocaleDateString()` / `toLocaleTimeString()`. Send `timezone` = browser IANA zone.

  | Title | Render |
  |---|---|
  | (checkbox) | header and row checkboxes with no behavior (source decoration; keep or drop, see questions) |
  | `#` | `(page-1)*pageSize + i + 1` |
  | `MOVEMENT ID` | `movementCode ?? "-"`, semibold `break-all` |
  | `MOVEMENT DATE` | `toLocaleDateString()` or "-" |
  | `MOVEMENT TIME` | `toLocaleTimeString()` or "-" |
  | `CREATED BY` | `CreatedByAccount?.fullName ?? "-"` |
  | `TYPE` | `typeBadge(movementType)`. Under it: if `undoOf`, orange text "UNDO of {undoOf.movementCode ?? "#"+id}". If `undoneBy`, muted text "Undone by {…}". Then a truncated (196 px) muted line "Reason: {label} · {undoNote}" with `title` = full text. Labels are in `stock-movement-undo-constants.ts` |
  | `QTY BEFORE` / `QTY IN` / `QTY OUT` / `QTY AFTER` | as in the new detail, but "-" instead of "—" |
  | `REFERENCE` | `refCode`, or "-" when null. `refType` BATCH → link to `#/inventories/qr-generator/{refId}`. REPACKING → link to `#/inventories/adjustment/{refId}`. Else plain text |
  | `BC OUTPUT STATUS` | a badge with the `bcProductionEntryOutbox.status` text lowercased, `_` replaced by space, capitalized, plus an info icon. `title` = tooltip text. No status → "-" with tooltip "Production output is not applicable for this movement." Colors and tooltips: `bc-production-entry-constants.ts:10-34` (SUCCESS green, FAILED red, PROCESSING blue, PENDING/RETRY_SCHEDULED orange, CANCELLED neutral) |
  | `BC ENTRY NO.` | `bcProductionEntryOutbox.bcEntryNo ?? "-"` |
  | `BC ERROR` | red text, `line-clamp-5`, `title` = full text, width 200 px, or "-" |
  | `ACTION` | centered column. If `actions.undo.canPreview === true`, an outline primary sm button "Undo" (undo icon, `title` "Undo stock movement"); clicking it opens the **Undo modal**. Else, if `blockedReasonCode && blockedReasonMessage`, a focusable info icon with `title`/aria-label = message. If BC status is FAILED, a sm button "Retry BC Sync" (`api.stock.retryBc(id)`, spinner on that row). Success toast "BC Sync Retry Queued" / "Production Entry sync has been queued for retry.". Error toast "Failed to Retry BC Sync" / message or "Unable to retry BC Production Entry sync." Then reload. If none of these apply, "-" |

- Rows with `undoOf` get a warm tint background (source `#fffaf2`). Use a `--chart-*`/muted token, not hex (`:381-383`).
- Skip `debug/*` and the `STOCK_MOVEMENT_DEBUG_ENABLED` controls (`:367-375`).

### Undo modal (`stock-movement-undo-modal.tsx`)
`openModal({ size: "md" })` (540 px), centered, with a scrollable body.
- On open, call `api.stock.undoPreview(movementId)` (fresh every time) and show a spinner. It is valid only if `movement.id === movementId && movement.ItemId === itemId`.
- Title: "Undo Stock In" / "Undo Stock Out" once the preview is valid, else "Undo Stock Movement".
- Body (`:168-238`):
  - Intro (muted): "A new {undo.movementType} movement of {undo.qty} pcs is added, marked as undo of {movementCode}. The original row is not changed."
  - A preview error shows the error alert "Preview unavailable" with the message. A mismatch shows the alert "Preview does not match the selected movement."
  - Section "MOVEMENT TO UNDO": typeBadge, bold "{+/-}{qty} pcs", muted `toLocaleString(createdAt)`. Then the line "{movementCode} · reference {refCode} · created by {fullName ?? "-"}".
  - A 3-column projection: a "Stock now" card with `undo.qtyBefore` → an arrow → an "After undo" card with `undo.qtyAfter`. The second card is red when `qtyAfter < 0`, green/primary when `canUndo`, else neutral.
  - Form, disabled while submitting or when `!eligibility.canUndo`. "Reason" is required, with message "Select a reason.". Use a `.button-group` of radio toggles: Wrong item scanned, Wrong quantity, Duplicate entry, Delivery cancelled, Other (values `WRONG_ITEM_SCANNED`…`OTHER`). Below it, a textarea (aria-label "Optional undo note", placeholder "Add a short note (optional)", maxlength 255, 1–3 rows). If the trimmed length is > 255: "Note must not exceed 255 characters."
  - Feedback: if `canUndo` and a reason is picked, a green box "New row {undoLabel} · reference {refCode} · undo of {movementCode}. No BC sync is created.". If `canUndo` without a reason, a gray box "Pick a reason to continue. It is saved on the new undo movement with your name and the time.". If `!canUndo`, a red alert with `blockedReasonMessage ?? "This movement cannot be undone."` and `blockedReasonCode` as small text. `undoLabel` = "{undo.movementType} {+|-}{undo.qty}".
  - After a submit error, show the red alert "Undo not completed" with the message (fallback "Unable to complete this request.") and the code.
- Footer: on the left, an icon button "Refresh Preview" (reload icon, `title`). It refetches the preview and clears the submit error. Then "Cancel". Then the primary button "Post Undo ({undoLabel})" (or "Post Undo"). It is enabled only when a reason is set, the preview is valid, `canUndo`, nothing is fetching, and there is no preview or submit error. Use a sync lock flag against double clicks. While submitting, block closing.
- Success: toast success "Stock movement undone" / "{movement.movementCode}: stock {qtyBefore} to {qtyAfter} pcs.", close, reload the table and the header stock. Error: keep the modal and inputs and show the alert. Posting stays blocked until "Refresh Preview" (`docs/.../undo.md` "Modal State" 1-6).

### Scan History `/inventories/stock-management/scan-report`
- `document.title` "Scan History | JOE Green". Title "Scan History", back link to `/inventories/stock-management`, label "Back to Stock Management".
- Scope: `canReadAll = has(read_all)`. Own users never send `userId`, even when it is in the URL (`useScanHistory.ts:43`).
- URL params: `dateFrom`, `dateTo` (default today in the browser timezone), `userId` (All only), `page` (1), `pageSize` (10). Validation (`:46-67`). Show the first error under its field, and do not fetch:
  - date → "Enter a valid date range." / "Dates must be between 01 Jan 1001 and 31 Dec 9998." / "End date must be on or after start date." / "Date range must not exceed 3 months." Use `getStockReportPeriodError` (same rules and texts).
  - userId not a UUID → "Select a valid user." under User.
  - pagination → the alert "Enter a valid page and page size (1-100)." with a button "Reset pagination" (→ page 1, size 10).
- Filters (`scan-history-filter.tsx`), in a `.field` grid:
  - "User" (All only). A searchable combobox: the first option is `""` "All Users". It is backed by `api.stock.scanReportUsers({ search, pageSize: 100 })`, with search debounced 400 ms and max 150 chars. The no-results text is "No users found.". If the URL holds a userId that is not in the list, put it first with the label from `scanReportUsers({ userId, pageSize: 1 })`, or "Selected user" (`:99-111`). A load error shows the red text "Unable to load users. Please try again." with a "Retry" link. Changing it sets `userId` and `page=1`.
  - "Date Range": two `type=date` inputs (from/to) with min 1001-01-01 and max 9998-12-31. A change sets both and `page=1`. Clearing both restores today/today.
- List (`scan-history-list.tsx`):
  - Loading: a centered spinner (min 320 px, aria-label "Loading scan history").
  - Error: the error alert "Unable to load scan history. Please try again." with "Retry".
  - A 403 from any request hides the filters and list and shows the alert "You do not have permission to view this report." with "Retry" (`route.tsx:52-59`). The mock only produces this through a forced failure.
  - Header: "Scan activity · {actorName}" (actorName = selected user's name, "All Users", or for Own the current user's name). Under it, muted "Newest first". On the right, "Total scan activities: **{count.toLocaleString()}**".
  - If `page > max(1, pageNum)`: the info alert "This page is outside the available results." with "Go to first page", and no pager.
  - Columns: `TIME` (`createdAt` in "DD MMM YYYY HH:mm", nowrap). `USER` (`user?.fullName ?? "Unknown user"`, with `roleName ?? "-"` muted below). `BUNDLE QR` (`bundle.bundleCode`, with `item.name` truncated and `title` below). `BATCH` (`batch.batchCode`). `QUANTITY` (right-aligned, `piecesCount == null ? "-" : n.toLocaleString() + " pcs"`). `ACTIVITY` (badge: IN "Stock In" green, OUT "Stock Out" red).
  - Empty: "No scan activities found for the selected filters."
  - Pager: page sizes 10/20/50/100 (a `select` next to `dataTable` Prev/Next). Changing the size resets to page 1.

### Stock Report `/inventories/stock-management/stock-report`
- `document.title` "Stock Report | JOE Green". Title "Stock Report", back to `/inventories/stock-management`, label "Back to Stock Management".
- First load the config with `api.stock.reportConfig()` → `{ timezone }`. While loading, show a centered spinner (aria-label "Loading report configuration"). An error shows the alert "Unable to load report configuration." with "Retry". If the timezone is invalid (`isStockReportTimezone`), treat it as an error. Do not fetch the report before the config succeeds (`route.tsx:27-36`).
- Filter (`stock-report-filter.tsx`): label "Date Range ({timezone})", two date inputs, defaults today/today **in the config timezone**. Use the same period errors as Scan History. An invalid timezone gives "Report timezone is unavailable.". Pagination errors show the alert with "Reset pagination" (`:43-46`).
- Summary (`stock-report-summary.tsx`): 4 cards in a 1/2/4-column grid, each with a 2 px top border color:
  - "Planned" (neutral) `plannedBundles` bundles.
  - "Scanned In" (green) `scannedInBundles` bundles.
  - "Not Scanned" (amber) `notScannedBundles` bundles.
  - "Percentage Scanned" (sky) `percentageScanned` with max 2 decimals + "%", or "-" when null. It is not capped at 100.
  - Its own error: "Unable to load stock summary." + Retry. Loading spinner aria-label "Loading stock summary".
- Batches (`stock-report-list.tsx`):
  - Header "Batches", and "Total batches: {count}".
  - Error: "Unable to load stock report batches." + Retry.
  - Empty: "No batches found for the selected period."
  - Out-of-range alert and "Go to first page" as in Scan History.
  - Columns:
    - `BATCH ID`: `batchCode`.
    - `ITEM`: `Item.itemCode`, with `Item.ProductMaster.name` truncated below.
    - `DATE QR CREATED`: YYYY-MM-DD in the config timezone.
    - `PROGRESS`: N/A → "-". Otherwise a `<progress>` bar at `stockIn.bundles / validBundles` (green when FULL, else orange; aria-label "Stock In: {b} of {vb} valid bundles"), then "{b}/{vb} bundles" and muted "{p}/{vp} pcs".
    - `PCS (BUNDLES)`: right-aligned, `title` "Original total pieces (bundles)", "{totalPieces} ({totalBundles})".
    - `INVALID`: "{invalidPieces} pcs ({invalidBundles} bundle|bundles)".
    - `LAST SCAN`: `lastStockInAt` in "DD MMM YYYY HH:mm" in the config tz, or "-".
    - `STATUS`: badge `stockIn.statusLabel` (NOT_STARTED default, PARTIAL orange, FULL green, NOT_APPLICABLE default).
- The 403 latch works the same as in Scan History. Skip `debug/*`.

## Data (mock API)

Source calls in this menu: `queries.stockManagement.list/detail`, `apiClient.qr.v1QrBundleCodeGet({ code })`, `apiClient.stockMovement.v1StockMovementsStockInPost({ bundleIds })`, `v1StockMovementsStockOutManualPost({ bundleIds })`, `queries.stockMovement.list({ itemId, page, pageSize, search, createdAt, timezone })`, `undoPreview(id)`, `undoStockMovement({ stockMovementId, reasonCode, note })`, `retryBcProductionEntry(id)`, `queries.scanReports.history(access, { dateFrom, dateTo, timezone, userId, page, pageSize })`, `queries.scanReports.users(access, { search | userId, pageSize })`, `queries.stockReports.config/summary/batches` (config = `GET /v1/orders/config`).

Add to `js/api/stock.js` (on top of the functions in `inventory-management.md`):
- `qrBundle(code)` → the bundle (legacy shape: `id, bundleCode, QrBatchId, piecesCount, status, Batch, Item, ProductMaster`), or `fail("Bundle not found")`.
- `legacyStockIn(bundleIds)` / `legacyStockOutManual(bundleIds)` → `{ total, successCount, failedCount, results: [{ bundleId, status: "SUCCESS"|"FAILED", reason? }] }`. Same mutation rules as `submitMovement`. They also push a `stockMovements` row (refType BATCH, a new `MOV-YYMM-NNNNN` code, BC outbox PENDING for IN).
- `stockMovements({ itemId, page, pageSize, search, createdAt, timezone })` → `{ data, meta }` (the source query unwraps to `{ data, total }`). Search starting with `MOV-` is a prefix match on `movementCode`, else a substring match on `refCode` (backend `ListStockMovementsUseCase.ts:72-80`). Sort `createdAt` desc.
- `undoPreview(id)` → `{ movement: { id, movementCode, ItemId, movementType, qty, refType, refId, refCode, createdAt, CreatedByAccount }, undo: { movementType: inverse, qty, qtyBefore: item.stockPcs, qtyAfter }, eligibility: { canUndo, blockedReasonCode, blockedReasonMessage } }`. Block with `ALREADY_UNDONE` if `undoneBy`, `INSUFFICIENT_STOCK` if `qtyAfter < 0`, `UNDO_PERMISSION_REQUIRED` without `auth.has("inventory.stock_movement.undo")`.
- `undo(id, { reasonCode, note })` → `{ movement: newRow, undoOf: { id, movementCode } }`. It creates the inverse row (with `undoOf`, reason, note), sets `undoneBy` on the original, and updates `stockPcs`. Second call → `fail("Stock movement has already been undone.")`.
- `retryBc(id)` → sets the outbox to `RETRY_SCHEDULED`.
- `scanHistory({ dateFrom, dateTo, timezone, userId, page, pageSize })` → `{ count, records, page, pageSize, pageNum }`. Own scope: the page passes `userId = auth.user.id`. This deviates from the source, which lets the server decide; note it.
- `scanReportUsers({ search, userId, pageSize })` → `[{ id, fullName }]`.
- `reportConfig()` → `{ timezone: "Asia/Singapore" }`. If WP-3 ships `api.orders.config`, reuse it instead.
- `stockReportSummary({ dateFrom, dateTo, timezone })` → `{ plannedBundles, scannedInBundles, notScannedBundles, percentageScanned }`. `stockReportBatches({ …, page, pageSize })` → `{ count, records, page, pageSize, pageNum }`.

Add to `js/mock/stock.js`:
- `stockMovements` (≥ 15 rows for one item, plus a few for others): `{ id: number, movementCode: "MOV-2604-00001"|null, ItemId, CreatedByAccount: { id, fullName }|null, movementType: "IN"|"OUT", qty, qtyBefore, qtyAfter, refType: "BATCH"|"ORDER_ITEM"|"MANUAL"|"REPACKING", refId, refCode, undoOf: {id, movementCode}|null, undoneBy: …|null, undoReasonCode: enum|null, undoNote: string|null, actions: { undo: { canPreview, blockedReasonCode, blockedReasonMessage } }, bcProductionEntryOutbox: { id, status: PENDING|PROCESSING|SUCCESS|FAILED|RETRY_SCHEDULED|CANCELLED, bcEntryNo, lastErrorMessage }|null, createdAt }`. Cover each BC status and null, one undo pair, one legacy null code, one long BC error, and one blocked row with a message.
- `scanActivities` (25 rows, dates today and the previous 2 days, 3 users, one row with `user: null`): `{ activityId, movementId, createdAt, movementType, piecesCount, user: { id, fullName, roleName|null }|null, bundle: { id, bundleCode }, batch: { id, batchCode }, item: { id, itemCode, name } }`.
- `scanUsers` (5 rows).
- `stockReportBatches` (15 rows covering NOT_STARTED/PARTIAL/FULL/NOT_APPLICABLE, one with `stockIn.bundles > validBundles`, invalid counts > 0, `lastStockInAt: null`): the `StockReportBatch` shape (`app/sdk/model/stock-report-batch.ts`).

## Business logic to port (`stock-legacy-logic.js` / `stock-logic.js`)

- `parseQR(input)` (`modal-stock-in.tsx:38-45`): the params after `?`, else `{}`.
- `groupLegacySummary(items)` (`modal-stock-in.tsx:79-116`).
- `getStockReportPeriodError`, `getStockReportFilterError`, `getStockReportDefaults(timezone)` (`app/lib/stock-report.ts:18-56`). Replace dayjs `add(3,"month")` with month-end-clamped date math. Assert that `2026-01-31` + 3 months = `2026-04-30`.
- `UNDO_REASON_LABELS`, `BC_STATUS` tooltip/variant maps, `BC_MESSAGES` (constants files listed above), copied verbatim.
- `formatInTz(iso, tz, "DD MMM YYYY HH:mm" | "YYYY-MM-DD")` via `Intl.DateTimeFormat` `formatToParts`.

## Basecoat mapping notes

- AntD `Radio.Button` group (undo reasons) → `.button-group` of `label.btn[data-variant=outline]` wrapping a visually hidden `input type=radio`. Use `aria-pressed`/`data-variant=primary` for the selected one.
- `DatePicker.RangePicker` with a 3-month limit → two `input type=date`. Validate in JS with the exact messages. The calendar disabling cannot be ported.
- A searchable remote Select (User) → the Basecoat `.select` combobox with a search input, re-rendering options on a 400 ms debounce.
- `Progress` → `<progress class="w-full">` (accent via token), or a `div` bar using `--chart-*`.
- The page-size changer → `select.select` with options 10/20/50/100.

## Acceptance checklist

- [ ] The list header shows Scan History / Stock Report / Create only with their permissions. "See History" goes to `/inventories/stock-management/:id`.
- [ ] Legacy Stock In: the toasts "Bundle scanned successfully", "This bundle is already in stock", "This bundle cannot be stocked in" and "Please enter a bundle ID" each appear for the right input. CONFIRM → summary + GRAND TOTAL → Confirm → receipt.
- [ ] Legacy Stock Out: a non-IN_STOCK bundle → "This bundle is not in stock". A bundle with a ProjectId gets the tint, the warning and the checkbox. CONFIRM stays disabled until the box is checked.
- [ ] Detail: the Undo button shows only when `canPreview`. A blocked row shows the info icon with its message. FAILED rows show "Retry BC Sync" and the toast.
- [ ] Undo modal: Post is disabled until a reason is picked. Success toast text is exact. The table shows the new "UNDO of …" row and the original "Undone by …". Undoing twice gives the error alert, and Post stays disabled until Refresh Preview.
- [ ] Scan History: default today/today. A range over 3 months → "Date range must not exceed 3 months." with no fetch. The User filter writes `?userId=`. `?pageSize=500` → pagination alert + Reset. `?page=99` → out-of-range alert.
- [ ] Stock Report: the config spinner shows, then the label "Date Range (Asia/Singapore)". The 4 cards show, with "-" for a null percentage. A forced summary failure shows its own Retry while the batches still render.

## Out of scope / deviations / open questions

- Skip all `debug/` folders and `*_DEBUG_ENABLED` controls (scan-report, stock-report, `$id`).
- Skip the commented select-order / customer / project / order code in `modal-stock-out.tsx`.
- 403 latch and recovery, AbortSignal, and the cache-key partitioning (scan-report.md "Decision Rationale") → simplified: a 403-like failure shows the permission alert, and Retry calls `load()` again.
- Testing the Own scope needs a mock user with only `read_own`. `mock/users.js` is foundation-owned, so add a request under "Requests to foundation" if needed.
- (Skipped menu) Source bugs that would be fixed if ever ported: the Stock Out duplicate check uses `QrBatchId`, `BUNDLE ID` shows `Batch.batchCode`, and every bundle with a ProjectId is flagged. Ask the owner whether to fix them.
- The source's dead checkbox column in the detail table: suggest dropping it. Confirm with the owner.
