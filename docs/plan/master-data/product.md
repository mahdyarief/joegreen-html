# Product

| | |
|---|---|
| Menu path | `/master-data/product` (sidebar group: Master Data) |
| Visible to | INTERNAL |
| Permission | `master_data.product_master.read` (route guard) |
| Work package | WP-1 |
| Depends on | WP-0 `modal.js` (BC import), `filter-bar.js`, `upload.js`, `image-zoom.js`, `lib/format.js` (`formatNumber`), `status-badge.js` extension (PUBLISHED/DRAFT/INACTIVE); existing `data-table.js`, `page-title.js`, `lib/form.js` |
| Size | 2448 source LOC (form 658, BC import modal 687, debug 304 skipped) — High (conditional form + BC import flow) |
| Status | Implemented; API/logic/module checks PASS; browser NOT RUN (environment blocks Chrome). See [verification](../../testing/wp1-wp2-checks.md). |

## Routes

| Hash path | Page file (fe-html/js/pages/...) | Source (fe-feat-166/app/routes/...) | Permission |
|---|---|---|---|
| `/master-data/product` | `master-data/product-list.js` (+ `product-bc-import.js` modal module) | `_dashboard.master-data.product._index/{route,product-list,product-list-filter,bc-item-import-modal}.tsx` | `master_data.product_master.read` |
| `/master-data/product/add` | `master-data/product-form.js` (default = add page; exports `renderProductForm`) | `…product.add/{route,product-form}.tsx` | `master_data.product_master.create` |
| `/master-data/product/:id` | `master-data/product-detail.js` | `…product.$id._index/route.tsx` | `master_data.product_master.read` |
| `/master-data/product/:id/edit` | `master-data/product-edit.js` | `…product.$id.edit._index/route.tsx` | `master_data.product_master.update` |

Register `/add` before `/:id`. There is **no Add button** in the list (the source never links to `/add`). The route still exists, so register it.

## Screens

### List (`_index/route.tsx`, `product-list.tsx`, `product-list-filter.tsx`)
- Title `Product`, description `Manage product details, pricing, and availability with ease.`.
- Header actions, shown only with `settings.system_setting.manage` (`route.tsx:76-124`):
  - `Import From BC` (cloud-download icon, tooltip `Select specific products from Business Central`) → opens the BC import modal.
  - `Sync From BC` (sync icon, tooltip `Pull all products from Business Central`). It is disabled while
    `api.products.bcSyncStatus()` reports `counts.waiting>0 || counts.active>0`, while the request runs, and for 30 s after
    success (`SYNC_SUCCESS_COOLDOWN_MS`, clear the timer in the page cleanup). Success toast `Product master sync queued` /
    `Product master sync from BC has been added to the queue.`. Error toast `Unable to queue product master sync` /
    `message || "Failed to queue product master sync. Please try again."`.
- Filters (hook `hooks/useMasterDataProductSearchParams.tsx`; each change sets `page=1`; `ALL` removes the key):
  - button-group `All | Published | Draft | Inactive` → `status`.
  - search `Search code, name, dimension`, debounce 500 ms → `search` (matches `code`, `name`, `displaySpecification`).
  - select `category`: `All Category` (ALL) / `Panel` (PANEL) / `Accessory` (ACCESSORY), placeholder `Select category`, width 200.
- Columns (`product-list.tsx:30-150`):

| Title | Field | Render |
|---|---|---|
| `#` | — | `(page-1)*pageSize+i+1`, width 70 |
| `PRODUCT MASTER CODE` | `code` | Code with a thumbnail and zoom when `ImageUpload.url` exists |
| `PRODUCT NAME` | `name` | text |
| `DIMENSION` | `displaySpecification` | muted text |
| `CATEGORY` | `category` | rounded-full outline pill with a 6px dot, `capitalize`. PANEL green, ACCESSORY blue (use `--chart-*` tokens, no hex) |
| `WEIGHT` | `dryWeightPerM2`, `unitWeightKg`, `unitOfMeasure` | Panel dry weight in kg/m² or accessory unit weight from staging |
| `STATUS` | `status` | badge: PUBLISHED green, INACTIVE red, DRAFT default/grey |
| `ACTIONS` | — | Detail (eye) → `/:id`; Edit (pencil) if `master_data.product_master.update`. **No delete.** |

- List order follows `ListProductMastersUseCase.execute`: XS, X3, X2, X1, UL, then other types. Within each
  group, sort by descending code before paginating, including products added or imported during the session.

### BC import modal (`bc-item-import-modal.tsx`)
`openModal({ title: "Import Product From BC", size: "xl" /* 1200px */ })`. While importing, the modal cannot be closed
(close button, Esc and backdrop all blocked).
- Search form (3-col grid). Labels go above the inputs:
  `Item No.` (text, placeholder `PC070...`) · `Description` (`Description`) · `Wire` (select `Wired / Non-Wired`: `Wired`, `Non-Wired`, clearable) ·
  `Thickness (mm)` · `Hollow` · `Diameter (mm)` · `Width (mm)` · `Length (mm)`. The five number fields are digits-only text
  inputs (`inputmode=numeric`, strip non-digits on input/paste, placeholder `0`). Then a `Search` button (search icon).
- Note under the form (orange, xs): `* Item No. uses prefix search. Description uses case-insensitive partial search in Business Central.`
- Search with all fields empty → error toast `Unable to Search BC Items` / `Fill at least one search field.`. Other errors use
  the same title, with `Failed to search BC items. Please try again.` as fallback. Search uses `limit: 50`, then resets the selection.
- Counter right-aligned: `${selected}/5 selected`.
- Results table (client paging, 10 per page). Row checkbox is enabled only when `localStatus.status === "NEW"`, not busy, and fewer than
  5 rows are selected (rows already selected stay togglable). Columns: `ITEM NO.` (`no`) · `DESCRIPTION` (or `-`) · `DIMENSION`
  (`[thickness, diameter, hollow, width, length]` non-null joined ` x `, or `-`, plus an orange tag `Uses BC dimensions` when
  `hasDimensionMismatch`. Tag tooltip: `BC Item No differs from BC dimension fields. Import uses BC dimensions and maps to ${normalizedItemCode}.`
  or `BC Item No differs from BC dimension fields. Import uses BC dimensions.` when there is no code) · `UOM` (`baseUOM` or `-`) · `WIRE`
  (`wiredNonWired` or `-`) · `STATUS` (header has a help icon whose tooltip lists the 4 texts at `bc-item-import-modal.tsx:66-74`).
  Tags: NEW default `New`, IMPORTED blue `Imported`, CONFLICT red `Conflict`, SKIPPED default `Skipped` (with the SKIPPED tooltip).
- Footer: `Close` (disabled while busy) · `Import Selected` (primary, disabled with no selection or while busy).
  Import flow (`:310-396, 493-526`):
  1. `api.products.bcImport({ itemNos })`. Error toast `Unable to Import Products` / `message ?? "Failed to import selected BC items."`.
     If no `jobId` comes back → warning `Import Submitted` / `Import was submitted but no job status was returned.` and refresh the list.
  2. Info toast `Importing Products` / `Selected BC items are being imported.`. Poll `api.products.bcImportStatus(jobId)` right away,
     then every 5 s, with a 60 s timeout. On timeout → warning `Import Still Processing` / `The import is taking longer than expected. Please refresh the product list in a moment.`.
  3. When finished: refresh the list. If state is `failed` → error `Import Failed` (`failedReason ||` `BC item import failed. Please try again.`).
     If state is `unknown` → error `Unable to Confirm Import Status` (`failedReason ||` `The import job status is no longer available. Please refresh or search again to confirm the product data.`).
     Otherwise clear results + selection and toast from `getImportResultSummary`. When `missing|conflicted|skipped|failed > 0` it is a warning
     `Import Completed With Notes`, else success `Import Completed`. The description is `Found N, synced N, merged N, missing N, conflict N, skipped N, failed N`,
     or `BC item import has finished processing.` without a summary.
  4. A poll error → error `Unable to Check Import Status` (message or `Failed to check import status.`).
- Debug panel (`BC_ITEM_IMPORT_DEBUG_ENABLED`, `bc-item-import-debug.ts`) is env-gated, so skip it.
- Closing resets the form, results and selection, and stops polling. Also stop polling in the page cleanup.

### Product form (shared by add/detail/edit, `product.add/product-form.tsx`)
Four cards (`.card` with header title) in `grid gap-8`, then Save (right, `w-[138px]`). Required fields without a custom message use
the AntD default text `Please enter <Label>` (e.g. `Please enter Product Name`, `Please enter Category`).

| Card | Label | name | Input | Shown when | Required / rule | Locked (disabled) when |
|---|---|---|---|---|---|---|
| Core Information | Product Name | `name` | text `Enter Product’s Name` | always | req | BC-linked or form disabled |
| | Category | `category` | select `Select Product’s Category`: `Panel`/`Accessories` | always | req | edit/detail (`isEdit`) or BC |
| | Dimension | `displaySpecification` | text `e.g. 50pc/kit` | ACCESSORY | req | BC or form disabled |
| | Status | `status` | select `Select Product’s Status`: `Published`, `Draft` (+ `Inactive` when isEdit) | always | req | only when there is no submit handler (detail) |
| | Image (`Panel Image` on a panel) | `imageUpload` | upload png/jpeg, 1 file, `Upload Image` / `Uploading...`; preview beside it | always, BC products too (2026-12-19, MD-12) | optional | form disabled |
| Dimension Components (3-col) | Panel Type | `panelType` | select `Select Panel Type`, 20 options, label `formatPanelTypeLabel` | PANEL | req | identity lock |
| | Thickness (mm) | `thicknessMm` | number 0–999 `e.g. 100` | PANEL | req | identity lock |
| | Diameter (mm) | `diameterMm` | number 0–255 `e.g. 64` | PANEL | req | identity lock |
| | Number of Hollow | `hollowCount` | number 0–99 `e.g. 7` | PANEL | req | identity lock |
| | Width (mm) | `widthMm` | number 0–999 `e.g. 600` | PANEL | req | identity lock |
| | Wired/Non Wire | `wireType` | select `Select`: Wired, V Shape, Twelve, Rear, Non Wire, Non Wire - V Edge, Non Wire - V Groove (`WIRE_TYPE_OPTIONS :80-109`) | PANEL | req | identity lock |
| | Wired Thickness (mm) | `wiredCode` | select `Select Wired Thickness`: `3 mm (30)`, `4.5 mm (45)`, `5.4 mm (54)`, `6 mm (60)` | wireType ∈ WIRED, V_SHAPE, TWELVE, REAR | req | identity lock |
| Panel Configuration `(Weight, Length & Production)` (detail/edit; Add Product removed 2026-12-07) | Enter dimensions in whole mm. Panel weight in kg uses dry weight in kg/m² × width (mm) × length (mm) × pieces ÷ 1,000,000. | | | PANEL | | |
| | Dry Weight (kg/m²) | `dryWeightPerM2` | number ≥0 `e.g. 12.5` | PANEL | req | BC or form disabled |
| | Concrete Density (kg/m³) | — | read-only text: `Not configured` or `formatNumber(v)`; help `Used to calculate concrete volume.` / amber `Concrete volume cannot be calculated until density is configured.` | PANEL + detail/edit | — | always |
| | Minimum PCS per Bundle | — | read-only, `Not configured` or integer; help `Target minimum; a smaller remainder is allowed.` | same | — | always |
| | Maximum PCS per Bundle | — | read-only; help `Thickness-based maximum reference for production planning.` | same | — | always |
| | Length Step (mm) | `lengthStepMm` | read-only, defaults to `50` for a new panel | PANEL | — | always |
| | Minimum Length (mm) | `minLengthMm` | whole number with the product's length step, e.g. `500` | PANEL | `Please enter minimum length`; enforce the configured step | BC or form disabled |
| | Maximum Length (mm) | `maxLengthMm` | whole number with the product's length step, e.g. `3300` | PANEL | `Please enter maximum length`; enforce the configured step | BC or form disabled |
| Logistics | Unit of Measure | `unitOfMeasure` | text `e.g. PC, ROLL, BOX` | always | req | (BC **and** PANEL) or form disabled |
| | Unit Weight (KG) | `unitWeightKg` | number ≥0 `Enter Unit Weight` | not PANEL | req; `<=0` → `Unit Weight must be greater than 0` | form disabled |
| Optional | Notes | `notes` | textarea `Enter Notes` | always | — | form disabled |

Flags (`product-form.tsx:161-176`): `formDisabled = !onSubmit || initial.status === "INACTIVE"`; `isEdit = !!initial.name`;
identity lock = `everPublished || BC-linked` (or formDisabled). In edit of an INACTIVE product only **Status + Save** stay enabled.
Changing wireType sets `wiredCode` to `"00"` for the fixed types (NON_WIRE, NON_WIRE_V, NON_WIRE_V_GROOVE) and to empty otherwise.
When initial wireType is fixed and wiredCode is empty → `"00"`. Changing Category re-renders the conditional cards (keep
already-typed values in the DOM, hidden is fine). Both length limits use the panel's length step in mm and a minimum input value of zero.

Image submit semantics (`:205-243`): unchanged → omit `ImageUploadId`; removed → `null`; new file → upload → new id.
Upload error toast `Upload Failed` / `Something went wrong, please try again.`.

### Add (`product.add/route.tsx`)
Title `Add New Product`, breadcrumb `MASTER DATA › PRODUCT › ADD NEW PRODUCT`. Initial `{ category: "PANEL", status: "DRAFT" }`.
Payload (`:47-81`): base `{ name, status, category, unitOfMeasure, notes, ImageUploadId || undefined }`. PANEL adds `panelType,
thicknessMm, diameterMm, hollowCount, widthMm, wireType, wiredCode ?? "00", dryWeightPerM2: Number(..), lengthStepMm: 50,
minLengthMm, maxLengthMm`. ACCESSORY adds `displaySpecification, unitWeightKg`. Success `Product Created Successfully` /
`The new Product has been added to the system.` → list. Error `Error Creating Product` / message (fallback `Failed to create Product.`).

### Detail (`product.$id._index/route.tsx`)
Title = `name`, document title `Detail Product`, breadcrumb last = `name`. Form fully disabled, production params shown,
prefill per `:38-66` (wireType default `NON_WIRE`, nulls → empty).

### Edit (`product.$id.edit._index/route.tsx`)
Title `Edit Product`, breadcrumb `… › EDIT PRODUCT`. `lockDimensions = everPublished`, `lockBcSourceFields = source === "BC"`
(`lib/product-source.ts`). Payload (`:95-150`): base `{ status, notes, ImageUploadId }`.
BC + ACCESSORY adds `unitOfMeasure, unitWeightKg`. Not BC adds `name, unitOfMeasure`; PANEL adds `dryWeightPerM2, minLengthMm, maxLengthMm`,
and when `!everPublished` also the identity fields + `wiredCode ?? "00"`; ACCESSORY adds `displaySpecification, unitWeightKg`.
If the loaded status is INACTIVE the payload is only `{ status }`. Success `Product Updated Successfully` /
`The product information has been updated.` → list. Error `Error Updating Product` / message (fallback `Failed to update product. Please try again.`).

## Data (mock API)

Source calls: `queries.products.list({page,pageSize,search,status,category})`, `queries.products.detail(id)`,
`apiClient.productMaster.v1ProductMastersPost`, `v1ProductMastersIdPut`, `apiClient.upload.v1UploadPresignedUrlPost`
(context `product-master:image`), `queries.bcIntegration.itemSyncStatus()`, `enqueueBcItemSync`, `searchBcItems`,
`importBcItems`, `queries.bcIntegration.itemImportStatus(jobId)`.

Owned here: `js/api/products.js` (`api.products`), `js/mock/products.js`, `js/mock/bc-items.js`. The BC item functions live
inside `api.products` so the shared BC integration domain (settings / customer BC import) is not touched.
- `list({ page, pageSize, search, status, category })` → `{ data, meta }`.
- `get(id)` → full record. `create(payload)` → generate `code` and `displaySpecification` like the backend
  (`backend usecases/productMaster/ProductMasterHelper.ts:34-56`, `helpers/ProductWireHelper.ts`). PANEL code =
  `PANEL_PREFIX[panelType] + pad3(thickness) + pad2(diameter) + pad2(hollow) + pad3(width) + "XXXX" + wireTail`, where
  wireTail is `W|V|T|F + wiredCode` for pattern types and `N00` / `NV` / `N0V` for the fixed ones. Display spec is
  `${t} x ${d} x ${h} x ${w} mm (${wireTail})`. ACCESSORY code is `"2" + pad7(seq)`. The prefix map is at `backend AppConstants.ts:180-201`.
- `update(id, payload)`: enforce the backend rules with their messages (`backend locales/en.json`): INACTIVE + any non-status
  field → `Inactive product can only have status updated`; everPublished + identity field → `Dimension fields are locked after publish`;
  BC + locked field → `This product master is linked to Business Central. Only local-owned fields can be updated.`. Setting
  PUBLISHED sets `everPublished = true`. Regenerate code/spec when identity fields change.
- `dropdown({ search, category, status, pageSize })` → array (for other WPs; `queries.products.dropdown`). It is optional here, so add it only if a WP asks.
- `bcSyncStatus()` → `{ queueName, syncDomain, isQueuedOrRunning, counts: { waiting, active, delayed } }`. `bcSync()` → set
  `active=1` for ~5 s in memory, then 0.
- `bcSearch(filters)` → `{ items: BcItem[] }`: `no` uses prefix match, `description` case-insensitive contains, numbers exact, `wiredNonWired` exact, limit 50.
- `bcImport({ itemNos })` → `{ jobId }`. It turns the NEW items into products (`source: "BC"`, `isImported: true`, `status: "DRAFT"`) and marks the
  items IMPORTED. `bcImportStatus(jobId)` → `{ jobId, state: "completed", isFinished: true, result: { summary: { foundItemNos, missingItemNos: [], synced, merged: 0, conflicted: 0, skipped: 0, failed: 0 } } }`.

`js/mock/products.js` record (SDK `v1-product-masters-id-get200-response-data.ts`): `id, category, code, name, description,
concreteDensityKgPerM3|null, minPcsPerBundle|null, maxPcsPerBundle|null, panelType|null, thicknessMm, diameterMm, hollowCount,
widthMm, wireType, wiredCode, dryWeightPerM2, lengthStepMm (50), minLengthMm, maxLengthMm, displaySpecification, unitOfMeasure,
unitWeightKg, status: "DRAFT"|"PUBLISHED"|"INACTIVE", everPublished, source: "BC"|"E_ORDERING", isImported, notes,
ImageUploadId, ImageUpload: { id, objectKey, isPublic, originalName, url } | null, createdAt, updatedAt, deletedAt`.
The initial catalog uses a linked sample of 70 `tb_product_master` rows from staging. All are BC-linked and
Published. Panel codes and IDs are shared with orders and planning. The dump has no product images.

`js/mock/bc-items.js`: linked staging sample `{ no, description, baseUOM, thickness, hollow, diameter, width, length, wiredNonWired, panel, remarks,
normalizedProductCode, normalizedItemCode, hasDimensionMismatch, localStatus: { status: NEW|IMPORTED|CONFLICT|SKIPPED, productMasterId, itemId, deletedAt } }`.
Keep linked items, new lengths and actual mapping failures. A BC accessory uses the Product Master external key and has no Item ID.

## Business logic to port
- `app/lib/product-source.ts` → `getProductSource(source)` returns `{ label: "BC"|"E-Ordering", color, isBcLinked }`. Port it into
  `js/pages/master-data/product-logic.js`.
- Same file: `formatPanelTypeLabel` (`product-form.tsx:130-140`), `isPatternWireType` / `isFixedWireType`, the option arrays,
  `getImportResultSummary` + `normalizeSearchValues` (`bc-item-import-modal.tsx:150-205`), and the code/spec generator used by the mock API.
  Add a small assert self-check: `generatePanelCode({panelType:"XS",thicknessMm:100,diameterMm:64,hollowCount:7,widthMm:600,wireType:"WIRED",wiredCode:"30"}) === "PX1006407600XXXXW30"`.
- `formatNumber` from `app/lib/utils.ts` → WP-0 `lib/format.js`.

## Basecoat mapping notes
- AntD `Alert type=warning showIcon` → `.alert` with an alert icon (Basecoat alert; warning tone through a theme token).
- `Form.Item extra` → `<p class="text-sm text-muted-foreground">` below the input inside `.field`.
- `Table rowSelection` with disabled rows → checkbox column rendered by the page (`dataTable` column render), with `disabled` attributes.
- Tooltips → `data-tooltip` / `title`. Category pill is local markup, not `status-badge`.

## Acceptance checklist
- [ ] Filters (status, search on code/name/dimension, category) update the URL, reset the page and survive reload. `#` continues on page 2.
- [ ] Import/Sync buttons are hidden without `settings.system_setting.manage`. Sync disables during the queue and for 30 s after success.
- [ ] BC modal: empty search → `Fill at least one search field.`. Digits-only dimension inputs. A 6th NEW row cannot be selected.
      Import → info toast → completion toast → list shows the new BC products. Modal cannot close while importing.
- [ ] Add PANEL: the 3 panel cards show. Wire Thickness appears only for Wired/V Shape/Twelve/Rear. 520 in Min Length → increments error.
      Saved code matches the backend format.
- [ ] Add ACCESSORY: Dimension + Unit Weight show and panel cards hide. Unit weight 0 → `Unit Weight must be greater than 0`.
- [ ] Edit everPublished panel: identity fields disabled. Edit BC panel: name, category, dry weight, lengths and UoM disabled.
- [ ] Edit INACTIVE product: only Status and Save enabled. The payload holds only status.
- [ ] Detail: all disabled, `(Weight, Length & Production)` subtitle, density `Not configured` for a null row.
- [ ] Toast texts exactly as listed. Direct `/add` without `master_data.product_master.create` → 403.

## Out of scope / deviations / open questions
- BC import debug panel and `bc-item-import-debug.ts` are skipped (env-gated in the source).
- The real BC queue and the presigned upload are simulated. The polling interval stays 5 s, but the mock job finishes on the first check.
- There is no UI entry to `/add` in the source. Ask the owner whether to add an `Add New Product` button (default: no, parity).
- Status badge needs PUBLISHED/DRAFT (and red INACTIVE) entries. Ask WP-0 to extend `status-badge.js` (shared file, one line per entry).


## Requirement changes — 2026-12-05

From [workflow/requirement.md](../../../workflow/requirement.md). Tick `[x]` with the date when done; never delete a task, strike it (`~~…~~`) and say why. Log in [requirement-changes.md](../requirement-changes.md). Line numbers are from 2026-12-05.

### MD-01 Product code mapping for new BC products — Gap

As of 2026-12-08, Panel Types and Wire Types supply the BC input codes. The separate mapping editor and its Add mapping actions were retired. The old tasks and evidence below document the earlier implementation.

- [x] **MD-01.1** (2026-12-06) Mock the BC mapping table and a skipped BC item. ~~Use "200 solid T45" as a skipped
  item.~~ (2026-12-07: T is already mapped and the staging catalog has no T45 item. Use the staging skip examples
  and retain the requirement's QX recovery fixture.) Where: `js/mock/bc-items.js`, `js/api/products.js`.
- [x] **MD-01.2** (2026-12-06) Product page button "BC code mapping" opens a list of code letter → attributes (wire / non-wire,
  type). Where: `pages/master-data/product-page.js`. Done when: the list shows W and N.
- [x] **MD-01.3** (2026-12-06) Add a mapping (T → attributes). Done when: it is saved and listed.
- [x] **MD-01.4** (2026-12-06, mock) Mock re-sync imports the previously skipped item; BC Integration Logs no longer show it skipped.
  Where: `js/api/products.js`, `pages/settings/bc-integration-logs.js`. Done when: "200 solid T45" appears in
  Product and can be ordered.
- [x] **MD-01.5** (2026-12-06) Synced product fields stay read-only; only publish / unpublish is editable. Done when: unchanged.

### Requirement changes — 2026-12-06 (MD-01 widened, MD-08 new)

MD-01 now covers every hard-coded mapping rule (R1–R7 in the requirement), not only the wire letter. MD-01.1–01.4
record the earlier mapping editor, superseded by MD-01.11.

- [x] **MD-01 staging catalog example** (2026-12-07). Product Master and Import From BC use a curated sample from the
  dump described in `app-source/data/brief.md`. `PW1006407600XXXXW30` links to its 3,000, 3,300 and 5,200 mm Items.
  `PG10064076003000N00` and `PC10040046000100N0B` were the unmapped prefix and unsupported tail (mapped since MD-01.9), and
  `PC08040082002160N00` the normalized item code based on the BC dimension fields. ~~QX remains the guided recovery
  fixture.~~ (2026-12-07: Journey 0.10 uses the staged F30 item.)

- [x] **MD-01 demo product identities** (2026-12-07). ~~Seed the 28 local catalog slots from published staging masters.
  Keep the mock's lifecycle examples.~~ (2026-12-07: replaced by the full staging catalog.) The panel used by
  Journey 1 has the staging name and length range, and its
  500 mm and 550 mm item codes link back to the same master in Import From BC.

- [x] **MD-01.6** (2026-12-06) Mock "BC mapping" setting seeded with today's backend values (decided 2026-12-06: the hard-coded
  values are the seeder's initial data, source comment per group): prefix → panel type
  (`BC_PANEL_PREFIX_TO_TYPE`), wire tail → wire type, wire thickness codes 30/45/54/60, accessory pattern
  `2` + 7 digits, standard lengths 3000/3300/5200/6000. Where: `js/mock/settings.js` or a new `js/mock/bc-mapping.js`,
  `js/api/products.js`. Done when: the page lists all five groups with those values.
- [x] **MD-01.7** (2026-12-06) Import preview shows the failed rule per skipped row ("R1: prefix QX not mapped"), with an
  "Add mapping" action. Where: Product → Import from BC modal. Done when: a skipped mock row names its rule and the
  action opens the mapping with the value filled.
- [x] **MD-01.9** (2026-12-07) BC Mapping gains panel codes (R1a) and literal tails with wire type and wire code, so G2R1,
  G8T10, U2002, U8003, U8004, U3004 and the 13 staging tails (source: dump `tb_bc_items`, `tb_bc_sync_logs`) are
  rows, not code. Panel types G2R1 and G8T10 added. The Product Master keeps the BC tail and shows a read-only Groove Count.
  Where: `js/mock/bc-mapping.js`, `js/api/bc-mapping.js`, `product-logic.js`, `bc-mapping-page.js`, `product-page.js`.
  Done when: N0B imports as `…N0B` with groove 4, PG imports as G2R1, and a new tail row unblocks an item with no code change.
  Backend (B20/B21): `wireTail` and `grooveCount` columns, `panelType` no longer an enum, seeder and worker read the setting.
  Admin guide: [panel-types-guide.md](panel-types-guide.md).
  Evidence (staging dump `tb_bc_items` and `tb_bc_sync_logs`, read 2026-12-07; tails are the end of the Item No):

  | BC panel code | Description | Groove | Tails seen |
  |---|---|---|---|
  | G2R1 | Lintel and Stiffener | 0 | N00 |
  | G8T10 | Lintel and Stiffener | 0 | N0A, W3A, W4A |
  | U2002 | 2 Groove Hollow | 2 | N0A, W3A |
  | U8003 | 3 Groove Hollow | 3 | N0C, R3C, R4C |
  | U8004 | 4 Groove Hollow | 4 | N0B, R3B, R4B |
  | U3004 | 4 Groove Hollow | 4 | W3D, W4D |
  | V45E4 | V-Groove Hollow | not a count | N0V (already a tail) |
  | none | Solid / Custom Hollow (NW) | 0 | N45, NW00 |

  Notes and open points:
  - Groove comes from the panel code only. The tail letter is not a groove count (`N0A` is 2 under U2002, none under G8T10).
  - **To confirm in BC:** the wire code of the W and R tails (W3A, W4A, W3D, W4D, R3B, R4B, R3C, R4C) is read from the digit
    (3 = 30, 4 = 45) and from description2 ("W-…"); BC does not state it. R is treated as Wired, not Rear (Rear is F).
  - `NW00` and `N45` appear once to three times each; both are non-wire with no panel code. `W00` from the earlier proposal is not in the data.
  - The older seed gave G2R1 and G8T10 the same product prefix. The user removed G8T10 on 2026-12-08.
    Both BC panel codes now resolve to G2R1 for `PG` items.
  - Journeys 0.3 and 0.10 start from a copy without the G2R1 and PG rows, because PG now imports.
- [x] **MD-01.8** (2026-12-06, mock) Mock re-sync re-checks skipped rows against the mapping; BC Integration Logs list remaining skips
  with their rule. Done when: adding the mapping drops the skip count to 0 for that row.

- Result 2026-12-06 (MD-01): `js/mock/bc-mapping.js` (seed = backend constants, source per group),
  `js/api/bc-mapping.js` (`checkBcItem` names R1–R7, `save` validates and needs System Setting Manage), page
  **Master Data → Product → BC Mapping** (`/master-data/product/bc-mapping`). Import preview: skipped rows show the
  rule ("R1: prefix QX not mapped") and **Add mapping** (R1–R3) opens the page with the row pre-added. Search /
  import re-check rows against the current mapping. Browser (:54316, Admin): QX skipped → Add mapping → XS → saved →
  QX is New. Checks: `master-data-check` (each rule, save refuses bad values, unblock + import),
  `master-data-render-check` (skip note + link).
  2026-12-06: bulk pull rechecks the same item, writes per-row skip reasons and recovery outcomes to BC Integration Logs, and R6 controls item code generation.
  Fixed on the way: the Import From BC modal crashed on open (`form.elements.length` is the field count, not the
  Length field), so Search reloaded the page.

### Staging catalog review (2026-12-07)

- [x] **MD-01.9** Verify the catalog against `tb_product_master`. The full source has 186 Published BC-linked
  rows. The 2026-12-07 sample shows 64 panels and six accessories linked to workflows and review examples.
  `XS Panel 2` has no match in the source. Use backend list ordering and show dry panel weight or accessory unit
  weight. Keep recorded zero weights visible as zero.
- [x] **MD-01.10** Include the sampled accessory BC item rows in Import From BC. Link them by Product Master external
  key without an Item ID. Manual import and sync attach a new panel length to the matching normalized Product
  Master. The published master, dry weight, and allowed length range stay intact.

- [x] **MD-01.11** (2026-12-08, mock) Remove the BC Mapping editor. Resolve Item No prefixes and wire tails from the catalogs, retain BC compatibility rules, and move Standard lengths (mm) to Panel Types. Preserve saved lengths and link skipped items to the relevant catalog.

### MD-08 Product no longer in BC becomes inactive — Gap

- [x] **MD-08.1** (2026-12-06, mock) Mock: one BC-sourced product whose BC item is missing from the mock BC list. Mock item sync sets it
  to INACTIVE and logs "code: PUBLISHED → INACTIVE" in the run. Where: `js/api/products.js`,
  `js/api/settings.js` (BC logs). Done when: after the sync the product shows a red INACTIVE badge.
- [x] **MD-08.2** (2026-12-06, mock) A failed mock sync run changes no status. Done when: forcing the run to fail leaves the product as is.
- [x] **MD-08.3** (2026-12-06, mock) INACTIVE products are left out of the order product list and the planning product list. Done when:
  the product does not appear in Create Order.
- [x] **MD-08.4** (2026-12-06, mock) Item back in the mock BC list → next sync restores the old status (decided 2026-12-06). A product
  set INACTIVE by hand stays INACTIVE. Done when: status is PUBLISHED again; the hand-set one is unchanged.
- [ ] ~~**MD-08.5** Backend (not mock): worker sets INACTIVE only after a complete successful pull; products without a
  BC external key untouched. Listed as backend task B20.~~ Struck 2026-12-10: production backend task (B20), outside prototype scope.

### MD-06 Concrete Density

- [x] **MD-06.5** (2026-12-06) Put **Concrete Density** beside **BC Mapping** on Product and give it a dedicated
  Product subpage. The existing settings read and manage permissions apply. The entry point later moved to Product Settings (MD-04).
- [x] **MD-06.6** (2026-12-07) Add **Concrete volume limit per shift (m³)** beside **Fallback density**. Save a positive value with the density form. Existing mock snapshots without the limit get the initial 80 m³. Cutting List uses the saved limit (PRD-08.21).
- [ ] ~~**MD-06.7** Save an optional mix code per density row for Cutting List subtotals.~~ Struck 2026-12-08 after
  the user confirmed subtotals use the existing panel types in PRD-08.26.
- [x] **MD-06.8** (2026-12-08, mock) Move density into the Panel Type editor. Keep fallback and shift limit under
  Planning defaults, and route the old Concrete Density URL to Panel Types.
- Product Master, BC import and planning use the catalog in MD-09. The
  [original MD-06 tasks](../settings/setting-calendar.md#md-06-concrete-density-per-panel-type-decided-2026-12-05-open-question-7)
  cover seeding, validation and processed-plan snapshots.

### MD-09 Panel Types

- [x] **MD-09.1** (2026-12-06, mock) Add the Panel Types page under Product. Seed the documented type and prefix
  mappings. Use the existing settings permissions for the list and editor. Persist add, rename, deactivate and
  reactivate in Free use.
- [x] **MD-09.2** (2026-12-06, mock) Read the catalog for Product Master, BC Mapping, Concrete Density and code
  generation. Reject duplicate prefixes and new selections of inactive types. Keep each saved type code and its
  prefixes stable for existing records.
- [x] **MD-09.3** (2026-12-06, mock) Add a Journey 0 chapter that opens the standard editor and walks status changes.
- [ ] ~~**MD-09.4** Implement the catalog in the production API and client (B21), including migration of existing
  references and compatibility between Product Master, Business Central and item code generation.~~ Struck 2026-12-10: production backend/client task (B21), outside prototype scope.
- [x] **MD-09.5** (2026-12-08, mock) Add an optional Description in Add and Edit and show it in the list.
  Enforce uniqueness of configured prefixes across all three fields and across active and inactive types when
  registering a new Panel Type. Show the effective Standard Prefix and Custom Prefix in the list, using the Product
  Prefix when a separate prefix is unset.
- [x] **MD-09.6** (2026-12-08, mock) Use Description as the Product Master name on import and for existing
  products. Allow deletion of unused types. Remove G8T10 and migrate saved PG Product Master references to G2R1
  while retaining their codes.
- [x] **MD-09.7** (2026-12-08, mock) Accept Product Prefix in Import Product From BC (`PX` → `PS` and `PC`).
  Add optional Dry Weight (kg/m²) per type as a reference alongside Density (kg/m³).
- [x] **MD-09.8** (2026-12-08, mock) Show Delete for user-added Panel Types and protect seeded types in the API.

### MD-11 Wire Types

- [x] **MD-11.1** (2026-12-07, mock) Wire Types page in Product Settings (after Panel Types), seeded with the 7 types
  that were hard-coded (`js/mock/wire-types.js`). Add, rename, deactivate; code and tail fixed.
  A "How to fill Wire Types" panel with real BC examples. Persisted in Free use.
- [x] **MD-11.2** (2026-12-07, mock) Product Master, BC Mapping, the BC item check, the product code tail and Panel
  Weight read the catalog (`js/lib/wire-types.js`) instead of `wireOptions` / `isPatternWireType` / `isFixedWireType`.
- [ ] ~~**MD-11.3** Implement the catalog in the production API and client (B21): `wireType` no longer an enum, seeder
  with the 7 types, preview and worker read it.~~ Struck 2026-12-10: production backend/client task (B21), outside prototype scope.
- [x] **MD-11.4** (2026-12-08, mock) Label the two product tail formats **Wired, Wire Code** and
  **Non Wire, Fixed Tail** in the editor, guide and Journey 0.
- [x] **MD-11.5** (2026-12-08, mock) Show Delete for user-added Wire Types. Protect seeded types and types in use by a product.

### MD-04 Product Settings navigation

- [x] **MD-04.1** (2026-12-06, mock) Add a **Product Settings** entry beside Product in Master Data. Its index lists
  Panel Types and Wire Types. Show the relevant sidebar selection and breadcrumbs
  on each page. Keep the settings URLs and their existing permission guards.
- [x] **MD-04.2** (2026-12-06, mock) Keep Import From BC, Sync From BC and integration logs in the Product header.
  Chapter 0.3 edits Standard lengths in Panel Types. Chapter 0.6 verifies search and variant linking. Chapters 0.7 and 0.8 link into the catalogs from skipped BC items.

### Configuration review (2026-12-07)

- **Panel Types (MD-09)**. Edit descriptions, dry weight, density and status per type. BC import reads the Standard Prefix and Custom Prefix directly from this catalog. Use the **Standard lengths (mm)** section to choose when a generated Item No uses each prefix.
- **Wire Types (MD-11)**. Import reads the wire letter or fixed tail from this catalog and preserves known BC tail variants. The failed rule is visible in Import From BC and BC Integration Logs.
- **Staging verification (2026-12-07)**. `PC10040022000100F30` resolves to XS, Rear and wire code 30. The standard-length list at `Sheet1!D52:D55` corroborates 3000/3300/5200/6000 mm. `XS10040054504300W30` generates custom code `XC10040054504300W30` until 4300 is included in the Standard lengths setting.
- **Planning (MD-06, PRD-08)**. Set density in the Panel Type editor. Save the fallback density and shift volume limit
  under **Planning defaults**. New and edited plans use the latest density and
  processed plans retain their saved volume inputs. Cutting List reads the current shift limit.
- **Related settings**. Edit the net casting length in metres in **Yard Configuration** (PRD-08). Use
  **Project Management** or **Customer Management → customer → Projects** for the project's order load cap
  (ORD-03). Set delivery and self-collection lead times and the draft auto-save interval in
  **Settings → Delivery Calendar** (ORD-01, MD-05). Start or reopen a planning draft to pick up a changed interval.

### BC Production catalog review (2026-12-08)

- [x] Add verified T45 catalog and BSO items from JOE Green Marketing Pte Ltd with their BC units of measure.
  The catalog checks custom lengths of 550 and 2,500 mm and standard lengths of 3,000 and 3,300 mm. The linked
  Production sample uses 4,600 and 5,500 mm from open BSO lines.
- [x] In **Check BC Item**, `PC20000006002500T45` maps to panel type XS, wire type Twelve and code 45.
  The generated Product ID is `PX2000000600XXXXT45`. Import links the catalog variants to the Product Master
  used by the Production sample.
  The check identifies the Product Master for linked length variants as well as the first imported item.
- Review finding. A new master initially uses the first imported item's length as both bounds. Linking additional
  lengths preserves those bounds, so linked BC item lengths and the Product Master's orderable length range can differ.

#### Panel weight configuration (workbook review)

Source: [Panel weight for E Order System.xlsx](../../../app-source/data/Panel%20weight%20for%20E%20Order%20System.xlsx),
`Sheet1!B8:S46`. The sheet has 34 profiles across five panel families. Column C encodes thickness, hollow
diameter, hollow count and width. Its L/T prefix distinguishes shaped profiles. Columns F/G, I/J, L/M, O/P
and R/S contain the corresponding NW and Wired dry weights in kg/m². Twelve profiles have unavailable Wired
values in all five families. Wired cells with numbers add either 0.74 or 1.665 kg/m² to the NW value for that
row. Many base weights are cached references to the external workbook `All PANEL DENSITY 6Oct2025.xlsx`.

Today, local products save a manually entered `dryWeightPerM2`. Imports use BC's `kgPerM2` for that
field. Order weight and the plan's concrete volume both depend on it. A matching profile can already
have different values in the two sources. `PL1504010300XXXXN00` is 249.21 kg/m² in the staging Product
Master and 257.797073 kg/m² at `Sheet1!F37`. The waterproof staging products have no exact column in
the workbook. `Sheet1!V3` also mentions 2700 mm as standard while `D52:D55` lists 3000, 3300, 5200 and
6000 mm, matching BC Mapping R6. The workbook labels PC/PS as XS in F3 and X5 in F4. Review these source
labels before importing revisions.

The 2026-12-07 decision uses Excel for the initial data and the application for subsequent changes.

- [x] **MD-10.4** (2026-12-07, mock) Removed Panel Weight and local product creation (user: every product comes from
  BC). Deleted the page, API, mock and `panel-weight-check.mjs`; `/master-data/product/add` shows "Products Come From
  Business Central"; `api.products` has no `create` and `update` accepts ~~status only~~ status and image (2026-12-19, MD-12). The workbook is a reference
  for BC Mapping and Panel Types only.
- ~~[x] **MD-10.1** (2026-12-07, mock) Seed 280 documented profile weights at Product Master precision from
  Sheet1. Store the workbook's positive numeric values and leave missing Wired entries available for future
  manual configuration. **Product Settings → Panel Weight** provides Add and Edit to authorized admins.~~
  Removed 2026-12-07: every product comes from BC (MD-10.4).
- ~~[x] **MD-10.2** (2026-12-07, mock) New local products suggest an exact match and can use a manual weight.
  Existing local products keep their saved weight until the user selects **Use configured weight**.
  Updating a profile refreshes the local products using it. BC products keep their BC-owned value.~~ Removed
  2026-12-07 (MD-10.4).
- ~~[x] **MD-10.3** (2026-12-07, mock) New orders and non-SO plans use the current applied weight. Plans from an
  SO use the order item's saved weight. Saved reports and Cutting List use the processed plan snapshot.
  Journey 0.9 uses the same editor.~~ Removed 2026-12-07 (MD-10.4); orders and plans use BC's `kgPerM2`.

The workbook gives dry weight in kg/m². Concrete Density supplies the kg/m³ value used to calculate each panel type's
volume in [PRD-08.26](../inventory-planning/cutting-list.md#requirement-changes--2026-12-07-whatsapp-pdf-review).

### MD-02 BC master data clean-up — Data

- [ ] ~~**MD-02.1** No mockup work. Optionally set product 164 max length to 5,200 in mock data to match the BC fix.
  Where: `js/mock/products.js`.~~ Struck 2026-12-10: BC UAT source data task (no mockup work), outside prototype scope.

### MD-12 Product image — 2026-12-19

Source: WA feedback #3. The field existed but was disabled for BC products, and the mock
API rejected it.

- [x] **MD-12.1** (2026-12-19, prototype) Add, replace and remove a product image (PNG / JPEG, optional) in Edit
  Product. List and detail show it. Other BC fields stay locked and an Inactive product allows a status change only. The
  mock stores a copy of at most 640 px so it survives a page reload. Verified by `scripts/master-data-check.mjs` and
  `scripts/wa-feedback-3-check.mjs`.
- [ ] **MD-12.2** FE / BE: accept `ImageUploadId` beside `status` on a BC-linked product, enable the field in `fe`, and
  keep the image during a BC item sync.
