# QR Generator (Legacy)

> **SKIPPED — Owner decision 2026-11-30: legacy menus are not ported.** The menu was removed from `js/menu.js`. Keep this doc only as a reference for pieces other docs reuse (source file paths, mock/PDF approach). Do not build its routes.

| | |
|---|---|
| Menu path | `/inventories/qr-generator` (sidebar group: Inventory) |
| Visible to | INTERNAL |
| Permission | `inventory.qr_batch.read` (route guard, list + detail); `/add` needs `inventory.qr_batch.create` |
| Work package | WP-6 |
| Depends on | WP-0 `modal.js`, `filter-bar.js` (search + select), `lib/format.js`; `status-badge.js` MAP extension; `api.products` dropdown (WP-1) |
| Size | ~1880 source LOC (qr-form.tsx 999, of which ~450 is a hidden BC section + commented code); complexity Medium |
| Status | SKIPPED by owner decision |

Note: the sidebar label is "QR Generator (Legacy)", but every page in this menu shows the title **"Production Planning"** / "Create Production Plan". Keep that copy. The menu reads and writes **QR batches**.

## Routes

| Hash path | Page file to create | Source (`fe-feat-166/app/routes/`) | Permission |
|---|---|---|---|
| `/inventories/qr-generator` | `js/pages/inventories/qr-generator-list.js` | `_dashboard.inventories.qr-generator._index/{route,qr-list,qr-list-filter}.tsx`, `hooks/useInventoriesQrGeneratorSearchParams.tsx` | `inventory.qr_batch.read` |
| `/inventories/qr-generator/add` | `js/pages/inventories/qr-generator-add.js` | `_dashboard.inventories.qr-generator.add/{route,qr-form}.tsx` | `inventory.qr_batch.create` |
| `/inventories/qr-generator/:id` | `js/pages/inventories/qr-generator-detail.js` | `_dashboard.inventories.qr-generator.$id._index/{route,detail-qr-bundles}.tsx` | `inventory.qr_batch.read` |

Put `/add` before `/:id` in `routes.js`. Shared helpers for this menu go in `js/pages/inventories/qr-generator-logic.js`.

## Screens

### List `/inventories/qr-generator`
- Title "Production Planning". Description "Manage production plans and bundle progress." `document.title` uses the same text (`_index/route.tsx:16-22`).
- Header action, only if `auth.has("inventory.qr_batch.create")`: dark solid button with a plus icon, **"Create Production Plan"**, navigates to `/inventories/qr-generator/add` (`route.tsx:26-36`). The legacy BC pull-sync button is hidden in the source. Do not port it.
- Filters (`qr-list-filter.tsx:25-49`), in a wrapping flex row:
  - Search input with a search icon. Placeholder and aria-label are both "Search production plans". Query param `search`, debounced 500 ms, clearable. Changing it sets `page=1`.
  - Select with aria-label "Stock In status", width `sm:w-56`. Query param `stockInStatus`. Options: `""` "All Stock In statuses" (default), `NOT_STARTED` "Not Started", `PARTIAL` "Partial", `FULL` "Full", `NOT_APPLICABLE` "N/A" (`app/lib/production-planning.ts:3-8`). Changing it sets `page=1`.
- URL validation (`hooks/useInventoriesQrGeneratorSearchParams.tsx:6-51`): `page` defaults to 1 and `pageSize` to 10. Both must be digit-only, with page ≥ 1 and pageSize 1–100. If `stockInStatus` is not in the list above, show the error alert **"Select a valid Stock In status."** with no retry button. If page or pageSize is invalid, show **"Enter a valid page and page size (1-100)."**. In both cases skip the fetch.
- Table columns (`qr-list.tsx:24-153`). Header text is exact:

  | Title | Field | Render |
  |---|---|---|
  | `#` | — | `(page-1)*pageSize + index + 1` |
  | `BATCH ID` | `batchCode` | `break-all` |
  | `ITEM CODE` | `Item.itemCode` | `break-all` |
  | `ITEM NAME` | `Item.ProductMaster.name` | name in `font-medium`, then `Item.ProductMaster.displaySpecification` in muted `text-xs` underneath |
  | `BC PRODUCTION ORDER` | `bcProdOrderNo` | `?? "-"` |
  | `BC PROD. LINE` | `bcProdOrderLineNo` | centered, `?? "-"` |
  | `BC STATUS` | `bcProductionOrderCreateStatusLabel` | centered badge. Status 1/2 = orange, 3 = green, 4 = red, else default (`app/lib/bc-production-order-create-status.ts:3-10`). No label shows "-" |
  | `STOCK IN` | `stockIn`, `validBundles` | `bundleMilestone()` (see below) |
  | `BUNDLES` | `totalBundles` | centered, `toLocaleString()`. If `invalidBundles > 0`, a second muted line "`{n} invalid`" |
  | `TOTAL PIECES` | `totalPieces` | centered, `toLocaleString()` |
  | `CREATED BY` | `CreatedByAccount.fullName` | `?? "-"`, `max-w-[180px] truncate`, with `title` set to the full value (replaces the Tooltip) |
  | `ACTION` | — | centered, outline icon button (pencil icon) with `title`/aria-label "View production plan". Navigates to `/inventories/qr-generator/:id` |

- `bundleMilestone(progress, validBundles)` (`app/components/bundle-milestone.tsx`): if either value is missing, show "-". Otherwise show a badge with `progress.statusLabel` (NOT_STARTED = default, PARTIAL = orange, FULL = green, NOT_APPLICABLE = default) and tabular text after it. For `NOT_APPLICABLE` the text is "0 valid bundles". Otherwise it is "`{bundles}/{validBundles} bundles`" with both numbers `toLocaleString()`. The detail page reuses this helper, so export it from `qr-generator-logic.js`.
- States: loading uses the table skeleton. Empty uses the table empty text **"No production plans found."**. A fetch error shows an error alert **"Unable to load production plans."** with a "Retry" button that calls `load()` again (`qr-list.tsx:155-168`). If the page is empty but `total > 0`, show an info alert **"No production plans on this page."** with a "Go to first page" button that sets `page=1` (`:172-183`).
- Pagination: `dataTable` Prev/Next sets `page`. The AntD simple pager with quick jumper and the "`a-b of total`" text map to the `dataTable` footer. That deviation is accepted.

### Add `/inventories/qr-generator/add`
- Title "Create Production Plan". Description "Create a production plan for a product batch." Back = `history.back()`. Breadcrumb: `INVENTORY` (`#/`) › `PRODUCTION PLANNING` (`#/inventories/qr-generator`) › `CREATE` (`add/route.tsx:56-80`).
- `SHOW_BUSINESS_CENTRAL_SECTION = false` (`qr-form.tsx:39`): **do not port** `SelectBcProductionOrderField` (`:157-355`) or the commented customer/project fields (`:494-562`, `:832-833`, `:960-980`). The "BC Actual Resource Code" select **is** shown, inside Bundle Details.
- Card **"Bundle Details"** (box icon), 2-column grid (`:789-835`):

  | Label | name | Input | Required | Validation message (exact) | Source / behavior |
  |---|---|---|---|---|---|
  | Product | `product` | searchable select | yes | AntD default: "Please enter Product". Use "Select Product" | `api.products.dropdown({ search, category: "PANEL", status: "PUBLISHED" })`, debounced 500 ms. Option label `` `${code} - ${name} - ${displaySpecification}` ``. Placeholder "Select Product". Selecting a product stores `productMaster` and sets Item Code = `generateItemCode(code, lengthMm)`. Clearing it resets `productMaster` and `itemCode` (`:439-492`) |
  | Length (mm) | `lengthMm` | number, `step`/`min`/`max` from the product | yes | "Input Length"; "Length must be a whole number"; "Length must be at least {min}"; "Length must be at most {max}"; "Length must increase by {step} from {min}" | Placeholder "Enter panel length". Disabled until a product is selected. Helper text below "`({min} - {max}, +{step})`" when a product is selected. `step` defaults to 50. On input, set Item Code = `generateItemCode(product.code, value)` (`:563-631`) |
  | Item Code | `itemCode` | disabled text | — | — | Helper "Enter valid length to generate item code" (`:793-803`) |
  | Product Dimension | `productMaster.displaySpecification` | disabled text, placeholder "N/A" | — | — | (`:804-809`) |
  | BC Production Due Date | `bcProdOrderDueDate` | `input type=date` | yes | "Select BC Production Due Date" | Default **yesterday** (`dayjs().subtract(1,"day")`, `:772`). Sent as `YYYY-MM-DD` |
  | BC Actual Resource Code | `actualResourceCode` | searchable select | yes | "Select BC Actual Resource Code" | `api.qrBatches.resourcesDropdown({ search, pageSize: 100 })`, debounced 500 ms. Option label `resource.label ?? resource.no`, value `resource.value ?? resource.no`. In the option list show `no` and, under it in muted text, `name ?? name2 ?? "-"`. Placeholder "Search resource code or name" (`:357-437`) |

- Card **"Bundle Configuration"** (settings icon). The header has a primary button with a plus icon, **"Add Row"**, which opens the modal (`:857-875`). There is 1 row at start, `{ qty: 1 }` (`:839`).
  - Each row: label "Bundle #{n}", a number input with placeholder "Pcs per bundle" and suffix "pcs", then a button group of two icon buttons. The copy button "Duplicate Row" validates the row and, if valid, appends a row with the same qty. The destructive trash button "Delete Row" removes the row. The list scrolls inside `max-h-[600px]` (`:879-951`).
  - Zero rows: empty state "No bundles yet. Click Add Row to add one." (`:877`). The form can still submit with 0 rows (the source has no min-rows rule).
  - Qty validation `getBundleQtyError` (`:63-75`): null → "Input pcs per Bundle". Not an integer, < 1, or > 65535 → "Pcs per bundle must be a whole number between 1 and 65535". Above the cap → "Maximum {maxPcsPerBundle} pcs per bundle for this product".
  - Cap (`:733-738`): `maxPcsPerBundle = product.maxPcsPerBundle`. The cap is **removed** (null) when the length is valid (`isValidPanelLength`, `:43-61`) and `< 500`. When the product, length or cap changes, re-validate every row (`:740-742`).
- Modal **"Add Bundle Row"**, OK "Add", Cancel "Cancel". Defaults `bundle: 1, qty: 1` (`:633-718`):
  - "Bundle Quantity" (`bundle`), number with suffix "bundle", placeholder "How many bundles?". Errors: "Input Bundle Quantity" and "Bundle quantity must be a positive whole number".
  - "Pcs per Bundle" (`qty`), number with suffix "pcs", placeholder "How many pcs per bundle?". Uses the same `getBundleQtyError` with the current cap.
  - "Add" appends `bundle` rows, each with `qty`, then closes and resets the modal. "Cancel" resets and closes.
- Submit button "Create Production Plan", right-aligned, `w-[262px]`, dark solid, shows a busy state (`:982-993`).
- Payload (`add/route.tsx:83-97`): `{ ProductMasterId, bundles: [{ index: i+1, qty }], lengthMm: Number, ProjectId: undefined, bcProdOrderDueDate: "YYYY-MM-DD", actualResourceCode }`.
- On success: toast success **"Production Plan Created Successfully"** / "The production plan has been created. Business Central sync will run when enabled.", then navigate to `/inventories/qr-generator`. On error: toast error **"Error Creating Production Plan"** / `err.message` or "Failed to create production plan. Please try again." (`:99-115`).

### Detail `/inventories/qr-generator/:id`
- Title = `batchCode`. `document.title` = "Production Plan: {batchCode}". Back = `history.back()`. Breadcrumb `INVENTORY` › `PRODUCTION PLANNING` › `{batchCode}` (`$id._index/route.tsx:63-149`).
- Header actions, both outline primary and both **disabled unless `exportStatus === "READY"`**:
  - **"Print"** (printer icon), needs `inventory.qr_batch.print`. Disabled tooltip (`title`) "Print QR Bundles is not ready". Fetches the PDF blob and prints it in a hidden iframe (`app/lib/pdf.ts`).
  - **"Download PDF"** (download icon), needs `inventory.qr_batch.download`. Disabled tooltip "Download PDF QR Bundles is not ready". Gets a URL and calls `window.open(url, "_blank")`.
  - Either one failing: toast error **"Failed"** / `err.message` or "Failed to download QR batch PDF." (`:89-94`, `:124-131`).
- Loading: skeleton. Error: alert **"Unable to load production plan."** + "Retry" (`:151-164`).
- Card **"Bundle Details"** (box icon), 2-column `dl` with label/value rows (`detail-qr-bundles.tsx:41-89`): BATCH ID `batchCode`; ITEM "`{Item.itemCode} - {Item.ProductMaster.name}`"; LENGTH (mm) `Item.lengthMm`; DIMENSIONS `Item.ProductMaster.displaySpecification`; TOTAL BUNDLES; TOTAL PIECES; VALID BUNDLES; INVALID BUNDLES (all `toLocaleString`); STOCK IN `bundleMilestone(stockIn, validBundles)`; STOCK OUT `bundleMilestone(stockOut, validBundles)`; CREATED BY `CreatedByAccount.fullName`; CREATED AT format `DD/MM/YYYY HH:mm:ss A` (the source uses a 24h hour with AM/PM; copy it as-is). Missing values show "-".
- Card **"Business Central"**, shown only if any of `BcReleasedProdOrderLineId`, `bcProductionOrderCreateStatus`, `bcActualResourceCode`, `bcProdOrderDueDate` or `bcProdOrderEntryNo` is set (`:31-37`, `:90-166`). Fields: BC CREATE STATUS (badge, same colors as the list), BC ENTRY NO. `bcProdOrderEntryNo`, BC DUE DATE (`YYYY-MM-DD`), BC LOCATION `bcProdOrderLocationCode`, BC PRODUCTION ORDER, BC PROD. LINE, BC ITEM NO. `bcItemNo`, BC UOM, BC 2ND UOM, BC DESCRIPTION `bcItemDescription`, BC ACTUAL RESOURCE CODE (`` `${code} - ${name}` `` if there is a name, else the code). BC ERROR `bcProductionOrderCreateError` spans both columns and only shows when present.
- Card **"Bundle QR Codes"** (scan icon), shown only if `auth.has("inventory.qr_bundle.read")`. Content scrolls inside `max-h-[650px]`. Error: alert "Unable to load bundle QR codes." + "Retry". Empty: `assets/empty.svg` + "No Data". Otherwise a 2-column grid (`lg`) of bundle cards (`app/components/generated-bundle-card.tsx`):
  - Left, 100 px wide: `File.url` image (alt = `bundleCode`). If there is no image, a muted box with a scan icon and "Pending".
  - Right: `bundleCode` (bold, break-all) and a status badge. `QR_GENERATED` = blue "QR Generated", `IN_STOCK` = lime "In Stock", `STOCK_OUT` = default "Stock Out", `INVALID` = default "Invalid", nothing = "Pending". Below that, `createdAt` as `DD MMM YYYY`, then at the bottom "PCS: {piecesCount}" (bold, uppercase).
  - This card is also used by Production Planning. If that doc builds it first, reuse it from its domain folder and do not duplicate it.

## Data (mock API)

- Source calls:
  - `queries.qrBatches.list({ page, pageSize, search, stockInStatus })` → `GET /v1/qr-batches`, response `data.{records,count}`.
  - `queries.qrBatches.detail(id)` → `GET /v1/qr-batches/:id`.
  - `queries.qrBundles.list({ qrBatchId })` → `GET /v1/qr-bundles`.
  - `apiClient.qrBatch.v1QrBatchesPost` (create).
  - `v1QrBatchesIdPrintPdfGet` (blob).
  - `v1QrBatchesIdDownloadPdfUrlGet({ id, download: "1" })` → `data.url`.
  - `queries.products.dropdown({ search, category: "PANEL", status: "PUBLISHED" })`.
  - `queries.bcIntegration.resourcesDropdown({ search, pageSize: 100 })`.
- `js/api/qr-batches.js` (key `qrBatches`, owned here):
  - `list({ page, pageSize, search, stockInStatus })` → `{ data, meta: { page, pageSize, total } }`. `search` is a case-insensitive LIKE on `batchCode`, `Item.itemCode` and `Item.ProductMaster.name`. Sort by `createdAt` desc (backend `ListQrBatchesUseCase.ts:64-105`). `stockInStatus` filters on `stockIn.status`.
  - `get(id)` → the detail record, or `fail("Production plan is unavailable.")`.
  - `bundles({ qrBatchId })` → `{ data, meta }` of bundle records.
  - `create(payload)`: validates that `ProductMasterId` and `lengthMm` are present. Creates a batch with `batchCode` like `QRB-YYYYMMDD-NNN` (assumed, see open questions), an `Item` whose `itemCode` comes from `generateItemCode`, `totalBundles = bundles.length`, `totalPieces = Σqty`, `validBundles = totalBundles`, `invalidBundles = 0`, `stockIn`/`stockOut` = `{ bundles: 0, status: "NOT_STARTED", statusLabel: "Not Started" }`, `exportStatus: "PENDING"` and `bcProductionOrderCreateStatus: 1` with label "Pending". It also creates bundles `{bundleCode: batchCode+"-B"+pad(i,3), piecesCount, status: "QR_GENERATED", File: null}`. Returns `{ id }`.
  - `printPdf(id)` / `downloadPdfUrl(id)` → fail unless `exportStatus === "READY"`. See Business logic for the mock output.
  - `resourcesDropdown({ search, pageSize })` → `[{ id, value, no, name, name2, label }]`.
- `js/mock/qr-batches.js`:
  - Batch shape, from `app/sdk/model/v1-qr-batches-id-get200-response-data.ts`: `id: string(uuid)`, `batchCode`, `ItemId`, `ProjectId: null`, `totalBundles`, `totalPieces`, `validBundles`, `invalidBundles`, `stockIn`/`stockOut: { bundles, status: NOT_STARTED|PARTIAL|FULL|NOT_APPLICABLE, statusLabel: "Not Started"|"Partial"|"Full"|"N/A" }`, `BcReleasedProdOrderLineId`, `bcProdOrderNo`, `bcProdOrderLineNo: number`, `bcItemNo`, `bcItemDescription`, `bcUom`, `bcUom2nd`, `bcActualResourceCode`, `bcActualResourceName`, `bcProductionOrderCreateStatus: 1|2|3|4|null`, `bcProductionOrderCreateStatusLabel: "Pending"|"Syncing"|"Synced"|"Failed"|null`, `bcProdOrderEntryNo`, `bcProdOrderDueDate: "YYYY-MM-DD"`, `bcProdOrderLocationCode`, `bcProductionOrderCreateError`, `exportStatus: PENDING|PROCESSING|READY|FAILED`, `createdAt` (ISO), `CreatedByAccount: { id, fullName }`, `Item: { id, itemCode, ProductMasterId, lengthMm, ProductMaster: { id, category: "PANEL", name, displaySpecification } }`.
  - Bundle shape: `{ id, bundleCode, QrBatchId, FileId, piecesCount, status: QR_GENERATED|IN_STOCK|STOCK_OUT|INVALID, createdAt, File: { url } | null }`.
  - Rows: **24 batches**, so that there are 3 pages of 10. Cover every stockIn status, every BC status including `null` (the BC card stays hidden for at least 2 batches), one batch with `bcProductionOrderCreateError`, at least 2 batches with `invalidBundles > 0`, and `exportStatus` both READY and non-READY. Give each batch 2–8 bundles with mixed statuses, including some with `File: null`. Add 6 resources.

## Business logic to port (`qr-generator-logic.js`)

- `generateItemCode(baseCode, length)` plus its constants (`app/lib/utils.ts:39-133`): standard lengths `[3000,3300,5200,6000]`, the PX/YX/ZX/XX/UX → S/C prefix swap, and the `XXXX` length slot at index 12. Port it verbatim. Check with one `console.assert` (e.g. a PX code at 3000 gives the PS prefix and the padded length). Check whether WP-1 (product) already ported it to `pages/master-data/` and reuse it if so.
- `isValidPanelLength`, `getBundleQtyError`, and the cap rule (`qr-form.tsx:43-75`, `:733-738`), with constants `MAX_BUNDLE_QTY=65535` and `MIN_CAPPED_LENGTH_MM=500`.
- `bcStatusVariant(status)` and `bundleMilestone(progress, validBundles)`.
- PDF/QR image: the backend renders both the QR PNGs and the PDF, and the frontend uses no QR or PDF library (`app/lib/pdf.ts` only prints a blob in an iframe). Mock replacement:
  - QR images: in the mock, set `File.url` to a data URL made by `qrcode-generator@1.4.4`. Load it lazily from `https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js` (UMD global `qrcode`) and call `qrcode(0,"M").addData(bundleCode).make().createDataURL(4)`. Alternatively, keep `File.url: null` and show "Pending". Pick one; do not add a PDF library.
  - Print: build an HTML string with the batch's QR cards in a hidden `iframe.srcdoc` and call `contentWindow.print()`. This is the same flow as `pdf.ts` without the blob.
  - Download PDF: open the same printable HTML in a new tab (`window.open` + `document.write`) so the user can save it as PDF. Note this deviation in the UI code with a `shortcut:` comment.

## Basecoat mapping notes

- `InputNumber` with `addonAfter="pcs"`/`"bundle"` → `.field` containing a flex input group: `input type=number` + a muted suffix span with a border. `step`/`min`/`max` attributes are only hints; JS validation gives the exact messages.
- Searchable remote `Select` (Product, Resource) → the Basecoat `.select` combobox with a search input, re-rendering options from the API on a 500 ms debounce. Product needs to keep the whole selected object (store it in a closure variable, not FormData).
- `Form.List` rows → render from a JS array `bundles = [{qty}]`. Re-render the list on add, duplicate or delete, and keep the typed values (read them from the inputs before re-render).
- AntD `Card` with title and icon → `.card > header` (icon + `h3`) + `section`.
- `Tooltip` on a disabled button → `title` on a wrapping `span` (disabled buttons don't fire hover).
- Badge colors orange, green, red, blue and lime → extend the `status-badge.js` MAP with keys like `BC_PENDING`/`BC_SYNCED`… or use `--chart-*` tokens. No raw hex.

## Acceptance checklist

- [ ] Without `inventory.qr_batch.create`, "Create Production Plan" is hidden and `/add` → 403.
- [ ] Search debounces, writes `?search=` and resets `page`. The status select writes `?stockInStatus=`. Reloading keeps both.
- [ ] `?stockInStatus=foo` shows "Select a valid Stock In status."; `?pageSize=500` shows "Enter a valid page and page size (1-100)."
- [ ] `?page=9` (out of range) shows the "No production plans on this page." alert, and "Go to first page" works.
- [ ] STOCK IN shows "x/y bundles", or "0 valid bundles" for N/A. BUNDLES shows "n invalid" when n > 0.
- [ ] Add: Length is disabled until a product is selected. Helper "(min - max, +step)" is shown. All five length messages can be triggered.
- [ ] Item Code updates when the product or length changes. Due Date defaults to yesterday.
- [ ] The cap message "Maximum N pcs per bundle for this product" goes away when length < 500 is valid. Changing the product re-validates rows.
- [ ] The Add Row modal adds N rows. Duplicate copies qty only when valid. Deleting every row shows the empty text.
- [ ] Submitting shows the success toast text, redirects to the list, and the new batch is first.
- [ ] Detail: the Print and Download PDF buttons are disabled with tooltip text unless READY, and hidden without the `.print`/`.download` permission.
- [ ] The Business Central card is hidden when there is no BC data. BC ERROR shows only when present.
- [ ] The Bundle QR Codes card is hidden without `inventory.qr_bundle.read`. Pending bundles show the "Pending" placeholder.

## Out of scope / deviations / open questions

- Skip: the hidden BC Production Order section and its helpers (`qr-form.tsx:106-355`), the commented Customer/Project fields, the commented edit-mode bundle grid, and the hidden BC pull-sync button.
- Real PDF generation and download from the server cannot be mocked. A printable HTML replaces it (above).
- AntD's quick-jumper pager and pageSize changer → `dataTable` Prev/Next only.
- Open: the backend `batchCode` format is not checked (`QRB-…` is a guess). Read `backend-feat-166/src/usecases/qrBatch/CreateQrBatch*` if the exact format matters.
- Open: is this menu still worth porting, given it is "(Legacy)" and Production Planning replaces it? Confirm with the owner before investing in the add form.
