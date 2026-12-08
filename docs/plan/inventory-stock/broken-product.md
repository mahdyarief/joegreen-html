# Broken Product

> **Owner decision 2026-11-30: wire this page to mock data** (do not port it as a dead prototype). Where the sections below say "no effect", "not wired", "no options", "static" or "no validation", the rules in **Owner decision: mock wiring** at the end of this doc win.

| | |
|---|---|
| Menu path | `/inventories/broken-product`. **Route only: it is not in the sidebar** (`js/menu.js` has no entry). Reachable only by typing the URL |
| Visible to | INTERNAL (dashboard layout) |
| Permission | none. The source route has no `withPermission` (`_index/route.tsx:51`). Register it with no `permission` |
| Work package | WP-5 |
| Depends on | WP-0 `modal.js`, `upload.js` (or a plain `input type=file`) |
| Size | 510 source LOC. Complexity Low (static prototype, no backend) |
| Status | Implemented with mock API; browser NOT RUN |

**This page is a prototype.** The list reads a hard-coded dummy array in `app/queries/broken-product.ts`, and the modal shows static rows and only `console.log`s on submit. There is no backend endpoint. Port it as a static UI. Do not confuse it with WP-7 `/reports/broken-products`, which is a real report.

## Routes

| Hash path | Page file to create (`fe-html/js/pages/...`) | Source (`fe-feat-166/app/routes/...`) | Permission |
|---|---|---|---|
| `/inventories/broken-product` | `inventories/broken-product-list.js` | `_dashboard.inventories.broken-product._index/{route,broken-product-list,broken-product-list-filter}.tsx`, `hooks/useInventoriesBrokenProductSearchParams.tsx`, `partials/modal-broken-product.tsx` | — |

Add it to the `explicit` array in `routes.js`. Since there is no menu item, there is no placeholder to replace.

## Screens

### List `/inventories/broken-product`
- `document.title` "Broken Product | JOE Green". Title "Broken Product". Description "Track, report, and resolve broken products in stock." (Owner decision 2026-11-30: the source text "Track, manage, and process all orders in one place." is a copy bug; fixed. `route.tsx:17-24`).
- Header action: dark solid button with a plus icon, "Add Broken Product" (no permission check). It opens the modal.
- Filters (`broken-product-list-filter.tsx`), one row: search 14/24 width, status and dates 5/24 each, stacked on mobile.
  - Search input with a search icon, placeholder "Search Broken Product", clearable. Debounced 500 ms into `keyword`. The source does **not** reset `page`.
  - `select.select` with the options "All" (default, removes the param), "Approved", "Reported", "Replacement Issued", "Closed" → param `status`.
  - Date range: two `type=date` inputs with placeholders "Start date" / "End date". In the source they are **not wired** to the URL or the query (`:87-92`). Render them with no effect.
- Table (`broken-product-list.tsx:18-101`). The source columns have `sorter: true`, but sorting does nothing, so skip sort UI.

  | Title | Field | Render |
  |---|---|---|
  | (checkbox) | — | header and row checkboxes with no behavior |
  | `#` | — | `index + 1` |
  | `DATE` | `date` | raw string ("03-11-2025") |
  | `BATCH ID` | `batchId` | text |
  | `BUNDLE ID` | `bundleId` | text |
  | `ITEM CODE` | `itemCode` | small text (11 px → `text-xs`) |
  | `PRODUCT NAME` | `productName` | name `font-medium`, then `productCode` `text-xs` below |
  | `TOTAL PIECES` | `piecesPerBundle` | centered |
  | `BROKEN` | `totalBroken` | centered |
  | `STATUS` | `status` | badge (`components/display-status.tsx`): Approved = blue tint, Reported = neutral/secondary, others = gray secondary with the raw text |
  | `REPLACEMENT PO` | `replacementFile` | if set, a semibold underlined link with the file name to `#/inventories/broken-product/{id}`. That route does **not exist** in the source, so it would 404. Render it as plain underlined text, or keep the link and accept the placeholder. See questions. Else "-" |

- Pagination: the source shows a fixed pageSize 10 and does not write `page` to the URL. With 1 dummy row, use `dataTable` with `meta` from the api.
- Loading: the table skeleton (300 ms delay in the dummy).

### Broken Product Report modal (`partials/modal-broken-product.tsx`)
`openModal({ size: "lg" })` (900 px). Title "BROKEN PRODUCT REPORT" (bold, left).
- **scan step** (`:99-133`): heading "Item List" and an **empty** table with the columns `#`, `BUNDLE SERIAL`, `PRODUCT CODE`, `PRODUCT NAME`, `CATEGORY`, `PIECES`. Empty text: scan icon + "Please scan the QR code on the bundle". There is no scan input in the source. Below it, a full-width dark round button "CONFIRM" moves to the form step. The modal footer is empty on this step.
- **form step** (`:135-199`):
  - Heading "Scanned Item" and a table with one static row (`:31-41`): `1`, "Batch-A003-B001", "PX10064076004200W30", "JOE Green Wall Panel – Custom Solid (N)", CATEGORY badge "Panel", 5. The category badge uses `display-category-status.tsx`: PANEL blue tint, ACCESSORY neutral. The static value "Panel" is not an enum key, so it renders as the gray fallback with the text "Panel".
  - The text "Pieces in this bundle: 3" (static, as in the source).
  - Two columns:
    - "Broken Quantity": a minus button, a read-only centered input (91 px) with `qty` (starts at 1, min 0), and a primary plus button.
    - `.field` "Reason": a `select` with placeholder "Enter reason" and **no options** (as in the source).
  - `.field` "Remarks": a 4-row textarea with placeholder "Additional notes about the damage....".
  - "Attach File": a file input, max 1 file, not uploaded.
  - Footer: a full-width dark round button with a plus icon, "CONFIRM". It reads the values, logs `{ reason, remarks, attachment, brokenQuantity }` to the console like the source (`:59-63`), then closes and resets (step scan, qty 1). There is no validation, toast or API call.
- Closing resets the step, qty and form.

## Data (mock API)

Source calls: only `queries.brokenProduct.list({ keyword, page, limit, status })` (dummy, `app/queries/broken-product.ts:28-53`). `detail(id)` exists but no route uses it.

`js/api/broken-product.js` (key `brokenProduct`; the singular name avoids colliding with a WP-7 `brokenProducts` report module):
- `list({ keyword, status, page, pageSize })` → `{ data, meta }`. `keyword` is a case-insensitive substring match on `batchId`, `productCode`, `productName`. The source **ignores `status`** in filtering. Keep that, or filter. See questions.

`js/mock/broken-product.js`: the one dummy row from the source, verbatim: `{ id: "1", date: "03-11-2025", batchId: "Batch-A003", bundleId: "B003", itemCode: "PX10064076004200W30", productCode: "100 x 64 x 7 x 600 mm (W30)", productName: "JOE Green Wall Panel - Custom Solid (N)", totalBroken: 50, piecesPerBundle: 5, replacementFile: "Replacement_1.pdf", status: "Approved" }`. Optionally add 2 to 3 rows with "Reported" / "Replacement Issued" / "Closed" to show the badges. With one row, the keyword filter can still be checked.

## Business logic to port

None. There is no third-party library.

## Basecoat mapping notes

- The stepper qty control → `.button-group` of `.btn[data-size=icon]` (minus), a read-only `input`, and `.btn` (plus).
- AntD `Upload` with `beforeUpload={() => false}` → `input type=file` with no upload (or WP-0 `upload.js`).

## Acceptance checklist

- [ ] `#/inventories/broken-product` renders for the admin, and no sidebar item is highlighted or added.
- [ ] Typing "a003" filters to the dummy row. Typing "zzz" shows the empty table. `?keyword=` survives a reload.
- [ ] The status select writes `?status=Approved`, and "All" removes it.
- [ ] The "Approved" badge is blue-tinted with its text.
- [ ] Add Broken Product → empty Item List → CONFIRM → the form shows the static row. Minus stops at 0. CONFIRM logs to the console and closes. Reopening starts at the scan step with qty 1.

## Out of scope / deviations / open questions

- Owner decision 2026-11-30: the page is wired to mock data (see the last section); the questions below are answered there.
- Open: the REPLACEMENT PO link targets a non-existent route. Should it be kept as a dead link, rendered as text, or dropped?
- Open: should the status filter actually filter (the source ignores it), and should the date range be wired?
- Open: is this page still needed, given it is route-only and WP-7 has `/reports/broken-products`? It is cheap to port, but confirm before spending time on polish.

## Owner decision: mock wiring (Owner decision 2026-11-30)

Overrides the prototype behavior above.

- **Mock** `js/mock/broken-product.js`: ~15 rows (2 pages), every status (`Reported`, `Approved`, `Replacement Issued`, `Closed`), dates spread over the last 3 months (store ISO `YYYY-MM-DD`, render `DD-MM-YYYY` like the source), some with `replacementFile: null`. Keep the source dummy row as row 1. Use bundle/item codes that exist in `mock` stock bundles from `inventory-management.md` (`api.stock`) so the scan step can resolve them.
- **API** `js/api/broken-product.js`:
  - `list({ keyword, status, dateFrom, dateTo, page, pageSize })` — `status` and the date range **do** filter; sorted by date desc.
  - `create({ bundleCode, brokenQuantity, reason, remarks, attachmentName })` → validates the bundle exists and `1 <= brokenQuantity <= piecesPerBundle`; pushes a `Reported` row dated today; returns it. Errors via `fail(message)`.
- **Filters**: status select filters; date range → `dateFrom`/`dateTo` query params (end ≥ start, else inline error "End date must be on or after start date."); changing any filter resets `page`.
- **Modal scan step**: add the shared `scan-input.js` (from `inventory-management.md`) with placeholder "Scan or enter bundle code". A resolved bundle fills the "Item List" table (one row); unknown code → error toast "Bundle not found". CONFIRM is disabled until a bundle is scanned.
- **Modal form step**: "Scanned Item" and "Pieces in this bundle: N" come from the scanned bundle. Quantity min 1, max = pieces. "Reason" options = the replacement-claim reasons (`app/lib/replacement-claim-reasons.ts`), required, message "Please select reason". Remarks optional. Attachment: keep file name only.
- **Submit**: `api.brokenProduct.create`; success toast "Broken Product Reported" / "The broken product has been reported."; close, reset, reload list. Error → toast "Unable to Report Broken Product" with the message.
- **REPLACEMENT PO** column: plain text (file name), no link — there is no detail route.
- Checklist additions: status and date filters change rows and survive reload; submit adds a `Reported` row on top; qty cannot exceed pieces; unknown bundle shows the toast.


## Execution status — 2026-11-30

Implemented the owner-approved mock-backed page: keyword/status/date filters, scan lookup, quantity/reason validation, attachment name and create/reload. No dead replacement-file route is created.

- **Executed / PASS:** JavaScript syntax checks and dynamic imports for all 13 inventory routes.
- **Executed / PASS:** `node scripts/inventory-check.mjs` — pure allocation/QR/item-code/date logic, stock balances/history, adjustment mutations, Broken Product validation, planning Draft/Process/version behavior, report conflict/validation and Monitor quantity consistency.
- **NOT RUN:** browser interaction, console, 390px layout and dark-mode visual acceptance. Host sandbox blocks Chrome/Chromium process startup; no browser PASS is implied. The acceptance checklist above remains the browser QA handoff.


### Source parity correction pass — 2026-11-30

Broken Quantity uses minus/read-only quantity/plus controls bounded to 1..bundle pieces under the owner override. Reason choices follow the scanned PANEL/ACCESSORY category, and Approved uses the source blue badge. Browser QA remains NOT RUN; API/renderer verification is described in [verification](../../testing/wp5-wp6-checks.md).


## Requirement changes — 2026-12-05

- [x] **MENU.5** (2026-12-05) Add Broken Product to **Inventory Management** in `js/menu.js` with a permission (reuse `inventory.repacking.read` until a dedicated code exists) and add it to the route in `js/routes.js` (no `permission` today). Done when: visible to admin; 403 without the permission.
- Broken flow tasks: INV-04.2 in [adjustment.md](adjustment.md#requirement-changes--2026-12-05).

## Desktop verification — 2026-12-08

Journey 2.3 scans a six-piece stock bundle and saves a report for three broken pieces. The list groups bundle
and batch identifiers in one cell and product details in another. Both **Total Pieces** and **Broken** are visible
at 1440 × 900 when the report appears with status **Reported**.
