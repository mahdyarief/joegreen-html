# Stock Management

| | |
|---|---|
| Menu path | `/inventories/inventory-management` (sidebar group: Inventory, label "Stock Management") |
| Visible to | INTERNAL |
| Permission | `inventory.item.read` (list). The detail needs `inventory.stock_movement.read` **and** `inventory.item.read` |
| Work package | WP-5 |
| Depends on | WP-0 `modal.js`, `lib/format.js`. Domain helpers built here and reused by `stock-management.md`: `stock-list-view.js`, `scan-input.js`, `stock-logic.js` |
| Size | 210 LOC of its own. It also reuses the legacy list/filter (~225) and `components/planning-inventory-movement-modal.tsx` (209) plus `stock-process-result-modal.tsx` (239). Complexity Medium |
| Status | Implemented with mock API; browser NOT RUN |

This is the **new** stock page, built on Production Planning bundles (`/v1/inventory-bundles`, `/v1/inventory-movements`). The legacy page (`stock-management.md`) uses the same list but has different modals and a different detail page. **Build this menu first**, because the shared pieces below come from here.

## Routes

| Hash path | Page file to create (`fe-html/js/pages/...`) | Source (`fe-feat-166/app/routes/...`) | Permission |
|---|---|---|---|
| `/inventories/inventory-management` | `inventories/inventory-management-list.js` | `_dashboard.inventories.inventory-management._index/route.tsx` + `_dashboard.inventories.stock-management._index/{stock-management-list,stock-management-list-filter}.tsx` | `inventory.item.read` |
| `/inventories/inventory-management/:id` | `inventories/inventory-management-detail.js` | `_dashboard.inventories.inventory-management.$id/route.tsx` + `_dashboard.inventories.stock-management.$id/stock-management-detail-filter.tsx` | route `inventory.stock_movement.read`. The page also checks `auth.has("inventory.item.read")`, else `navigate("/403", { replace: true })` (`$id/route.tsx:72-85`) |

Shared domain files (create here; the legacy menu is skipped, so only this menu and Adjustment use them — still port from the legacy source files listed):

| File | Contents |
|---|---|
| `js/pages/inventories/stock-list-view.js` | `renderStockFilter(el, ctx)` and `renderStockList(el, ctx, { historyPath, showReadErrors })`, ported from `stock-management-list-filter.tsx` and `stock-management-list.tsx` |
| `js/pages/inventories/movement-filter.js` | `renderMovementFilter(el, ctx)`, ported from `stock-management.$id/stock-management-detail-filter.tsx` plus the URL parsing in `hooks/useStockMovementDetailSearchParams.tsx` |
| `js/pages/inventories/scan-input.js` | the scan area: text input + "Scan" button + error line + optional camera + keyboard-wedge listener (see Business logic) |
| `js/pages/inventories/stock-logic.js` | the pure helpers listed under Business logic, plus `typeBadge`, `resultModal` |

## Screens

### List `/inventories/inventory-management` (`_index/route.tsx`)
- `document.title` "Stock Management | JOE Green". Title "Stock Management". Description "Track, update, and optimize inventory levels in real time." (`:61-68`). No back link.
- Header actions, in a wrapping flex row (`:69-92`):
  - "Production Plan Report" (outline button, bar-chart icon). It links to `#/inventories/production-plan-report` and shows only when `auth.user.permissionType === "INTERNAL" && auth.has("inventory.production_plan_report.read")` (`:22-24`).
  - "Create" (dark solid button, plus icon + chevron-down icon). It shows when the user has `inventory.stock_movement.stock_in` or `inventory.stock_movement.stock_out`. Clicking it opens a `.dropdown-menu` with items "Stock In" (plus icon, only with stock_in) and "Stock Out" (plus icon, only with stock_out). Put a separator between them when both are shown (`:27-57`). Each item opens the **Movement modal** with `direction` "IN" or "OUT".
- Filter bar (`stock-management-list-filter.tsx`), `border-b`, one row:
  - Search input with a search icon. Placeholder "Search Item Code". Clearable. Debounced 500 ms. Query param `search`. Changing it sets `page=1`.
  - Checkbox "Low Stock Only". Query param `lowStockOnly=true`; the param is removed when unchecked. Changing it sets `page=1`.
- Table (`stock-management-list.tsx:36-93`), called with `showReadErrors = true` and `historyPath = id => "/inventories/inventory-management/" + encodeURIComponent(id)`:

  | Title | Field | Render |
  |---|---|---|
  | `#` | — | `(page - 1) * pageSize + index + 1` (Owner decision 2026-11-30: the source forgets the page offset; fixed) |
  | `ITEM CODE` | `itemCode` | text |
  | `ITEM NAME` | `ProductMaster.name` | name in `font-medium`, then `ProductMaster.displaySpecification` in muted `text-xs` underneath |
  | `CURRENT STOCK` | `stockPcs` | raw number |
  | `TOTAL AREA (m²)` | `totalAreaM2` | raw value. `null` renders as empty |
  | `STOCK MOVEMENT` | — | only when `auth.has("inventory.stock_movement.read")`. Shows an underlined semibold link "See History" to `historyPath(id)`, or "-" if there is no id |

- Pagination: `page`, `pageSize` (default 10) in the URL. Use `dataTable` Prev/Next. The "a-b of total" pager text maps to the `dataTable` footer (accepted).
- Loading: the table skeleton while fetching. **Read error** (only when `showReadErrors`): no rows, and the empty cell shows the red text "Unable to load current stock. Refresh the list to view verified balances." with a small button "Refresh list" that calls `load()` again (`:101-107`).

### Movement modal (Stock In / Stock Out) — `components/planning-inventory-movement-modal.tsx`
Use `openModal({ size: "xl" })` (1100 px). One modal handles both directions. It has 3 states: `scan` → `summary` → result.
- Title "STOCK IN" or "STOCK OUT" (`:167`). If the user lacks the direction's permission (`:43`), the page never opens the modal.
- Above the content (all non-result steps): "Total Bundles: {n} / 100 · Total PCS: {sum piecesCount}" (`:178`).
- **scan step** (`:179-197`):
  - `scanInput({ placeholder: "Scan, type or paste a bundle code", button: "Scan" })`. The error line under it is `role="status" aria-live="polite"` in red.
  - Camera box (max 250 px, centered). If the camera fails, hide it and show the amber warning "Camera unavailable. You can enter the code above." (`:184-187`).
  - Keyboard-wedge scanner: ignore it while focus is in an INPUT/TEXTAREA (`:189`).
  - On a code, run `add(raw)` (`:91-118`):
    1. `normalizeCode(raw)` (Business logic). On error, show its message.
    2. If the same code is already being looked up, ignore it.
    3. If 100 bundles are already selected (or pending), show "A maximum of 100 bundles can be selected."
    4. Call `api.stock.lookupBundle(code)`. If that bundle id is already selected: "This bundle has already been scanned".
    5. Eligibility: IN needs status `QR_GENERATED` or `STOCK_OUT`. OUT needs `IN_STOCK`. Otherwise show "Bundle {bundleCode} is not eligible for Stock In." (or "Stock Out.").
    6. On success, append the bundle, clear the input only if it still holds the same code, and clear the error. On an API error, show the error message, or "Failed to scan bundle".
  - Only the latest attempt may write the error line (`latestScanAttempt`, `:97`).
- "Item List" heading, then a table paginated 10 per page in memory (`:201-207`). Columns: `#` (`(page-1)*10+i+1`, centered), `BUNDLE CODE`, `ITEM CODE` (`Item.itemCode`), `ITEM NAME` (`ProductMaster.name`), `PLANNING` (`ProductionPlanning.code`), `BC PRODUCTION ORDER NO.` (`bcProdOrderNo || "—"`), `LANE` (`Lane.laneCode`), `PCS / BUNDLE` (centered). On the scan step only: `ACTION` holds a ghost destructive icon button with title "Remove bundle" and aria-label "Remove bundle {code}", disabled while busy. Empty text: scan icon + "Please scan the QR code on the bundle".
- **summary step**: heading "Summary of Stock In Items" (or "Stock Out"). A table grouped by `ProductionPlanning.id + Item.id` (`:150-155`, `:199-200`) with columns `#`, `PLANNING`, `ITEM CODE`, `ITEM NAME`, `TOTAL BUNDLES` (centered), `TOTAL PCS` (centered). The Item List follows it, without ACTION.
- Footer (`:169-176`): left "Cancel" (scan) or "Back" (summary → scan). Right, full width dark: "Summary" (scan; disabled when no bundles, a lookup is pending, or the user lacks permission) or "Confirm Stock In" / "Confirm Stock Out" (summary; shows a spinner while posting). On the summary step, a red `role=status` submit-error line sits above the buttons.
- Submit (`:120-130`): `api.stock.submitMovement(direction, bundleIds)`. While posting, block closing (Esc, backdrop, X, Cancel) and add a `beforeunload` guard (`:63-75`). Then:
  - Success → close this modal and open the **Result modal** (below), with state `success` if `failedCount === 0`, `failed` if `successCount === 0`, else `partial`. Map each result's `bundleId` back to its `bundleCode`, and FAILED rows to `reasonMessage` (`:157-166`).
  - Ordinary error → show the message, or "Failed to stock in" / "Failed to stock out", in the submit-error line.
  - Unknown outcome (mock: the api rejects with `err.unknown = true`) → hide scan/summary inputs and show the warning alert "Submission is unconfirmed. Review current stock, bundle status and movement history before starting another action. Current state alone cannot identify this request." Add a `CURRENT BUNDLE STATUS` column. The footer becomes "Refresh Bundle Status" + "Close" (`:169`, `:177`, `:206`). Refresh re-looks-up each selected code, 5 at a time. If any fail, toast error "{n} bundle status reads failed. Unrefreshed rows retain their earlier preview; retry review." (`:131-149`).
- After a result, call the page's `load()` again so CURRENT STOCK refreshes.

### Result modal — `stock-management._index/partials/stock-process-result-modal.tsx`
Shared with the legacy modals. Build it as `resultModal({ type: "stock-in"|"stock-out", state, successItems, failedItems })` in `stock-logic.js`, using `openModal({ size: "sm" })` (480 px).
- Primary-colored header with "STOCK IN RECEIPT" / "STOCK OUT RECEIPT" (`:22-25`).
- A state card with a 2 px border in the state color, an icon, a bold message and a muted description (`:35-57`). In the text, replace "Stock in"/"stock in" with "Stock out"/"stock out" for type stock-out:
  - success: "Stock in Done" / "Your stock in process is done. Successfully processed items are listed below." (primary, check-circle)
  - partial: "Stock in Done" / "Your stock process is done. Successfully processed and rejected items are listed below." (warning, alert-circle)
  - failed: "Stock in Completed with Error" / "There are rejected items. Please hand them over to the warehouse admin." (destructive, x-circle)
- "Stock list ({n})" (success and partial). Each row is a card with a folder icon, the bold `bundleCode` and a pill. Empty: "No successful bundles."
- "Rejected Items List ({n})" (failed and partial). Each row shows a file icon, the code, a pill, and if there is a reason, a "REASON" caption with the text. Empty: "No failed bundles."
- Pills (`:61-81`): SUCCESS "Completed" (outline, `--chart-*` cyan-ish), FAILED "Failed" (destructive outline).
- The list area scrolls (`max-h-[45vh]`). The footer is a full-width dark rounded button "Done" that closes the modal.

### Detail `/inventories/inventory-management/:id` (`$id/route.tsx`)
- `document.title` "Stock Movement History | JOE Green".
- Title "Stock Management - {item.ProductMaster.name ?? "—"}". Description `item.itemCode`. Back link to `/inventories/inventory-management` with label "Back to Stock Management".
- Action: a bordered card with a cube icon, "Current Stock:" (semibold sm) and `stockPcs` (bold lg primary). Show "—" until the item loads (`:57-59`).
- Filter (`movement-filter.js`): search input with placeholder "Movement or reference code" (debounced 500 ms, param `search`, clearable) and a `type=date` input with placeholder "Select date" (param `createdAt` YYYY-MM-DD, width 190 px). Both reset `page=1`. `page`/`pageSize` parse as positive integers with pageSize ≤ 100, else the defaults 1/10 (`useStockMovementDetailSearchParams.tsx:6-31`).
- Validation, checked in this order before fetching (`:28-35`). Show the first failing message as red `role=status` text in the table's empty cell, and do not fetch:
  - id is not a UUID → "Invalid Item ID."
  - the browser timezone is not valid (`isStockReportTimezone`) → "Display timezone is unavailable."
  - `createdAt` is not a real date in 1001-01-01..9998-12-31 → "Enter a valid movement date."
  - `search.trim().length > 150` → "Search must not exceed 150 characters."
  - pagination → `getStockReportPaginationError` → "Enter a valid page and page size (1-100)."
- A fetch error shows the API message, or "Unable to load stock movement history.", in the same red empty cell (`:18-21`).
- Table (`:39-54`):

  | Title | Render |
  |---|---|
  | `#` | `(page-1)*pageSize + i + 1` |
  | `MOVEMENT CODE` | `movementCode`, semibold `break-all` |
  | `MOVEMENT DATE` | `createdAt` in the browser timezone, "DD MMM YYYY" |
  | `MOVEMENT TIME` | "HH:mm:ss" |
  | `CREATED BY` | `CreatedByAccount?.fullName \|\| "—"` |
  | `TYPE` | `typeBadge(movementType)` |
  | `QTY BEFORE` | right-aligned |
  | `QTY IN` | right-aligned. IN → primary "+{qty}", else "—" |
  | `QTY OUT` | right-aligned. OUT → destructive "-{qty}", else "—" |
  | `QTY AFTER` | right-aligned |
  | `REFERENCE` | if `refType === "PRODUCTION_PLANNING"` and `auth.has("inventory.production_planning.read")`, a primary link `refCode` to `#/inventories/production-planning/{refId}`. Otherwise plain `break-all` text |

## Data (mock API)

Source calls:
- `queries.stockManagement.list({ page, pageSize, search, lowStockOnly })` → `GET /v1/items` (`queries/stock-management.ts:6-23`).
- `queries.stockManagement.detail(id)` → `GET /v1/items/:id`.
- `lookupPlanningInventoryBundle(code)` → `GET /v1/inventory-bundles/lookup?code=` (`queries/planning-inventory.ts:34-36`).
- `stockIn/OutPlanningInventoryBundles({ bundleIds })` → `POST /v1/inventory-movements/stock-in|stock-out` (`hooks/use-planning-inventory-mutations.ts:43-71`).
- `useInventoryMovementHistory({ itemId, page, pageSize, search, createdAt, timezone })` → `GET /v1/inventory-movements` (`hooks/use-planning-inventory-queries.ts:24-30`).

`js/api/stock.js` (key `stock`, owned by WP-5, shared with `stock-management.md`):
- `items({ page, pageSize, search, lowStockOnly })` → `{ data, meta }`. `search` is a substring match on `itemCode`. `lowStockOnly` keeps `stockPcs < 10` (backend `ListItemsUseCase.ts:47-61`, `ITEM_LOW_STOCK_THRESHOLD=10`).
- `item(id)` → the item, or `fail("Item not found")`.
- `lookupBundle(code)` → the bundle in lookup shape, or `fail("Bundle not found")`.
- `submitMovement(direction, bundleIds)` → `{ total, successCount, failedCount, results: [{ bundleId, status: "SUCCESS" } | { bundleId, status: "FAILED", reason, reasonMessage }] }`, with results in input order. For each bundle: re-check eligibility. If it is eligible, flip its status (IN → `IN_STOCK`, OUT → `STOCK_OUT`), add/subtract `piecesCount` on the item's `stockPcs`, and push an inventory-movement row. If not, return FAILED with reason `INVALID_STATUS` and a message like "Bundle is not eligible for Stock In.". Return OUT `INSUFFICIENT_STOCK` when `stockPcs < piecesCount`. To test the unknown path, a bundle code containing `TIMEOUT` makes the call reject with `Object.assign(new Error("…"), { unknown: true })`.
- `inventoryMovements({ itemId, page, pageSize, search, createdAt, timezone })` → `{ count, records, page, pageSize, pageNum }`. Return this backend shape and let the page map it to `dataTable` meta. `search` starting with `MV-` is a prefix match on `movementCode`, otherwise a substring match on `refCode` (backend `ListInventoryMovementsUseCase.ts:43-52`). `createdAt` matches the local date of the row in `timezone`. Sort `createdAt` desc.

`js/mock/stock.js`:
- `items` (24 rows): `{ id: uuid, ProductMasterId, itemCode: "PS10064076003000W30"-style, lengthMm, stockPcs, totalAreaM2: number|null, createdAt, updatedAt, ProductMaster: { id, category: "PANEL"|"ACCESSORY", name, unitOfMeasure, displaySpecification, widthMm, unitWeightKg } }`. At least 6 rows with `stockPcs < 10` (including 0) and 3 accessories with `totalAreaM2: null`.
- `bundles` (≈40 rows, one superset shape used by both the planning lookup and the legacy `qr/bundle` lookup): `{ id: uuid, bundleCode: "BATCH-26020001-B0001", QrBatchId, piecesCount, status: QR_GENERATED|IN_STOCK|STOCK_OUT|INVALID, bcProdOrderNo: string|null, Item: { id, itemCode, lengthMm }, ProductMaster: { id, category, code, name, displaySpecification, unitOfMeasure }, ProductionPlanning: { id, code: "PP-2604-0001", status: "PROCESSED" }, Lane: { id, laneCode: "L01" }, Batch: { id, batchCode, ProjectId: string|null, bcProdOrderNo, bcProdOrderLineNo } }`. Cover every status, at least 2 items and 2 plannings, and one code containing `TIMEOUT`.
- `inventoryMovements` (≥ 15 rows for the first item, so it has 2 pages): `{ id: number, movementCode: "MV-2604-00001", ItemId, movementType: "IN"|"OUT", qty, qtyBefore, qtyAfter, refType: "PRODUCTION_PLANNING", refId, refCode: "PP-2604-0001", createdAt: ISO, CreatedByAccount: { id, fullName } | null }`. Include one row with a null actor, and rows on two different dates.

## Business logic to port (`js/pages/inventories/stock-logic.js`)

- `normalizeCode(input)` (`planning-inventory-movement-modal.tsx:20-31`). Accept a raw code or a QR URL/query payload. Throw "Enter one bundle code at a time." on newlines, "Scan a bundle QR code or enter its bundle code." if `code` is not exactly one param or `type` is not `bundle`, and "Enter one valid bundle code of up to 52 characters." Port it verbatim. Add a `console.assert` for `"https://x/?type=bundle&code=B1"` → `"B1"`.
- `summarize(bundles)` grouped by planning+item (`:150-155`).
- `isStockReportTimezone`, `getStockReportPaginationError`, `isDateOnly` (`app/lib/stock-report.ts:7-40`). The date check without dayjs is `/^\d{4}-\d{2}-\d{2}$/` plus a round-trip through `new Date(v + "T00:00:00Z").toISOString().slice(0,10) === v`.
- Date/time in a timezone: `Intl.DateTimeFormat("en-GB", { timeZone, day: "2-digit", month: "short", year: "numeric" })` gives "DD MMM YYYY". Use `lib/format.js` if WP-0 provides a tz-aware formatter.
- `typeBadge(type)` (`components/display-type-status.tsx`): IN = green tint (`--chart-2`), OUT = blue tint (`--chart-1`), anything else = secondary badge with the raw text. Always show the text.
- `scan-input.js`: replaces `@yudiel/react-qr-scanner` `Scanner` and `app/lib/qr-scanner.tsx`.
  - **Keyboard wedge** (`lib/qr-scanner.tsx:8-46`): a `window` keydown listener buffers single-char keys and resets after 300 ms idle. On Enter with a non-empty buffer, it calls `onScan(buffer)`. Return a cleanup and call it when the modal closes.
  - **Camera** (optional): a "Use camera" toggle. Lazy-load `html5-qrcode@2.3.8` from jsDelivr (per PLAN.md). Ask for the environment camera at 250 px with a 2000 ms scan delay. Pause it while a lookup is pending. On error, call `onCameraError` (the new modal shows "Camera unavailable. You can enter the code above."). Stop the camera in cleanup.
  - API: `scanInput(el, { placeholder, onSubmit(value), onScan(raw), ignoreWhenTyping })` → `{ setError(msg), setBusy(bool), clear(), destroy() }`.

## Basecoat mapping notes

- AntD `Dropdown` "Create" → `.dropdown-menu > button + [data-popover] > [role=menu]` with `[role=menuitem]` buttons and a `<hr role="separator">`.
- `Input.Search` with `enterButton="Scan"` → a flex group of `input` + `.btn` "Scan". Enter in the input submits.
- Modal close-blocking while posting → ignore `cancel` on the `dialog` (`e.preventDefault()`) and disable the buttons.
- In-modal table pagination (10 per page) → a local `page` variable and the `dataTable` Prev/Next, handled inside the modal.

## Acceptance checklist

- [ ] Without stock_in, the "Stock In" menu item is hidden. Without stock_out, "Stock Out" is hidden. Without both, "Create" is hidden.
- [ ] "Production Plan Report" shows only for INTERNAL users with `inventory.production_plan_report.read`.
- [ ] Search debounces into `?search=` and resets `page`. "Low Stock Only" toggles `?lowStockOnly=true` and filters to stock < 10. Reload keeps both.
- [ ] "See History" links to `/inventories/inventory-management/:id`, and is hidden without `inventory.stock_movement.read`.
- [ ] Forcing `api.stock.items` to fail shows "Unable to load current stock…" and "Refresh list" retries.
- [ ] Stock In: a QR_GENERATED bundle is added. Scanning it again shows "This bundle has already been scanned". An IN_STOCK bundle shows "Bundle … is not eligible for Stock In.". A bad `?type=order&code=x` payload shows the QR error.
- [ ] The Summary step groups by planning+item. Back returns to scan with the list kept.
- [ ] Confirm opens the receipt with the right state (success / partial / failed). CURRENT STOCK on the list updates after Done.
- [ ] A `TIMEOUT` code shows the unconfirmed warning and the Refresh Bundle Status / Close footer.
- [ ] Detail: `/inventories/inventory-management/not-a-uuid` shows "Invalid Item ID." with no fetch. `?search=` longer than 150 chars shows its message.
- [ ] Detail: QTY IN/OUT signs and colors are right. REFERENCE links to production planning only with that permission.

## Out of scope / deviations / open questions

- The camera library differs (html5-qrcode instead of `@yudiel/react-qr-scanner`). Manual entry and the keyboard wedge are the primary paths.
- The React Router `useBlocker` navigation block while posting → `beforeunload` only. Hash navigation during the ~250 ms mock post is not blocked (accepted).
- The source's cache-invalidation fan-out (`use-planning-inventory-mutations.ts:28-40`) → just call `load()` again on the current page.
- The list `#` column ignores the page offset (source quirk, kept). Ask the owner whether to fix it.
- Source simple pagination and quick jumper are implemented; page-size chooser appears above 50 rows.


## Execution status — 2026-11-30

Implemented stock list/history and the shared scanner, normalization, movement grouping and result receipt. Stock In/Out updates bundle status and item balances; repeated status, insufficient balance and unknown-outcome review are covered by the API regression script. Camera is optional and omitted; manual entry and keyboard scanners are supported.

- **Executed / PASS:** JavaScript syntax checks and dynamic imports for all 13 inventory routes.
- **Executed / PASS:** `node scripts/inventory-check.mjs` — pure allocation/QR/item-code/date logic, stock balances/history, adjustment mutations, Broken Product validation, planning Draft/Process/version behavior, report conflict/validation and Monitor quantity consistency.
- **NOT RUN:** browser interaction, console, 390px layout and dark-mode visual acceptance. Host sandbox blocks Chrome/Chromium process startup; no browser PASS is implied. The acceptance checklist above remains the browser QA handoff.


### Source parity correction pass — 2026-11-30

Initial item balances now include every seeded IN_STOCK bundle, and current area follows stock mutations. Movement Item List paginates at ten rows; pending lookup locks Summary. Closing a modal prevents late reads from recreating scanner listeners. History timestamps and bundle eligibility retain source behavior. See [verification](../../testing/wp5-wp6-checks.md); browser QA remains NOT RUN.


## Requirement changes — 2026-12-05

From [workflow/requirement.md](../../../workflow/requirement.md). Tick `[x]` with the date when done; never delete a task, strike it (`~~…~~`) and say why. Log in [requirement-changes.md](../requirement-changes.md). Line numbers are from 2026-12-05.

### INV-01 Scan in = stock in — Verify / Change

- [x] **INV-01.1** (2026-12-06, mock) Scanning a printed QR adds its quantity to live stock.
  Where: `scan-input.js`, `js/api/stock.js`. Done when: stock goes up by the bundle quantity.
- [x] **INV-01.2** (2026-12-06, mock) Scanning the same QR twice is rejected *(proposed)*; an unknown or cancelled QR shows an error and
  changes nothing. Done when: both cases show an error.
- [x] **INV-01.3** (2026-12-06, mock) Movement history shows an **Undo** for a wrong scan.
  Where: `inventory-management-detail.js`, `js/api/stock.js` (add `undoMovement`). Done when: undo reverses stock
  and adds a history entry.
- [x] **INV-01.4** (2026-12-06, mock) A stock in whose BC production entry failed shows **Retry BC posting**.
  Where: same files (add a mock failed entry and `retryBcProductionEntry`). Done when: retry flips it to posted.

### INV-02 Bundle quantity differs from QR — Gap

- [ ] ~~**INV-02.1** "Adjust quantity" action on a bundle (lower only, never above planned).
  Where: `inventory-movement-modal.js` or `adjustment-add-modal.js`. Done when: 6 → 5 is allowed, 6 → 7 is not.~~
  Struck 2026-12-06: client feedback allows extra pieces; replaced by INV-02.6.
- [x] **INV-02.2** (2026-12-06, mock) Reason required; history entry with who, when, from, to, reason *(proposed)*.
  Done when: no reason → blocked; history shows the entry.
- [x] **INV-02.3** (2026-12-06, mock) The shortfall goes back to the SO line as quantity to plan.
  Where: `js/api/stock.js` → `js/api/sales-order-planning-monitors.js`. Done when: the SO line shows 1 piece open
  again in the monitor.
- [x] **INV-02.4** (2026-12-06, mock) Only users with the adjust permission see the action. Done when: hidden without it.
- [x] **INV-02.5** (2026-12-09, mock) ~~Blocked (Q5)~~ **Decided 2026-12-05:** both app and web share one quantity-change path (`js/api/stock-bundle-quantity.js`); live backend remains under B13.

### INV-05 DO → picking list → scan out — Verify

- [x] **INV-05.1** (2026-12-06, mock) Scan out reduces live stock by the bundle quantity.
  Where: `inventory-movement-modal.js`, `js/api/stock.js`. Done when: stock goes down.
- [x] **INV-05.2** (2026-12-06, mock) A bundle never stocked in, or already stocked out, is rejected *(proposed)*.
- [ ] ~~**INV-05.3** Manual stock out (no scan) needs a reason and shows in history *(proposed)*.~~ Struck 2026-12-10: unconfirmed proposal, outside prototype scope.
- [ ] ~~**INV-05.4** ~~Blocked (Q6)~~ **Decided 2026-12-05:** DO / picking list from BC; not in the mockup.~~ Struck 2026-12-10: BC DO not in mockup, outside prototype scope.

## Requirement changes — 2026-12-05 (SYNC: web ↔ mobile)

From [workflow/requirement.md §3.2](../../../workflow/requirement.md#32-target-journey-and-web--mobile-sync-sync).
The meeting's journey: the planner plans once on the web, the packer scans **the same QR** in the mobile app. The
mobile mock is `mobile/` (mirrors `../inventory-scanner`); plan only, code later. Tick `[x]` with the date when done;
never delete a task. Log in [requirement-changes.md](../requirement-changes.md).

### SYNC-02 App scans plan QR for stock in and out — Change

- [x] **SYNC-02.1** (2026-12-09, mock) Mobile Stock In / Stock Out look up and submit through the web stock API (`js/api/stock.js` → `mobile/data.js`). Verified in Journey 1.5, 1.7, and `--chain`.
- [x] **SYNC-02.2** (2026-12-09, mock) Old QR-batch labels still scan (Q12 decided 2026-12-05: yes; `mobile/data.js` accepts non-plan QR batches in `js/mock/stock.js`).
- [x] **SYNC-02.3** (2026-12-09, mock) Scan screens, drafts, review and receipt stay as they are `[1:47:13]`. Verified in Journey 1.5, 1.7, 1.18–1.23.

### SYNC-05 Bundle quantity change at scan — Gap

- [x] **SYNC-05.1** (2026-12-06, mock) In mobile Stock In review, a user with the adjust permission can lower a bundle's pieces (6 → 5)
  with a reason; stock records 5. Where: `mobile/screens/review.js`, `mobile/data.js`; same API as INV-02.1
  (`js/api/stock.js`). Done when: ~~6 → 7 blocked,~~ (2026-12-06: up allowed, see INV-02.6) no reason blocked.
- [x] **SYNC-05.2** (2026-12-06, mock) The shortfall returns to the SO line (INV-02.3) and the change shows in web movement history.
  Done when: the monitor shows 1 piece open; the web history row says who, from, to, reason.
- [x] **SYNC-05.3** (2026-12-09, mock) ~~Blocked (Q5)~~ **Decided 2026-12-05:** both app and web use one shared API (`js/api/stock.js`).
- [x] **SYNC-05.4** (2026-12-07, mock) Mobile Review Stock In shows Planned pieces and editable Packed pieces on the same bundle card. Require a reason when the packed count changes, validate the product's bundle limit, and preserve the entered count and reason in the scan draft when returning to the scanner.

### SYNC-07 Stock out against a DO — Gap, decision open

- [x] **SYNC-07.1** (2026-12-09, mock) Mobile Stock Out on plan bundles goes through SYNC-02.1 and lowers web live stock and the plan's Stock Out progress. Verified in Journey 1.7, 1.25–1.26, and `--chain`.
- [x] **SYNC-07.2** (2026-12-09, mock) ~~Blocked (Q6, Q25)~~ **Decided 2026-12-05:** DO from BC; app scans out without a DO for the milestone.

### SYNC-08 One live stock and one history — Change

- [x] **SYNC-08.1** Mock only: web (`/`) and mobile (`/mobile/`) are separate pages with in-memory mocks, so a scan
  in one never reaches the other. Persist bundle status, pieces and movements in one `localStorage` store read by
  both (`js/mock/stock.js`, `js/api/stock.js`, `mobile/data.js`), with a reset action. Mark it `// Mock only:`.
  Done when: scan in on the phone frame, reload the web Stock Management → stock and history show it.
- [x] **SYNC-08.2** (2026-12-09, mock) Movement history shows the source (plan / QR batch / adjustment) and the scanning user from the app (`inventory-management-detail.js`; verified in Journey 1.25–1.26 and `--chain`).
- [x] **SYNC-08.3** (2026-12-09, mock) Plan progress numbers (planned, stocked in, stocked out, invalid) match across Production Plan Report, mobile Planning, and Stock Management (verified in `scripts/journeys-check.mjs --chain` and `scripts/journey-1-acceptance-check.mjs`).
- [x] **SYNC-08.4** (2026-12-11) Add personal Stock In / Stock Out History in mobile using the shared movement records.
  Each entry shows movement type, panel description, length, posted quantity in pcs, and transaction date and time.
  Done when: complete a Stock In and a Stock Out, confirm both entries match the recorded quantities after reload,
  and sign in as another worker to verify that each worker sees their own transactions.
  Verified 2026-12-11 in `scripts/mobile-acceptance-check.mjs`: Admin's Stock In (4 pcs) and Stock Out (3 pcs) rows
  survive reload; a second account in the same profile sees none of them; a failed duplicate scan adds no row.
- [x] **SYNC-08.5** (added 2026-12-11, user request; prototype 2026-12-11) Mobile Stock History date filter: Today (default), Yesterday,
  Last 7 days, All, and a From–To range, with the transaction count and Stock In / Stock Out pieces for the chosen
  dates. Designed in Penpot (board 11); implemented in `mobile/screens/stock-history.js` with the range applied in
  `listStockHistory` (`mobile/data.js`) and kept in the hash query like Planning.
  Done when: a movement from yesterday is hidden under Today and shown under Yesterday and Last 7 days.
  Verified 2026-12-11 in `scripts/mobile-acceptance-check.mjs` (yesterday-dated movement): Today hides it, Yesterday shows
  1 transaction, Last 7 days shows it with today's rows; the summary line counts transactions and pieces.
- [x] **SYNC-08.6** (added 2026-12-11, user request; prototype 2026-12-11) Mobile Home **Recent activity**: the signed-in worker's last 3
  Stock In / Stock Out entries (type, length, panel description, date and time, pcs) with a link to Stock History.
  Designed in Penpot (board 02); implemented in `mobile/screens/home.js` (full-width Stock In / Stock Out tiles above it).
  Done when: after one Stock In the entry appears on Home and matches the first row of Stock History.
  Verified 2026-12-11 in `scripts/mobile-acceptance-check.mjs`: Home lists 2 own entries, the first equals Stock History
  row 0 (type, pcs, panel description); the empty state reuses the Stock History wording.

### Client feedback 2026-12-06 (`workflow/feedback/client#1.md` 11:54)

- [x] **INV-02.6** (2026-12-06, mock) **Decided 2026-12-06 (client feedback):** "Adjust quantity" on a bundle, **down or up** (6 → 5, 6 → 7), reason required,
  up to the product's `maxPcsPerBundle` (decided 2026-12-06); extra adds stock only, SO unchanged. Where: `inventory-movement-modal.js` or
  `adjustment-add-modal.js`, `js/api/stock.js`; app in SYNC-05.1. Done when: 6 → 5 and 6 → 7 allowed, 0 and above the
  max blocked; under returns pieces to the SO (INV-02.3), extra adds stock only.
- [x] **INV-01.5** (2026-12-06, mock) Stock-in screens (web scan modal, mobile Stock In) show the bundle's **packing instruction**
  (Standard / Special) from the plan, so the packer bundles accordingly. Where: `scan-input.js`,
  `mobile/screens/scanner.js`. Needs PRD-08.17.

## Requirement changes — 2026-12-23

Web Stock In follows the mobile scan → review → receipt flow
(`project-management/wbs/joegreen-web-stock-in-adjustment-multi-worker.md`, S1–S8). From
[workflow/requirement.md](../../../workflow/requirement.md). Camera / torch is not built on web: the web keeps the
keyboard scanner and manual input. Log in [requirement-changes.md](../requirement-changes.md).

### INV-01 Scan in = stock in — Change

- [x] **INV-01.6** (2026-12-23, prototype) Scan list: newest first, **Clear All** with confirmation, Remove with
  confirmation, bundle total and pieces. A rejected scan names the current status and which statuses are accepted; a
  bundle in a validated lane is rejected at scan. Where: `inventory-movement-modal.js`. Done when: two bundles scan
  in, Clear All empties after confirmation, a wrong-status scan shows the status and the eligible list.
- [x] **INV-01.7** (2026-12-23, prototype) **Draft** of the Stock In scan list survives closing the modal and is
  cleared after a confirmed submit or Clear All; an `unknown` submit keeps it. Signing out removes all `jg-web-draft-*`
  keys. Where: `js/lib/scan-draft.js`, `js/auth.js`, `inventory-movement-modal.js`. Done when: close and reopen the
  modal restores the list; a confirmed submit leaves no draft. Stock Out has no draft.
- [x] **INV-01.8** (2026-12-23, prototype) **BC order rule in the shared API:** a bundle with no BC production order
  and not produced by an adjustment fails Stock In as `BC_MAPPING_INCOMPLETE` ("This bundle is missing production
  data. Please contact the admin."). Applies to web and mobile, including bundles built on mobile; the local check in
  `mobile/data.js` is removed. Where: `js/api/stock.js` `submitMovement` (direction IN). Done when: the same bundle
  fails with the same code and message from web and mobile (evidence `tahap2/s8-parity.log`).
- [x] **INV-01.9** (2026-12-23, prototype) Receipt shows **Total**, **Completed**, **Failed** and each bundle's pieces;
  failed rows keep the API reason. Where: `inventory-movement-modal.js`, `stock-logic.js`. Done when: a partial
  receipt shows the three totals and the pieces of each row.

### INV-02 Bundle quantity differs from QR — Change

- [x] **INV-02.7** (2026-12-23, prototype) Stock In review shows **Total Bundles**, **Total Planned**, **Total Packed**
  and a summary ~~per item + BC order + line~~ (2026-12-29: per item + planning, INV-02.9) with the packing instruction. Where: `stock-logic.js` `summarize`,
  `inventory-movement-modal.js`, `bundle-quantity-editor.js` (planned vs packed display; the mobile editor is
  unchanged). Done when: ~~two bundles on different BC orders/lines make two summary rows~~ (2026-12-29: only without a planning).
- [x] **INV-02.8** (2026-12-23, prototype) **Confirm Stock In stays locked** while a changed packed count is over the
  product's `maxPcsPerBundle` ("Packed pieces must be within the product maximum. Lower the packed count."), is not a
  whole number of at least 1 ("Enter a whole number of packed pieces for every adjusted bundle.") or its reason is blank
  ("Enter a reason for changing the bundle quantity."). The lock covers every page of the list. Message in the modal (`data-tour="stock-in-reason-error"`).
  Where: `inventory-movement-modal.js` `validity` / `refreshValidity`. Done when: journey 1.26 blocks Stock In with a
  blank reason. Journey 1.26 now ends on this lock instead of a failed receipt.
  2026-12-29: the maximum no longer applies to Extra bundles (INV-02.10).

### SYNC-05 Bundle quantity change at scan — Change

- [x] **SYNC-05.5** (2026-12-23, prototype) Web Review Stock In matches mobile: planned vs packed per bundle, the
  maximum and required reason, and the locked Confirm (INV-02.7, INV-02.8). Done when: the same 6 → 5 change with a
  reason works on web and mobile.

## Requirement changes — 2026-12-29

### INV-02 Bundle quantity differs from QR — Change

- [x] **INV-02.9** (2026-12-29, prototype) Stock In Summary groups per **item + planning** on web and mobile; bundles
  without a planning keep item + BC order + line. The web column is **PLANNING / BC ORDER**; mobile adds a **Planning**
  line and lists the BC orders of the row. Different packing instructions in one row are listed together. Where:
  `stock-logic.js` `summaryKey` / `summarize`, `inventory-movement-modal.js`, `mobile/screens/review.js` `groups`,
  `mobile/data.js` (`planCode`). Done when: two plannings of one item make two rows, two lanes of one planning make one.
- [x] **INV-02.10** (2026-12-29, prototype) An **Extra** bundle has no product maximum at Stock In: any whole number of
  at least 1, with a reason and the permission; 0 pieces return to an SO. No maximum text or input limit is shown.
  Other bundles keep the maximum, and a missing maximum stays an error for them. Where:
  `js/api/stock-bundle-quantity.js`. Planning already put an Extra source in one bundle, so nothing changed there.
  Done when: 9 → 8 and 9 → 10 work with a maximum of 6 on web and mobile, and a regular 7 of 6 is rejected.

## Requirement changes — 2026-12-28

### Stock In reconciliation implementation plan

**HTML web and mobile prototypes · core logic verified · browser QA pending.**
[Internal review, 14:21–27:25](../../../journal/2026-12-28.md) ·
[INV-02 and INV-03](../../../workflow/requirement.md#inv-02-bundle-quantity-differs-from-qr--change--gap).
Use the existing movement, SO line and lane validation records. Keep the original processed plan intact.
Production API, BC posting and native app changes require separate delivery.

| Order | Work | Exit condition |
|---|---|---|
| 1 · P0 | Capture CO032 and add regression assertions below in scripts/inventory-check.mjs | Demonstrate where the report and monitor diverge before changing calculations |
| 2 · P0 | [Report and validation](../inventory-planning/production-plan-report.md#requirement-changes--2026-12-28) and [SO allocations](../inventory-planning/sales-order-planning-monitor.md#requirement-changes--2026-12-28) | One calculation per PO line, one SO update per event |
| 3 · P1 | Stock In Summary and movement history below | Same preview and receipt on web and mobile |
| 4 · P1 | [Adjustment entry points](adjustment.md#requirement-changes--2026-12-28) and navigation | No lost drafts or broken links |
| 5 | Run regression matrix and record evidence | Cross-screen totals agree before and after validation and replanning |

#### Acceptance case from the meeting

- [x] (2026-12-28) Locate 16 Dec 2026, DAY, M1, CO032. Record planning ID, SO line, PO, lane, bundle IDs and prior movements. Isolate the 40 PCS allocation from other orders on the lane. Verify against source data before reuse. If absent, use an existing equivalent fixture and record its actual numbers.
- [x] (2026-12-28) Reconcile the following checkpoints in PCS. The 6 is the cumulative shortage across affected receipts. One change from 6 to 3 contributes only 3. Assume no other allocations, returns or surplus.

| Checkpoint | Initial | Received | Custom return | Pending | Lane return | Total returned | Current allocation | SO open |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Before scans | 40 | 0 | 0 | 40 | 0 | 0 | 40 | 0 |
| After receipts | 40 | 16 | 6 | 18 | 0 | 6 | 34 | 6 |
| After Validate Lane | 40 | 16 | 6 | 0 | 18 | 24 | 16 | 24 |
| After processing a new plan for 24 | 40 | 16 | 6 | 0 | 18 | 24 | 16 | 0 |

The last row retains the original allocation. The new allocation adds 24 to the SO line, bringing its total planned quantity to 40. Check inventory by movement delta, excluding unrelated opening stock.

#### Stock In Summary and history

- [x] (2026-12-28) Share preview rules from js/api/stock-bundle-quantity.js between js/pages/inventories/inventory-movement-modal.js and mobile/screens/review.js. Show Full or Custom, label PCS, actual, reason, inventory delta and SO return per bundle. Enforce existing permission, eligible status and product maximum again at submit. Preserve the same QR.
- [x] (2026-12-28) In js/api/stock.js apply changes only to successful receipts. Cancel, invalid edits and failed rows leave stock and SO unchanged. Retry failed rows only. Show actual and returned PCS in receipts and link movement history to bundle, actor, time, reason and before/after quantities.
- [x] (2026-12-28, scripts/stock-undo-check.mjs) Verify js/api/stock-movement-actions.js reverses an eligible edit once. Reject undo after lane lock or when the released quantity is already committed elsewhere. Stock Out must preserve receipt history.

#### Regression and handoff

- [ ] Test 6 → 3, permitted 6 → 7 (stock +7, SO return 0), missing reason, over maximum, no permission, duplicate scan, stale draft after validation, partial failure, undo and BC retry without duplicate stock. Cover a shared lane, a split SO line, stock-only sources and all scanned with shortage.
- [ ] Extend inventory-check.mjs and inventory-render-check.mjs, then web-stock-in-adjustment-check.mjs against the local prototype. Repeat on mobile. Capture identifiers, before/after screens and movement deltas. Run module and smoke checks. Record failures separately from pending decisions.
- [ ] Before production rollout, verify transaction boundaries for concurrent scans, validation and replanning, duplicate-submit protection, BC retry and web/mobile response parity against the real API. Mock checks cannot establish these guarantees.

**Executed 2026-12-28** — [C032 regression](../../../scripts/stock-in-reconciliation-check.mjs) passed for PP-20261213-005. The actual line includes a further 15 PCS on NIGHT. After replanning, the SO line total is 55 PCS and remaining is zero. See the [journal](../../../journal/2026-12-28.md) for QA limits.
