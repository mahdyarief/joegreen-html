# Adjustment

| | |
|---|---|
| Menu path | `/inventories/adjustment` (sidebar group: Inventory) |
| Visible to | INTERNAL |
| Permission | `inventory.repacking.read` (route guard, list + detail). "Add Adjustment" needs `inventory.repacking.create` |
| Work package | WP-5 |
| Depends on | WP-0 `modal.js`, `steps.js` (optional, see mapping), `lib/format.js`, `confirm.js` (existing). From `inventory-management.md`: `scan-input.js`, `api.stock` mock bundles. `generateItemCode` from `js/pages/inventories/qr-generator-logic.js` (WP-6) |
| Size | 1995 source LOC (the configuration step is 582, the detail is 432). Complexity High (dynamic nested form, plus an allocation algorithm) |
| Status | Implemented with mock API; browser NOT RUN |

The domain word is "repacking" (permissions, backend `tb_repacking`, codes `RPK-YYMM-NNNN`). The UI says "Adjustment". It covers recutting (new length) and repacking (same length). Any leftover length is "crushing".

## Routes

| Hash path | Page file to create (`fe-html/js/pages/...`) | Source (`fe-feat-166/app/routes/...`) | Permission |
|---|---|---|---|
| `/inventories/adjustment` | `inventories/adjustment-list.js` (+ `adjustment-add-modal.js`) | `_dashboard.inventories.adjustment._index/{route,adjustment-list,adjustment-list-filter}.tsx`, `hooks/useAdjustmentSearchParams.tsx`, `partials/*` | `inventory.repacking.read` |
| `/inventories/adjustment/:id` | `inventories/adjustment-detail.js` | `_dashboard.inventories.adjustment.$id/route.tsx`, `components/generated-bundle-card.tsx` | `inventory.repacking.read` |

Pure helpers go in `js/pages/inventories/adjustment-logic.js`.

## Screens

### List `/inventories/adjustment`
- `document.title` "Adjustment | JOE Green". Title "Adjustment". Description "Set recutting and crushing Items" (`_index/route.tsx:17-34`).
- Header action, only with `auth.has("inventory.repacking.create")`: dark solid button with a plus icon, "Add Adjustment". It opens the **Add modal**.
- Filters (`adjustment-list-filter.tsx`), a 2-column grid on md and stacked on mobile:
  - Search input with placeholder "Search New Item Code", param `searchNewItemCode`.
  - Search input with placeholder "Search Source Item Code", param `searchSourceItemCode`.
  - Both have a search icon, are clearable, debounce 500 ms, and reset `page=1`. Empty values remove the param.
- URL: `page` (default 1) and `pageSize` (default 10). `Number(x) || default` (`useAdjustmentSearchParams.tsx:6-7`).
- Table (`adjustment-list.tsx:25-99`):

  | Title | Field | Render |
  |---|---|---|
  | `#` | — | `(page-1)*pageSize + i + 1` |
  | `ADJUSTMENT ID` | `code` | text |
  | `NEW ITEM CODE` | `newItemCodes[]` | `join(", ")`, or "-" |
  | `NEW BATCH ID` | `newBatchCodes[]` | `join(", ")`, or "-" |
  | `REPACKING DATETIME` | `createdAt` | local time "DD-MM-YYYY hh:mm:ss A" (e.g. `03-04-2026 02:05:09 PM`), or "-" |
  | `SOURCE ITEM CODE` | `sourceItemCodes[]` | `join(", ")`, or "-" |
  | `CREATED BY` | `CreatedByAccount.fullName` | `|| "-"`. `line-clamp-2`, width 148 px, `title` = full name (none when "-") |
  | `ACTION` | — | centered, outline primary sm icon button (eye icon), `title`/aria-label "Detail", disabled without an id. Navigates to `/inventories/adjustment/{id}` |

- Loading: the table skeleton. The empty state uses the `dataTable` default empty text (the source uses AntD's default "No data"). There is no error UI in the source. On error, show `toast("error", "Unable to load adjustments", err.message)`. That is a minimal addition; note it.

### Add modal (`partials/modal-add-adjustment.tsx`)
There are two steps, `scan` → `configure`, inside one `openModal`. The width is `lg` (1000 px) on scan and `xl` (1132 px) on configure. The title is "ADD ADJUSTMENT" (scan) or "ADJUSTMENT" (configure) (`:436-441`). The form is a single `<form>`.

**Scan step** (`adjustment-scan-step.tsx`, modal `:444-472`):
- `scanInput` with placeholder "QR Scan (enter source bundle ID like BATCH-A001)", button "Scan" (`:36-44`). Keyboard wedge: `parseQR` and use `code` (`:27-33`). Camera: the source passes the **raw** value without parsing (`:51-55`). Apply `parseQR(raw).code ?? raw` so both paths behave the same (a small deviation; note it).
- `handleScan(code)` (`:232-257`):
  - empty → toast warning "Please enter a bundle ID".
  - It matches an existing row's `bundleCode`, `Batch.batchCode` or `id` → warning "This bundle has already been scanned".
  - Otherwise call `api.stock.qrBundle(code)` and clear the input.
- Result checks, in this order (`:134-175`), each an error toast:
  - "Bundle not found"
  - ~~status not in `QR_GENERATED`/`IN_STOCK` → "Source bundle must be QR Generated or In Stock"~~ (superseded
    2026-12-30, INV-04.19: `QR_GENERATED` → "This bundle is not in stock yet. Stock In it first."; any other status than
    `IN_STOCK` → "This bundle cannot be processed. Expected status: IN STOCK")
  - missing `id`/`bundleCode` → "Scanned bundle data is incomplete"
  - missing `ProductMaster.id`/`Item.id` → "Scanned bundle is missing source item data"
  - missing `Item.lengthMm` → "Scanned bundle is missing source item length"
  - bundleCode already in the key set → warning "This bundle has already been scanned"
  - Otherwise append it and toast success "Bundle scanned successfully". An API error shows its message, or "Failed to scan bundle".
- "Item List" table (`:345-397`): `#`, `BUNDLE ID` (`bundleCode ?? Batch.batchCode ?? "-"`), `ITEM CODE`, `ITEM NAME` (name medium + `displaySpecification` muted xs), `PIECES / BUNDLE` (centered), `ACTION` (destructive sm icon button with a trash icon; it removes the row and its key). Empty text: scan icon + "Please scan the QR code on the source bundle".
- Footer: a full-width dark "CONFIRM", disabled with 0 rows. `handleNext` (`:269-282`) toasts warning "Please scan at least one source bundle" if there are none. It then builds `groups` = `getScannedBundleGroups(bundles)` (key `ProductMaster.id__Item.id__Item.lengthMm`, `:56-96`). It keeps any `results` already typed for each group index and moves to configure.

**Configure step** (`adjustment-configuration-step.tsx`):
- A rounded bordered container. The primary-colored header row has 3 columns on lg (`318px | 52px | 1fr`): "BEFORE - SOURCE BUNDLE (QR CODE)" | (blank) | "AFTER - NEW BUNDLE CONFIGURATION" (`:162-170`).
- One `section` per group, divided (`:179-573`):
  - **Left card**:
    - "#01"-style index (2-digit pad) and a green-tint pill "{n} Bundle".
    - "ITEM CODE" label, then `sourceItemCode` (bold) and `displaySpecification ?? "-"` (muted).
    - Two columns: "LENGTH" `{formatNumber(lengthMm)} mm` and "TOTAL QUANTITY" `{Σ piecesCount} pcs`.
    - A divider, then "SOURCE BUNDLE" with one row per bundle: box icon, `Batch.batchCode` (truncated bold), and "{piecesCount} pcs".
  - **Middle**: a round primary arrow-right badge (lg only).
  - **Right**, a result list (`groups[g].results[]`):
    - With 0 results: a dashed empty box with the no-data illustration (`assets/empty.svg`) and "No new bundles configured. This source group will be crushing-only." (`:286-301`).
    - Each result is a card with a 5-column grid on xl (`1fr 90px 90px 90px 36px`) (`:318-473`):
      - A circle with `index+1`.
      - "ITEM CODE" label, plus a blue pill "New Length" when `lengthMm && lengthMm !== sourceLengthMm`.
      - The generated code `getResultItemCode(sourceItemCode, sourceLengthMm, lengthMm)` = `lengthMm ? generateItemCode(sourceItemCode, lengthMm) : sourceItemCode` (`:130-145`).
      - "Total : **{qty × piecesCount}**".
      - Then 3 number inputs, plus a delete button.

      | Label | name | Input | Required | Validation messages (exact) |
      |---|---|---|---|---|
      | `Length(mm)` | `groups[g].results[r].lengthMm` | integer, min 1, placeholder "Length" | yes | "Required" / "Minimum 1" / "Result length cannot be greater than source length" (max = `sourceLengthMm`) |
      | `# Bundles` | `…results[r].bundles[0].qty` | integer, min 1, placeholder "Bundles" | yes | "Required" / "Minimum 1" |
      | `Pcs/Bundle` | `…results[r].bundles[0].piecesCount` | integer, min 1, placeholder "Pcs" | yes | "Required" / "Minimum 1" |

      - The outline destructive 36 px trash button has `title` "Delete New Bundle" and removes the row.
    - A link button "Add New Bundle" (plus icon, right-aligned) adds `{ bundles: [{ qty: 1, piecesCount: 1 }] }` (`:481-494`).
    - A live preview under the list, recomputed on every input (`:496-569`), from `calculateAdjustmentGroupPreview`:
      - if `offcutLengthMm < 0` → warning alert "Result length exceeds source total length"
      - else if `!canAllocateResultLengthsToSourcePanels(...)` → warning alert "Result lengths cannot be allocated from the selected source panels"
      - A summary bar with a ruler icon: "Total Length {used} mm / {sourceTotal} mm" on the left and "{offcut} mm waste/off-cut" on the right. It has a destructive border/tint on error, else a primary border with a green tint. Numbers use `formatNumber` (en-SG, max 2 decimals).
    - The group-level validator on save is the same allocation check, with the same message (`:266-282`).
- Footer: a 2-column grid of "CANCEL" (outline; goes **back to the scan step** and keeps the bundles) and dark "SAVE" (spinner while posting) (`:411-431`).
- Save flow (`:320-343`):
  1. Validate all fields. On failure, show inline errors and toast warning "Please complete New Item Configuration".
  2. If any group has `offcutLengthMm > 0`, open the **Warning dialog**, then submit on PROCEED.
  3. Submit: `api.adjustments.create({ groups: [{ ProductMasterId, sourceLengthMm, sourceBundleIds, results: normalizeResultRows(results) }] })` (`:178-222`). Client guards before the call: "Please scan at least one source bundle", "Scanned bundle data is incomplete", and the allocation message.
  4. Success: toast success "Adjustment Created Successfully" / "The adjustment has been created successfully.". Close and reset the modal, then reload the list. Error: close the warning and toast error "Unable to Create Adjustment" / API message, or `err.message`, or "Failed to create adjustment" (`:296-318`).
- Closing the modal (X/Esc) resets everything (`:259-267`).

**Warning dialog** (`popup-material-is-not-allocated-confirmation.tsx`): a centered dialog, max 480 px, title "WARNING". It shows a 122 px image (`/material-is-not-allocated.png`; copy it from `fe-feat-166/public` to `fe-html/assets/`, alt "Material is not allocated"), then the text "Some remaining **material is not allocated**. This remaining will be automatically recorded as **crushing**. ↵ Do you want to proceed ?". The footer has two equal round buttons: "REVIEW AGAIN" (closes it) and dark "PROCEED" (spinner while posting). Build it with `openModal`; `confirm()` cannot show the image and bold text unless WP-0's confirm accepts HTML.

### Detail `/inventories/adjustment/:id` (`$id/route.tsx`)
- `document.title` "{code} | JOE Green". Title `code`. Back: the source uses `history.back()`; use `backUrl: "/inventories/adjustment"`.
- Breadcrumb under the title: "INVENTORY" (`#/`) › "ADJUSTMENT" (`#/inventories/adjustment`) › `{code}` (`:400-411`). Use a small `nav` with `ol` and `aria-current` on the last item.
- States: loading → centered spinner (py-20). Not found → empty illustration with no text (`:413-423`).
- Three detail cards in a 1/3-column grid (`:361-383`), each with an uppercase label and icon:
  - "Adjustment Date" (calendar): `createdAt` as "MMM DD, YYYY, hh.mm A" (e.g. `Apr 03, 2026, 02.05 PM`), or "-".
  - "Total Bundle" (box): "{summary.sourceBundleCount} → {summary.resultBundleCount} Bundle".
  - "Created By" (user): `CreatedByAccount.fullName || "-"`.
- Card "Item Group" (hashtag icon, header separator) (`:282-315`). For each group, a header card and a configuration block. If there are no groups: "No item groups".
  - **GroupHeader** (`:77-115`):
    - Box icon, `sourceItem.itemCode`, and under it `[displaySpecification, name].filter(Boolean).join(" ") || "-"`.
    - Metrics on the right: "BEFORE" `{summary.sourceTotalPieces} pcs` → "AFTER" `{summary.resultTotalPieces} pcs` | "LENGTH" = `"{sourceTotalLengthMm} / {resultUsedLengthMm} mm"` + `" ({offcut} mm off-cut)"` when offcut > 0.
  - **BundleConfiguration** (`:214-280`):
    - Primary header "SOURCE BUNDLE (QR CODE)" | blank | "NEW BUNDLE CONFIGURATION".
    - Left: source cards with box icon, `batchCode ?? bundleCode ?? "-"`, "Length {sourceItem.lengthMm} mm • {totalLengthMm} mm", and on the right "{piecesCount} pcs". Empty: "No source bundles".
    - Right: result cards with `itemCode`, the "New Length" pill when `lengthMm !== sourceItem.lengthMm`, "{qty}x{piecesCount}={totalPieces} pcs" on the right, "Length {lengthMm} mm • {totalLengthMm} mm", and the right-aligned chips of `bundles[].bundleCode` (primary text). Empty: "No new bundles configured."
- Card "Generate Bundle QR Code" (scan-barcode icon) (`:317-353`): a 2-column grid of generated bundle cards (`components/generated-bundle-card.tsx`). Each card has the QR image `File.url` (100 px), or a "Pending" placeholder with the scan icon. Then `bundleCode` (bold), a status badge (QR_GENERATED "QR Generated" blue, IN_STOCK "In stock" lime, STOCK_OUT/INVALID default, capitalized), `createdAt` "DD MMM YYYY", and "PCS: {piecesCount}". Empty: "No generated QR bundles". If WP-6 exports a `generatedBundleCard` helper, reuse it.

## Data (mock API)

Source calls: `queries.adjustments.list({ page, pageSize, searchNewItemCode, searchSourceItemCode })` → `GET /v1/adjustments`. `queries.adjustments.detail(id)` → `GET /v1/adjustments/:id`. `apiClient.qr.v1QrBundleCodeGet({ code })`. `apiClient.adjustment.v1AdjustmentsPost({ groups })`.

`js/api/adjustments.js` (key `adjustments`, owned here):
- `list({ page, pageSize, searchNewItemCode, searchSourceItemCode })` → `{ data, meta }`. Both searches are case-insensitive **prefix** matches on any code in the array (backend `ListAdjustmentsUseCase.ts:71-85`, `LIKE 'x%'`). Order by `id` desc.
- `get(id)` → the detail record, or `fail("Adjustment not found")`.
- `create({ groups })`. It validates each group (bundles exist, status QR_GENERATED/IN_STOCK, the allocation passes). It builds a detail record with code `RPK-{YYMM}-{NNNN}`, `summary`, `groups[].summary` (from `calculateAdjustmentGroupPreview`), and `resultConfigs` (`classification` = lengthMm === source ? `REPACKING` : `RECUTTING`; `itemCode` via `generateItemCode`). It generates `bundles` and `generatedBundles` (`status: "QR_GENERATED"`, `File: null`), marks source bundles `INVALID` in `mock/stock.js`, and unshifts a list row. Returns `{ id, code }`.
- Bundle lookup: reuse `api.stock.qrBundle(code)`.

`js/mock/adjustments.js`: 12 records, so there are 2 pages, in the detail shape (`app/sdk/model/v1-adjustments-id-get200-response-data*.ts`). The list derives from the detail via `newItemCodes`/`newBatchCodes`/`sourceItemCodes`.
- `{ id: uuid, code, CreatedByAccountId, CreatedByAccount: { id, fullName } | null, createdAt, summary: { sourceBundleCount, resultBundleCount }, groups: [{ id, groupNo, ProductMasterId, sourceItem: { id, itemCode, lengthMm, name, displaySpecification }, summary: { sourceBundleCount, resultBundleCount, sourceTotalPieces, resultTotalPieces, sourceTotalLengthMm, resultUsedLengthMm, offcutLengthMm }, sourceBundles: [{ rowId, QrBundleId, bundleCode, batchCode, piecesCount, totalLengthMm, previousStatus, isStockDeducted }], resultConfigs: [{ resultBatchId, QrBatchId, batchCode, ItemId, itemCode, lengthMm, classification, qty, piecesCount, totalPieces, totalLengthMm, bundles: [{ id, bundleCode }] }] }], generatedBundles: [{ id, bundleCode, QrBatchId, batchCode, piecesCount, status, createdAt, File: { url } | null }] }`.
- Include one crushing-only group (no resultConfigs), one with offcut > 0, one record with 2 groups, one with a long creator name, and one with a null creator.
- In `mock/stock.js`, make sure ≥ 6 bundles have `Item.lengthMm` set, across 2 items, with statuses QR_GENERATED/IN_STOCK. Add one bundle with `lengthMm: null` and one with STOCK_OUT, to trigger the error toasts.

## Business logic to port (`adjustment-logic.js`)

- `canAllocateResultLengthsToSourcePanels(sourceLengthMm, sourcePiecesCount, results)` (`adjustment-configuration-step.tsx:69-128`). It is a backtracking bin-fit with a duplicate-remaining-length prune and a fresh-panel break. Port it **verbatim**. Add `console.assert` checks: (3000, 2, [{lengthMm:1500, bundles:[{qty:1,piecesCount:4}]}]) → true, (3000, 2, [{lengthMm:2000, …3 pcs}]) → false.
- `calculateAdjustmentGroupPreview`, `normalizeResultRows` (merges rows with the same length, drops invalid ones) (`adjustment-payload.ts:36-95`).
- `getScannedBundleGroups`, `getBundleGroupKey` (`modal-add-adjustment.tsx:56-96`).
- `parseQR`: port it into `js/pages/inventories/stock-logic.js` (WP-5 Stock Management) — the legacy menu is skipped, so there is no `stock-legacy-logic.js`.
- `generateItemCode`: QR Generator (Legacy) is skipped, so Adjustment owns it. Port `app/lib/utils.ts:39-133` (function + constants; see `inventory-planning/qr-generator.md` §Business logic for the rules) into `js/pages/inventories/item-code-logic.js` with `console.assert` checks.
- `formatNumber(value, { unit })` (`app/lib/utils.ts:137-163`; en-SG, "-" for null/NaN). Use it from `lib/format.js` if WP-0 has an equivalent.

## Basecoat mapping notes

- `Form.List` nested (`groups[g].results[r].bundles[0].*`) → keep a JS state `groups = [{ results: [{ lengthMm, qty, piecesCount }] }]`. Render with `data-g`/`data-r` attributes, update the state on `input`, and re-render only the affected group's preview. Read the values before re-rendering on add/delete. Do not use FormData for this.
- `InputNumber` (precision 0, no controls) → `input type=number step=1 min=1 inputmode=numeric`. Validate in JS with the exact messages above, `.field[data-invalid]` + `[role=alert]`.
- AntD `Alert type=warning` → a Basecoat `.alert` (warning styling via tokens).
- The two-step modal does not need `steps.js`. The source shows no stepper, only a title change.
- Hex colors (`#02BD9D`, `#EBF0FA`/`#2264E5`, `#fff4f4`) → `--chart-*`/`destructive` tints.

## Acceptance checklist

- [ ] Without `inventory.repacking.create`, "Add Adjustment" is hidden.
- [ ] Both searches debounce, write their params, reset page, and do prefix matching.
- [ ] REPACKING DATETIME format is `DD-MM-YYYY hh:mm:ss AM/PM`. CREATED BY clamps to 2 lines with a title.
- [ ] Scan: each of the 6 result toasts can be triggered. A duplicate scan warns. CONFIRM is disabled with 0 rows.
- [ ] Configure: 2 bundles of the same item and length make one group, and different lengths make separate groups.
- [ ] Adding a result row defaults to qty 1 / pcs 1. ~~"New Length" shows only when the length differs.~~ (2026-12-11, user decision D3 in [progress](../progress.md): replaced on mobile by a Repacking / Recutting / Crushing flag per result row.) The item code changes with the length.
- [ ] A length over the source → "Result length cannot be greater than source length". An empty field → "Required". A total over the source → "Result length exceeds source total length". An unfittable mix → the allocation alert.
- [ ] Offcut > 0 opens the WARNING dialog. REVIEW AGAIN returns to the form. PROCEED saves with the success toast, and the new row appears first in the list.
- [ ] CANCEL on configure goes back to scan and keeps the bundles. Closing the modal resets it.
- [ ] Detail: 3 cards, item groups with Before/After/Length text including "(n mm off-cut)", the generated QR cards with "Pending" placeholders, and the breadcrumb links work.

## Out of scope / deviations / open questions

- The camera path parses the QR (the source passes the raw value). The list fetch error shows a toast (the source has none).
- The real QR image generation for `generatedBundles` cannot be mocked. Use `File: null` → "Pending" (or the same `qrcode-generator` data URL as WP-6, if they adopt it).
- Open: should the source bundles become `INVALID` in the mock after an adjustment? The backend sets `isStockDeducted`/status. Confirm the exact post-status in `CreateAdjustmentUseCase.ts` if it matters for re-scan tests.


## Execution status — 2026-11-30

Implemented list/detail and scan → configuration → offcut warning → save. Source-panel backtracking allocation, item-code generation, prefix filters, generated bundles and source invalidation are covered by the regression script. The configuration uses one bundle quantity/PCS pair per result row; adding rows permits multiple configurations and the payload normalizes matching lengths.

- **Executed / PASS:** JavaScript syntax checks and dynamic imports for all 13 inventory routes.
- **Executed / PASS:** `node scripts/inventory-check.mjs` — pure allocation/QR/item-code/date logic, stock balances/history, adjustment mutations, Broken Product validation, planning Draft/Process/version behavior, report conflict/validation and Monitor quantity consistency.
- **NOT RUN:** browser interaction, console, 390px layout and dark-mode visual acceptance. Host sandbox blocks Chrome/Chromium process startup; no browser PASS is implied. The acceptance checklist above remains the browser QA handoff.


## Requirement changes — 2026-12-05

From [workflow/requirement.md](../../../workflow/requirement.md). Tick `[x]` with the date when done; never delete a task, strike it (`~~…~~`) and say why. Log in [requirement-changes.md](../requirement-changes.md). Line numbers are from 2026-12-05.

### INV-04 Adjustment: repack, recut, broken — Verify

- [x] **INV-04.1** (2026-12-09, prototype) Repack (out 6, in 5) and recut (old item out, new item in) leave stock equal
  to the physical count with a history entry. Verified in Journey 2.1–2.5 (`--repack-chain`) and `scripts/inventory-check.mjs`.
- [x] **INV-04.2** (2026-12-09, prototype) Broken uses the Broken Product page and its reasons (`broken-product-list.js`,
  `broken-product-logic.js`). `api.brokenProduct.create` deducts `brokenQuantity` from `IN_STOCK` item stock and writes
  an `OUT` movement (`BROKEN_PRODUCT`); verified in `scripts/inventory-check.mjs`.
- [x] **INV-04.3** (2026-12-09, prototype) Broken Product is in the Inventory Management sidebar menu gated on
  `inventory.repacking.read` (`js/menu.js`, MENU.5).

## Requirement changes — 2026-12-05 (SYNC: web ↔ mobile)

From [workflow/requirement.md §3.2](../../../workflow/requirement.md#32-target-journey-and-web--mobile-sync-sync).
The meeting's journey: the planner plans once on the web, the packer scans **the same QR** in the mobile app. The
mobile mock is `mobile/` (mirrors `../inventory-scanner`); plan only, code later. Tick `[x]` with the date when done;
never delete a task. Log in [requirement-changes.md](../requirement-changes.md).

### SYNC-04 Adjustment works on plan bundles — Gap

The HTML prototype shares the Adjustment API between Web and Mobile. Journey 2.4 verifies repacking 6 → 5 with a
required reason, the original QR becoming invalid, the replacement QR stocking 5 pcs, and 1 pc returning to the
original SO. The production backend and native Adjustment integration remain open under B12.

- [x] **SYNC-04.1** (2026-12-08, prototype) Mobile Adjustment uses the web adjustments API and bundles (`js/api/adjustments.js`,
  `js/mock/stock.js`) instead of its copies, so a repack in the app shows on the web Adjustment list.
  Where: `mobile/data.js` (`adjustments`, `createAdjustment`, `listAdjustments`). Needs SYNC-08.1.
- [x] **SYNC-04.2** (2026-12-09, prototype) Plan bundles are accepted as sources (~~`QR_GENERATED`, `IN_STOCK`~~ superseded 2026-12-30 by INV-04.19: `IN_STOCK` only); sources
  become `INVALID`, results get new QR that scan in through SYNC-02. Verified in Journey 2.4–2.5 (`--repack-chain`) and
  `scripts/inventory-check.mjs`. Production backend remains under B12.
- [x] **SYNC-04.3** (2026-12-08, prototype) Reason on repack-to-fewer and crush, and missing pieces back to the SO (**Decided 2026-12-05:** Q26). Where: `mobile/screens/adjustment-create.js`,
  `adjustment-add-modal.js`.
- [x] **SYNC-04.4** (2026-12-11) Verify a worker can open the generated bundle QR from the same mobile Adjustment
  detail after repack or recut. Verify that the result QR identifies the new bundle and can be scanned for Stock In.
  Verified 2026-12-11 in `scripts/mobile-acceptance-check.mjs` and `--repack-chain`: Repacking and Recutting created
  separate adjustments (RPK-2612-0001, RPK-2612-0002); each result QR is listed in its own mobile Adjustment detail
  and completes Stock In; the INVALID source QR is rejected.
  Updated 2026-12-12. Print generated QR labels from mobile Adjustment Detail using the Planning print controls.
- [x] **SYNC-04.5** (added 2026-12-11, user decision; prototype 2026-12-11) Mobile Stock In scanned list (scissors button per row): "Adjust this bundle" (needs
  `inventory.repacking.create`) confirms, removes the bundle from the Stock In draft and opens Create Adjustment with
  it as the source; Save returns to the Stock In scanner with a link to the new QR. Review Stock In stays a review (quantity change
  only). Designed in Penpot (06, 06c, 06d).
  Done when: scan 2 bundles for Stock In, adjust one from the scanned list, Save, then Confirm Stock In completes with 1 bundle
  and no failed row.
  Verified 2026-12-11 in `scripts/mobile-acceptance-check.mjs`: two bundles scanned, the scissors dialog removed one to its own
  `adjustment-stock-in` draft (D4), the banner named the remaining bundle, Save returned to the scanner with a *Print new QR*
  toast, and Confirm Stock In completed 1 bundle with 0 failed.

### Decision 2026-12-06 (open question 1): Repacking / Recutting by name

- [x] **INV-04.5** (2026-12-08, prototype) Show **Repacking**, **Recutting**, or **Crushing** in Web and Mobile
  Adjustment list and detail, and in Web stock movement history. A movement links back to its adjustment when the
  viewer has access. [Journey 2.5](../guided-journey/journey-2-stock-correction.md#end-to-end-workflow-connecting-from-journey-1)
  *(Proposed)* Filter the list by type.
- [x] **INV-04.6** (2026-12-09, prototype) A replacement at loading (S7) is recorded as a Repacking of the source bundle
  with a reason (SYNC-04.3), and `api.adjustments.list` + `adjustment-list.js` now support `searchReason` (and display
  reasons on the row) so searching `"Replacement"` finds it. Verified in `scripts/inventory-check.mjs`.

## Requirement changes — 2026-12-23

Web Adjustment follows the mobile flow
(`project-management/wbs/joegreen-web-stock-in-adjustment-multi-worker.md`, A1–A7 and the modal side of S4). From
[workflow/requirement.md](../../../workflow/requirement.md). Camera / torch is not built on web. The Adjustment list
(A8) is unchanged. Log in [requirement-changes.md](../requirement-changes.md).

### INV-04 Repack / recut / broken — Change

- [x] **INV-04.7** (2026-12-23, prototype) Source scan: **maximum 100**, newest first, bundle and piece totals,
  Remove and **Clear All** with confirmation, draft kept while the modal is open/closed on the device (signout clears
  it). Where: `adjustment-add-modal.js`, `js/lib/scan-draft.js` (flow `adjustment`).
  Done when: 101st scan is rejected with the limit message; Clear All empties after confirmation.
- [x] **INV-04.8** (2026-12-23, prototype) Before → After per source group; a new result row defaults to the source
  length, 1 bundle and the product's maximum pieces per bundle (`maxPcsPerBundle ?? packagePcs ?? 1`).
  Where: `adjustment-add-modal.js`, `adjustment-logic.js` (`ProductMaster` on each group). Done when: adding a row
  fills those defaults.
- [x] **INV-04.9** (2026-12-23, prototype) Each result shows **Repacking** or **Recutting**; a group with no result
  shows **Crushing** and the crushing-only empty state. Where: `adjustment-add-modal.js` (`resultAdjustmentType`).
  Done when: a shorter length reads Recutting, the same length Repacking, an empty group Crushing.
- [x] **INV-04.10** (2026-12-23, prototype) Length warnings follow the mobile rule: a length over the source, a
  duplicate length + pcs, a total over the source or an unfittable allocation blocks Save; ~~a length outside the
  product's minimum / step is an amber warning only~~ (superseded 2026-12-29 by INV-04.17: it blocks Save). Where: `adjustment-logic.js` `adjustmentRowWarnings`,
  `adjustmentGroupErrors`, `adjustment-add-modal.js` `syncSave`. Done when: ~~the amber warning is visible and leaves Save
  enabled;~~ any red error is visible and disables Save.
- [x] **INV-04.11** (2026-12-23, prototype) Every save opens a **Confirm Adjustment** dialog summarizing each group
  and noting leftover material recorded as crushing, replacing the WARNING modal (it stays a dialog and keeps the
  `web-adjustment:warning-opened` event and `data-tour="adjustment-proceed"` button). An API error shows inside the form and keeps the input. Leaving the form
  with X or Escape (also Cancel when it came from Stock In) asks **Discard Changes?** only when a result row or a reason
  is filled; Cancel otherwise returns to the scan list and keeps the input. Escape on Confirm Adjustment closes only
  that dialog. Where: `adjustment-add-modal.js`.
  Done when: Save always asks first; leaving asks to discard only when input would be lost.
- [x] **INV-04.12** (2026-12-23, prototype) Detail shows the real result bundle QR image and **Print QR labels** only
  with `inventory.qr_batch.print`, for results not `INVALID` / `CANCELLED`; crushing alone has no label.
  Where: `adjustment-detail.js`, `js/lib/bundle-qr-sheet.js`. Done when: a repack result shows its QR and the print
  button appears only for the permitted role.

### SYNC-04 Adjustment on plan bundles — Change

- [x] **SYNC-04.6** (2026-12-23, prototype) **Adjust from Stock In on web:** a Stock In scanned row that Adjustment accepts
  (`QR_GENERATED`, not `STOCK_OUT`) has an **Adjust** button for `inventory.repacking.create`; confirming removes the bundle from the Stock In list and
  its draft, closes the Stock In modal and opens Create Adjustment with it as the source. The adjustment uses its own
  draft (`adjustment-stock-in`) so the `adjustment` draft is not touched; after a page reload, opening Stock In resumes
  that adjustment. The form notes how many bundles remain in Stock In. Closing it returns to Stock In with the
  remaining list and its changed quantities; the adjusted bundle does not come back, also after a cancel. After a save,
  Stock In shows **View adjustment**, the detail page that prints the new QR. Leaving the page closes the whole flow.
  Where: `inventory-movement-modal.js` `adjust` / `handoffToAdjustment`, `adjustment-add-modal.js` (`fromStockIn`,
  `remaining`, `onClosed`). Done when: two bundles scanned, one adjusted 6 → 5, and Stock In reopens with the other.

### Decision 2026-12-06 (open question 1): Repacking / Recutting by name

- [x] **INV-04.13** (2026-12-23, prototype) Web result rows and detail follow the same labels (INV-04.9, INV-04.12):
  Repacking / Recutting per result, Crushing per group. Done when: web and mobile show the same label for the same
  adjustment.

## Requirement changes — 2026-12-28

[Stock In reconciliation plan](inventory-management.md#stock-in-reconciliation-implementation-plan) · Browser QA pending.

- [x] (2026-12-28) P1 Remove the scanner shortcut on both clients and keep standalone Adjustment. Existing in-progress handoffs retain recovery.
- [ ] P1 Link source QR, replacement QR and movements in Adjustment Detail. Verify repack invalidates its source, crushing creates no result and same-QR Custom Qty creates no replacement.
- [x] (2026-12-28) P2 Preserve original-length output allocations only. Return missing original PCS once and receive shorter items separately.

## Requirement changes — 2026-12-29

Owner decisions on PM-INV-03 and PM-INV-05 to PM-INV-08 ([log](../requirement-changes.md)). Prototype, web and mobile.

- [x] **INV-04.14** (2026-12-29) One result bundle, one Sales Order line. `adjustmentShortfall`
  (`js/api/adjustment-shortfall.js`) rejects sources from several SO lines whenever original-length pieces are kept, with
  "Repack each Sales Order separately. Take replacement pieces from stock without a Sales Order." Crushing only and
  recutting only across SO lines stay allowed. SO pieces are allocated first, so Without SO / Extra pieces take the
  loss. Web shows the message in the form, mobile as an error toast; both keep the form and write nothing.
  ~~P2 (2026-12-28) rejected several SO lines only when pieces were missing~~ (superseded 2026-12-29).
- [x] **INV-04.15** (2026-12-29) Result bundles trace their original bundle for Without SO and Extra sources too
  (`adjustmentAllocations`), so the lane can count a replacement (INV-03.5 in
  [Production Plan Report](../inventory-planning/production-plan-report.md#requirement-changes--2026-12-29)). Nothing
  returns to a Sales Order for these sources.
- [x] **INV-04.16 / SYNC-03.5** (2026-12-29) Result labels print REPACKING or RECUTTING where the planning label
  prints the lane, per result bundle, from one helper (`adjustmentLabels` in `js/lib/adjustment-types.js`) used by the
  web sheet and the mobile print. Planning labels are unchanged. ~~The first source lane was copied to every result
  label~~ (superseded 2026-12-29).
- [x] **SYNC-04.7** (2026-12-29) Adjustment Detail shows the lane on each source bundle row, web and mobile.
- [x] **INV-01.10** (2026-12-29, documentation only) BC stock after an Adjustment is corrected manually in BC. The
  prototype sends nothing. The person responsible is not decided.
- [x] **INV-04.17** (2026-12-29) PM-INV-07: a recut length outside the product's minimum, maximum or step blocks Save
  on web and mobile and is rejected by the API, with "Recut length must be {min} - {max} mm, in steps of {step} mm from
  {min} mm". Steps count from the minimum (`recutLengthError` in `adjustment-logic.js`, same as the backend's
  `validatePanelLength`); the prototype counted from 0 before. ~~A result at the source's own length is not checked.~~
  (superseded 2026-12-30, INV-04.20; the function is now `resultLengthError`, the message starts "Length must be"). The
  mobile form now finds the product by ID: it used the name, which many products share, and showed another product's
  range.
- [x] **INV-04.18 / SYNC-04.8** (2026-12-29) PM-INV-08: a result bundle above the product maximum blocks Save on web
  and mobile and is rejected by the API, with "A bundle of this product holds at most {max} pieces", unless every
  source bundle of the group is Extra (`maxResultPieces` in `js/api/stock-bundle-quantity.js`, `groupMaxPieces` /
  `bundlePiecesError` in `adjustment-logic.js`). ~~No known maximum: nothing is enforced.~~ (superseded 2026-12-30,
  INV-04.20). Limit: a result bundle made
  from Extra bundles is not traced back, so it follows the product maximum when it is adjusted again.
- Guided chapters 2.1 to 2.5 use lengths and counts that pass both rules; no tour input was changed. One step of
  `scripts/inventory-check.mjs` recut to 1,500 mm on a product whose minimum is 2,100 mm; it now recuts to the minimum.
- Checks: `scripts/stock-in-reconciliation-check.mjs` (rules, labels, API rejections), `scripts/inventory-check.mjs`
  (length and maximum rules, Extra), `scripts/web-stock-in-adjustment-check.mjs` (rejections on web and mobile, label
  sheet, source lane).
- Not built: the mock NIIMBOT sheet shows a label count only, so it has no label text to change.

## Requirement changes — 2026-12-30

Owner decision: Adjustment only after Stock In ([log](../requirement-changes.md)). Prototype, web and mobile.

- [x] **INV-04.19 / SYNC-04.9** (2026-12-30) Adjustment accepts only `IN_STOCK` sources. One rule,
  `adjustmentSourceError` in `adjustment-logic.js`, is used by the web scan (`adjustment-add-modal.js`), the mobile scan
  (`mobile/data.js` `ACCEPT.adjustment`, `mobile/screens/scanner.js`) and the shared API (`prepareAdjustment` in
  `js/api/adjustments.js`). A `QR_GENERATED` bundle, planned or an unscanned Adjustment result, gets
  "This bundle is not in stock yet. Stock In it first." at scan and on Save; web shows it under the scan field
  and in the form, mobile as the Invalid Status alert and an error toast. Nothing is written and the form keeps its
  contents. The API also rejects a group whose bundles are not one Item. Lane and planning are not checked.
  ~~SYNC-04.2: sources `QR_GENERATED` or `IN_STOCK`~~ (superseded 2026-12-30).
- ~~SYNC-04.5 / SYNC-04.6: adjust a bundle taken out of the Stock In list before it is received~~ (superseded
  2026-12-30; the shortcut itself was removed on 2026-12-28). A handoff or a scan list drafted before this rule that
  still holds a `QR_GENERATED` bundle opens, and is rejected on Save with the same message. The bundle goes back to
  Stock In; a different count there uses Adjust quantity.
- Kept: the code that reads, stocks in and validates records saved before this rule, where an original was adjusted
  before Stock In (INV-03.5 to INV-03.7, SYNC-06.4, SYNC-06.5 in
  [Production Plan Report](../inventory-planning/production-plan-report.md#requirement-changes--2026-12-30)).
  Mock only: `createLegacyAdjustment` in `js/api/adjustments.js` builds such a record for the checks; the forms and
  `api.adjustments` cannot reach it.
- No mock seed changed (`js/mock/adjustments.js` is empty; no seeded bundle is an Adjustment result), so `SEED_VERSION`
  stays. Guided chapters 2.1 to 2.5 already start from `IN_STOCK` bundles; no tour input was changed.
- Checks: `scripts/stock-in-reconciliation-check.mjs` (API: planned QR and unscanned result rejected without writes,
  two lanes In Stock accepted, old records), `scripts/inventory-check.mjs`, `scripts/web-stock-in-adjustment-check.mjs`
  (web and mobile: scan and Save rejection, two lanes, old records validate), `scripts/mobile-acceptance-check.mjs`
  (SYNC-04.5 now: rejected while QR Generated, adjusted after Stock In).

Owner decision: incomplete product data and repack length, amending PM-INV-07 and PM-INV-08
([log](../requirement-changes.md)). Prototype, web and mobile. Reference: backend `e5de0c0`
(`AdjustmentValidationHelper.ts`) and the web form (`adjustment-payload.ts`, `adjustment-configuration-step.tsx`).

- [x] **INV-04.20 / SYNC-04.10** (2026-12-30) The length rule checks every result length, also a repack at the
  source's own length (`resultLengthError` in `adjustment-logic.js`, was `recutLengthError`): "Length must be {min} -
  {max} mm, in steps of {step} mm from {min} mm". A product without valid length settings gives "Product length
  constraints unavailable"; a product without a known maximum gives "Product PCS maximum unavailable", unless every
  source bundle of the group is Extra (`groupMaxPieces`, `bundlePiecesError`). Both block Save on web and mobile and
  are rejected by the API. Full Crushing has no result row and is not blocked, as in the backend and the web form.
  The bundle lookup now says whether the source is Extra (`isExtraOnly` in `js/api/stock.js`, `mobile/data.js`), so
  "no maximum because Extra" and "maximum not known" are no longer the same value.
- Seed scan: all 65 panel products have valid length settings; 8 have no maximum (thickness outside the backend
  table) and no seeded bundle uses them. All 413 seeded bundles have a length inside their product's range and step.
  No seed changed, `SEED_VERSION` stays; no tour input changed.
- Limit: a mobile scan list drafted before this change has no Extra flag, so an all-Extra group in it shows
  "Product PCS maximum unavailable" until the bundles are scanned again. The API reads live data and is not affected.
- Owner answer 2026-12-30: Full Crushing stays allowed for a product with incomplete data, as the app does now.
- Open: message texts differ between backend and web form (see the log).
- Checks: `scripts/inventory-check.mjs` (rules, missing settings and maximum through the API without writes, Full
  Crushing allowed, all-Extra), `scripts/stock-in-reconciliation-check.mjs` and
  `scripts/web-stock-in-adjustment-check.mjs` (new message text on web and mobile).
