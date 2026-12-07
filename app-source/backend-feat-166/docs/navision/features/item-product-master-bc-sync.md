# Item/Product Master BC Sync

Last updated: 2026-08-24

## Purpose

This document is the current source of truth for the JoeGreen E-Ordering Item/Product Master Business Central (BC) sync/import feature.

Use this file for:

- AI handoff when a thread needs current Item/Product Master BC context.
- Human review of Item/Product Master sync/import behavior.
- Backend, worker, and FE alignment before changing BC Item, Product Master, Item UOM, or Product Master import behavior.

Historical Item handoff, contract, mapping, and implementation-plan docs are superseded by this file unless they are explicitly kept as implementation history.

For local E-Ordering Product Master and Item domain rules, use `docs/item/product-master-item.md`.

## Current Business Rule

BC Item is the source for E-Ordering Product Master and Item creation/adoption within the supported scope.

- BC Item rows classified as PANEL create/adopt Product Master and Item.
- BC Item rows classified as ACCESSORY create/adopt Product Master only.
- ACCESSORY scope is strict: Item No. must match `^2[0-9]{7}$`.
- Non-panel/non-accessory BC Items are out of scope and ignored as worker summary-only data.
- Product Master rows created from BC are `PUBLISHED`, `everPublished = true`, and `isImported = false`.
- `isImported` is historical Excel-import metadata, not a BC ownership marker.
- BC-linked ownership is determined by nullable unique `externalKey`.
- Existing matching core rows are adopted/linked instead of blindly overwritten.
- BC-linked PANEL identity/descriptive/technical fields are locked in E-Ordering.
- BC-linked ACCESSORY `displaySpecification`, `unitOfMeasure`, and `unitWeightKg` are refreshed from BC on sync/import.
- Product Master create/delete are disabled for this PN revision through FE hiding and backend guards.

## BC API

Item and Item UOM are read from the BC Sales/Master company.

Company routing:

- Sales company: `BC_SALES_COMPANY_ID`.
- Item/Product Master uses Sales company.
- Production company is not used by this feature.

Item endpoint:

```http
GET /api/appCentric/actJGP/v2.0/companies({BC_SALES_COMPANY_ID})/actJGPItems
```

Item UOM endpoint:

```http
GET /api/appCentric/actJGP/v2.0/companies({BC_SALES_COMPANY_ID})/actJGPItemUOMs
```

Rules:

- Follow BC `@odata.nextLink`; do not rebuild skip tokens manually.
- Do not put BC rows into Redis job payload.
- Keep raw/current in-scope BC snapshots in local reference tables.
- Search/import endpoints must be bounded.

Confirmed Item fields:

| Field | Type | Max Length | Nullable | Usage |
|---|---|---:|---|---|
| `id` | `Edm.Guid` | - | yes | BC system id; audit/reference only. |
| `no` | `Edm.String` | 20 | no | BC Item No.; primary BC business key. |
| `description` | `Edm.String` | 100 | yes | Product name candidate for new rows. |
| `description2` | `Edm.String` | 50 | yes | ACCESSORY display specification source. |
| `baseUOM` | `Edm.String` | 10 | yes | ACCESSORY `unitOfMeasure`; PANEL raw/reference only. |
| `uom2nd` | `Edm.String` | 10 | yes | Raw/reference only. |
| `unitPrice` | `Edm.Decimal` | - | yes | Raw/reference only. |
| `thickness` | `Edm.Decimal` | - | yes | PANEL technical dimension. |
| `hollow` | `Edm.Decimal` | - | yes | PANEL hollow count. |
| `diameter` | `Edm.Decimal` | - | yes | PANEL hollow diameter. |
| `width` | `Edm.Decimal` | - | yes | PANEL width. |
| `length` | `Edm.Decimal` | - | yes | PANEL concrete Item length. |
| `wiredNonWired` | `Edm.String` | 4 | yes | Raw/reference; tail mapping remains authoritative. |
| `kgPerM2` | `Edm.Decimal` | - | yes | PANEL dry weight source for new Product Master; ACCESSORY unit weight source. |
| `panel` | `Edm.String` | 20 | yes | Raw/reference. |
| `remarks` | `Edm.String` | 50 | yes | Notes candidate for new rows only. |
| `productionBOMNo` | `Edm.String` | 20 | yes | Raw/reference for future production mapping. |
| `routingNo` | `Edm.String` | 20 | yes | Raw/reference for future production mapping. |

Confirmed Item UOM fields:

| Field | Type | Max Length | Nullable | Usage |
|---|---|---:|---|---|
| `itemNo` | `Edm.String` | 20 | no | BC Item No.; key part. |
| `code` | `Edm.String` | 10 | no | UOM code; key part. |
| `qtyPerUOM` | `Edm.Decimal` | - | yes | PANEL reference only. |
| `uoM2nd` | `Edm.Boolean` | - | yes | PANEL reference only. |
| `cubage` | `Edm.Decimal` | - | yes | PANEL reference only. |
| `weight` | `Edm.Decimal` | - | yes | PANEL reference only; not used for ACCESSORY mapping. |
| `thickness` | `Edm.Decimal` | - | yes | PANEL reference only. |
| `width` | `Edm.Decimal` | - | yes | PANEL reference only. |
| `length` | `Edm.Decimal` | - | yes | PANEL reference only. |

Search filters verified against BC UAT:

| Field / Expression | Status |
|---|---|
| `no eq '10000001'` | OK |
| `startswith(no,'PC')` | OK |
| `contains(no,'070')` | OK |
| `thickness eq 70` | OK |
| `hollow eq 8` | OK |
| `diameter eq 40` | OK |
| `width eq 600` | OK |
| `length eq 100` | OK |
| `wiredNonWired eq 'Non-Wired'` | OK |
| `thickness eq 70 and hollow eq 8 and diameter eq 40 and width eq 600 and length eq 100` | OK |

Search rules used by E-Ordering:

- Item No.: `startswith(no, '<VALUE>')`; backend uppercases the input.
- Description: `description eq '@*<value>*'` for BC case-insensitive partial search.
- Thickness, hollow, diameter, width, and length: numeric exact equality.
- Wired/Non-Wired: `wiredNonWired eq '<value>'`.
- Multiple filled fields are combined with `and`.

## E-Ordering API

Sync endpoints:

```http
POST /v1/bc/master-sync/items
GET /v1/bc/master-sync/items/status
```

Import endpoints:

```http
GET /v1/bc/items/search
POST /v1/bc/items/import
GET /v1/bc/items/import/:jobId/status
```

Product Master Admin behavior:

| Endpoint | Status | Behavior |
|---|---|---|
| `GET /v1/product-masters` | Active | Product Master list; includes derived `source`. |
| `GET /v1/product-masters/:id` | Active | Product Master detail; includes derived `source`. |
| `POST /v1/product-masters` | Disabled by config for PN revision | Backend guard rejects when disabled. |
| `PUT /v1/product-masters/:id` | Active with BC-linked restrictions | BC-owned fields are rejected for BC-linked rows. |
| `DELETE /v1/product-masters/:id` | Disabled/guarded | Backend rejects when disabled and also blocks BC-linked rows. |
| bulk delete/restore | Guarded | BC-linked rows cannot be deleted; create/delete lifecycle is disabled for PN revision. |

Manual import search query:

| Query Field | Type / Limit | Nullable | Rule |
|---|---:|---:|---|
| `no` | string, max 20 | yes | BC Item No prefix search with `startswith(no, '<VALUE>')`; backend uppercases the input. |
| `description` | string, max 100 | yes | BC case-insensitive partial search with `description eq '@*<value>*'`. |
| `thickness` | integer, 0-999 | yes | Numeric equality. |
| `hollow` | integer, 0-255 | yes | Numeric equality. |
| `diameter` | integer, 0-255 | yes | Numeric equality. |
| `width` | integer, 0-999 | yes | Numeric equality. |
| `length` | integer, 0-65535 | yes | Numeric equality. |
| `wiredNonWired` | string, max 20 | yes | Exact string equality. |
| `limit` | integer, 1-50 | yes | Default 20. |

Manual import payload:

| Field | Type | Nullable | Rule |
|---|---|---:|---|
| `itemNos` | `string[]` | no | Required; uppercase-normalized; min 1, max 5; each max 20 chars. |

## Local Storage

### `tb_product_master`

Local Product Master core table.

Important BC-related columns:

- `category`: `PANEL` or `ACCESSORY`.
- `code`: local generated Product Master code; unique.
- `externalKey`: nullable unique BC source marker, format `BC:PRODUCT:{productMasterCode}`.
- `source`: derived response value, not a DB column; `BC` when `externalKey IS NOT NULL`.
- `isImported`: historical Excel-import flag; not BC ownership.
- PANEL fields: `panelType`, dimensions, `wireType`, `wiredCode`, `dryWeightPerM2`, length config.
- ACCESSORY fields: `displaySpecification`, `unitOfMeasure`, `unitWeightKg`.

### `tb_item`

Local concrete Item table.

Important BC-related columns:

- `itemCode`: local generated Item code; unique.
- `ProductMasterId`: FK to Product Master.
- `lengthMm`: concrete PANEL length.
- `stockPcs`: local cached stock.
- `externalKey`: nullable unique BC source marker, format `BC:ITEM:{bcItemNo}`.

### `tb_bc_items`

Local BC Item reference cache for in-scope rows.

Store:

- Valid PANEL rows.
- Actionable invalid PANEL candidates that need warning/error visibility.
- Valid ACCESSORY rows.

Do not store:

- Non-panel/non-accessory rows.

### `tb_bc_item_uoms`

Local BC Item UOM reference cache.

Store valid PANEL Item UOM rows only.

Do not store:

- ACCESSORY Item UOM rows.
- Non-scope/orphan Item UOM rows.

### `tb_bc_sync_logs`

Generic sync/import anomaly log.

For Item/Product Master:

- `entityType`: `ITEM`.
- `externalKey`: BC source marker when available.
- `externalNo`: BC Item No.
- `status`: `SYNCED`, `MERGED`, `CONFLICT`, `FAILED`, or `SKIPPED`.
- `reasonCode`: stable machine-readable reason.
- `message`: sanitized human-readable detail.
- `localEntityId`: local Product Master or Item id when available.

Row-level success logs are suppressed by default. Actionable warnings/errors remain persisted.

## Field Mapping

### PANEL

| BC Source | Local Target | Rule |
|---|---|---|
| BC Item row | `tb_product_master` | Group by generated Product Master identity; create/adopt Product Master. |
| BC Item row | `tb_item` | Create/adopt concrete Item by generated Item code and length. |
| `no` | `tb_bc_items.no`, `tb_item.externalKey` | Store raw BC key; Item source marker is `BC:ITEM:{no}`. |
| `description` | Product Master `name` | Used for newly created canonical Product Master; preserved on adoption. |
| `description2` | Product Master `description` candidate | Reference only for most flows; excluded from group mismatch because it may embed length. |
| `baseUOM` | `tb_bc_items.baseUOM` | Reference only for PANEL; local core `unitOfMeasure = PC`. |
| `uom2nd` | `tb_bc_items.uom2nd` | Reference only. |
| `unitPrice` | `tb_bc_items.unitPrice` | Reference only. Pricing should come from BSO/SO flow unless changed later. |
| `thickness` | `thicknessMm` | Must be integer and in local range. |
| `hollow` | `hollowCount` | Must be integer and in local range. |
| `diameter` | `diameterMm` | Must be integer and in local range. |
| `width` | `widthMm` | Must be integer and in local range. |
| `length` | `tb_item.lengthMm` | Concrete Item length. |
| `kgPerM2` | `dryWeightPerM2` | Used on Product Master create; preserved on PANEL adoption. |
| `remarks` | `notes` candidate | Used on create only; local notes are preserved later. |
| Item UOM rows | `tb_bc_item_uoms` | Store valid PANEL UOM references only. |

Panel core rules:

- Local Product Master code is generated from BC dimension fields and wire tail.
- Local Item code is generated from BC dimension fields, length, and wire tail.
- BC Item `no` is not copied directly to local `itemCode`.
- BC dimension fields are the source of truth; fixed-position parsing mismatch from `no` logs `BC_CODE_DIMENSION_MISMATCH` but does not block merge when fields are valid.
- `lengthStepMm = 50`.
- `minLengthMm` and `maxLengthMm` are derived from synced Item lengths and may be expanded on re-sync.
- PANEL `unitOfMeasure = PC` because E-Ordering order quantity is pieces.

### ACCESSORY

| BC Source | Local Target | Rule |
|---|---|---|
| BC Item row matching `^2[0-9]{7}$` | `tb_product_master` | Create/adopt ACCESSORY Product Master only. |
| `no` | Product Master `code`, `tb_bc_items.no` | Accessory code uses BC Item No. when safe. |
| `description` | Product Master `name` | Used for newly created row; preserved on adoption. |
| `description2` | Product Master `displaySpecification` | Use BC `description2`; if null/blank, store `''`; no fallback to `description`. Refresh on sync/import. |
| `baseUOM` | Product Master `unitOfMeasure` | Use BC Item `baseUOM`. Refresh on sync/import. |
| `kgPerM2` | Product Master `unitWeightKg` | Use when positive; otherwise `0`. Refresh on sync/import. |
| Item UOM rows | - | Do not store; ignored as summary-only data. |

Accessory guardrails:

- Do not create `tb_item` for ACCESSORY in the current BC sync flow.
- Do not use Item UOM priority or Item UOM `weight` for ACCESSORY mapping.
- Order weight for ACCESSORY uses `unitWeightKg * quantity`, so UOM and weight basis must stay aligned.

### Panel Prefix Mapping

| BC Prefix | Local `panelType` | Product Master Prefix | Item Prefix |
|---|---|---|---|
| `PC`, `PS` | `XS` | `PX` | `PC` / `PS` |
| `PW` | `XS_WATERPROOF` | `PW` | `PW` |
| `PL` | `XS_L_SHAPE` | `PL` | `PL` |
| `PT` | `XS_T_SHAPE` | `PT` | `PT` |
| `ZC`, `ZS` | `X3` | `ZX` | `ZC` / `ZS` |
| `ZW` | `X3_WATERPROOF` | `ZW` | `ZW` |
| `ZL` | `X3_L_SHAPE` | `ZL` | `ZL` |
| `ZT` | `X3_T_SHAPE` | `ZT` | `ZT` |
| `YC`, `YS` | `X2` | `YX` | `YC` / `YS` |
| `YW` | `X2_WATERPROOF` | `YW` | `YW` |
| `YL` | `X2_L_SHAPE` | `YL` | `YL` |
| `YT` | `X2_T_SHAPE` | `YT` | `YT` |
| `XC`, `XS` | `X1` | `XX` | `XC` / `XS` |
| `XW` | `X1_WATERPROOF` | `XW` | `XW` |
| `XL` | `X1_L_SHAPE` | `XL` | `XL` |
| `XT` | `X1_T_SHAPE` | `XT` | `XT` |
| `UC`, `US` | `UL` | `UX` | `UC` / `US` |
| `UW` | `UL_WATERPROOF` | `UW` | `UW` |
| `UL` | `UL_L_SHAPE` | `UL` | `UL` |
| `UT` | `UL_T_SHAPE` | `UT` | `UT` |

Deferred prefixes:

| BC Prefix | Current Behavior |
|---|---|
| `PG` | `UNKNOWN_PANEL_PREFIX`; skip core merge. |
| `YG` | Ignored/skipped per PM. |
| `ZG`, `XG`, `UG`, other `*G` variants | `UNKNOWN_PANEL_PREFIX`; skip core merge until confirmed. |

### Wire Tail Mapping

| BC Tail | Local `wireType` | Local `wiredCode` |
|---|---|---|
| `W30/W45/W54/W60` | `WIRED` | `30/45/54/60` |
| `V30/V45/V54/V60` | `V_SHAPE` | `30/45/54/60` |
| `T30/T45/T54/T60` | `TWELVE` | `30/45/54/60` |
| `F30/F45/F54/F60` | `REAR` | `30/45/54/60` |
| `N00` | `NON_WIRE` | `00` |
| `NV` | `NON_WIRE_V` | `00` |
| `N0V` | `NON_WIRE_V_GROOVE` | `00` |

Unsupported/anomaly tails are skipped with `UNKNOWN_WIRE_TAIL`.

## Sync Flow

Manual/scheduled full Item sync pulls Item UOM and Item data from BC.

Backend flow:

1. `POST /v1/bc/master-sync/items` creates a BC integration run.
2. Backend enqueues `BC_MASTER_PULL_SYNC` with sync domain `ITEM`.
3. Queue deduplication id is `bc-pull-sync:ITEM`.
4. Backend status endpoint reads BullMQ state for ITEM-domain jobs.

Worker flow:

1. Fetch Item UOM pages by following `@odata.nextLink`.
2. Index valid Item UOM rows by `itemNo`.
3. Fetch Item pages by following `@odata.nextLink`.
4. Process Item rows in chunks.
5. Normalize rows into PANEL, ACCESSORY, actionable invalid panel, or unsupported.
6. Keep only in-scope reference rows.
7. Load existing Product Master and Item rows using set-based `IN` lookups.
8. Build deterministic in-memory merge plan.
9. Apply reference upserts, core creates/adoptions, range updates, accessory refreshes, and logs in one transaction per chunk.
10. Update integration run summary.

Add/update/missing rules:

- New valid PANEL: create Product Master and Item.
- Existing valid PANEL identity: adopt/link; preserve PANEL business fields; expand min/max length when needed.
- New valid ACCESSORY: create Product Master only.
- Existing valid ACCESSORY identity: adopt/link; refresh `displaySpecification`, `unitOfMeasure`, and `unitWeightKg`.
- Unsupported non-panel/non-accessory: no reference/core/log row; summary counter only.
- Missing from BC after full sync: stale Product Master cleanup is deferred; do not auto-delete/inactivate.

Core field update policy:

| Scenario | Updated / Refreshed | Preserved / Not Updated |
|---|---|---|
| New PANEL | Create Product Master from normalized BC fields, generated local code/display, `status = PUBLISHED`, `everPublished = true`, `isImported = false`; create concrete Item from generated item code and BC length. | - |
| Existing PANEL / adopted | Attach/update `externalKey`; update timestamps; expand `minLengthMm` and `maxLengthMm` only when new BC lengths extend the range. | Product Master `status`, `notes`, `ImageUploadId`, `name`, `description`, `dryWeightPerM2`, technical identity fields, `unitOfMeasure`, `unitWeightKg`; Item `stockPcs` and existing relations. |
| New ACCESSORY | Create Product Master from BC `no`, `description`, `description2`, `baseUOM`, and `kgPerM2`; set `status = PUBLISHED`, `everPublished = true`, `isImported = false`. | No `tb_item` row is created. |
| Existing ACCESSORY / adopted | Attach/update `externalKey`; update timestamps; refresh `displaySpecification`, `unitOfMeasure`, and `unitWeightKg` from BC. | Product Master `status`, `notes`, `ImageUploadId`, `name`, `description`, `category`, and `code`. |
| Missing from BC | No core update. | Existing Product Master and Item stay unchanged; no auto-delete and no auto-inactivate. |
| Soft-deleted local Product Master | Reference sync may continue when applicable; persist actionable skip log. | Core Product Master/Item merge is skipped; no restore and no field updates. |

Soft-deleted Product Master rule:

- Reference sync may continue when applicable.
- Core Product Master/Item merge is skipped.
- Do not restore automatically.
- Search/import status is `SKIPPED`.
- Persist `SOFT_DELETED_PRODUCT_MASTER` when actionable.

## Import Flow

Frontend uses `Import From BC` in Product Master list.

Search behavior:

- UI uses modal search.
- Search runs only when user clicks `Search`.
- FE calls BE only; FE never calls BC directly and never receives BC credentials.
- Backend calls BC synchronously with bounded OData filters and `$top = limit + 1`.
- Backend annotates each BC row with local status using set-based DB lookups.

Search result status:

| Status | Meaning |
|---|---|
| `NEW` | Supported PANEL/ACCESSORY row is importable and no matching active local core row exists. |
| `IMPORTED` | Matching active Product Master/Item already exists. |
| `CONFLICT` | Matching local code/source exists but normalized identity differs. |
| `SKIPPED` | Unsupported, unresolved, or matching Product Master is soft-deleted. |

PANEL search preview may include:

- `normalizedProductCode`
- `normalizedItemCode`
- `hasDimensionMismatch`

Import rules:

- Max 5 selected Item Nos per action.
- Backend validates and uppercase-normalizes `itemNos`.
- Backend creates one batch job in queue `BC_ITEM_IMPORT`.
- Import dedupe uses scalar active-run reference:
  - `referenceType = IMPORT_BATCH`
  - `referenceId = sha256(deduplicationId)`
- Job payload contains selected Item Nos only.
- Worker refetches selected BC Items and related Item UOM rows.
- Worker uses the same normalization/planner/apply flow as full sync.
- FE polls status every 5 seconds for up to 60 seconds.
- Polling timeout does not cancel the worker job.

Debug mode:

- Optional FE dummy scenarios are gated by `VITE_BC_ITEM_IMPORT_DEBUG_ENABLED=true`.
- Debug mode must not call backend, BC, Redis, or DB.

## Admin UI Behavior

Product Master list:

- Shows `Sync From BC`.
- Shows `Import From BC`.
- Does not show raw `externalKey`, `source`, or `isImported` in main MVP UI.

Product Master detail/edit:

- Use the derived source semantics from Local Storage: `source` comes from `externalKey`, while `isImported` means historical Excel import only.

BC-linked editability:

| Field Group | BC-linked PANEL | BC-linked ACCESSORY |
|---|---|---|
| Category/code/source identity | Disabled | Disabled |
| Name/description/display spec | Disabled | Disabled |
| PANEL dimensions/wire/length config | Disabled | N/A |
| `dryWeightPerM2` | Disabled | N/A |
| `unitOfMeasure` | Disabled | Editable in FE but refreshed from BC on sync/import |
| `unitWeightKg` | N/A | Editable in FE but refreshed from BC on sync/import |
| `status` | Editable | Editable |
| `notes` | Editable | Editable |
| `ImageUploadId` | Editable | Editable |

Create/delete:

- FE hides/disables Product Master create/delete for this PN revision.
- Backend guard remains the source of truth.
- Backend also blocks delete for BC-linked Product Master rows.

## Idempotency And Keys

External keys:

| Table | Column | Value Format |
|---|---|---|
| `tb_product_master` | `externalKey` | `BC:PRODUCT:{productMasterCode}` |
| `tb_item` | `externalKey` | `BC:ITEM:{bcItemNo}` |

Natural keys:

| Object | Idempotency Key |
|---|---|
| BC Item reference | `tb_bc_items.no` |
| BC Item UOM reference | `tb_bc_item_uoms.itemNo + code` for valid PANEL UOM rows only |
| Product Master | `tb_product_master.code` |
| Item | `tb_item.itemCode` |
| Manual import batch | SHA-256 hash of sorted unique selected Item Nos |

Merge behavior:

1. Create when generated local identity does not exist.
2. Adopt when generated local identity exists and identity matches.
3. Conflict when generated local identity exists but identity differs.
4. Skip core merge when matching Product Master is soft-deleted.

Do not use `isImported` for BC idempotency.

## Performance Notes

- No per-row BC HTTP calls.
- No per-row DB read/write loops.
- Full pull follows BC `@odata.nextLink`.
- Worker uses chunks and set-based `WHERE IN` lookups.
- Worker applies bulk upsert/update/create patterns.
- Worker uses one transaction per processed chunk.
- Redis job payloads stay small; only run/job metadata and selected Item Nos are queued.
- Manual search requires at least one field and caps result limit to 50.
- Manual import is capped at 5 Item Nos per action.
- Row-level success logs are suppressed by default with `BC_SYNC_VERBOSE_SUCCESS_LOG=false`.
- Progress logs can remain enabled through worker env:
  - `BC_SYNC_PROGRESS_LOG_ENABLED=true`
  - `BC_SYNC_PROGRESS_LOG_EVERY_CHUNKS=5`
- Unsupported non-scope rows are counted in worker summary only; no DB log noise.

Worker-only summary counters:

- `unsupportedItemsIgnored`
- `unsupportedItemUomsIgnored`
- `panelItemReferencesPlanned`
- `accessoryItemReferencesPlanned`
- `panelItemUomReferencesPlanned`

These counters do not require new `tb_bc_integration_runs` columns.

## Sync Reason Codes

| Reason Code | Status | Meaning |
|---|---|---|
| `BC_ITEM_REFERENCE_UPSERTED` | `SYNCED` | BC Item reference upserted; success log suppressed by default. |
| `BC_ITEM_UOM_REFERENCE_UPSERTED` | `SYNCED` | BC Item UOM reference upserted; success log suppressed by default. |
| `PRODUCT_MASTER_CREATED` | `SYNCED` | Product Master created from BC. |
| `PRODUCT_MASTER_ADOPTED` | `MERGED` | Existing Product Master linked to BC. |
| `ITEM_CREATED` | `SYNCED` | PANEL Item created from BC. |
| `ITEM_ADOPTED` | `MERGED` | Existing Item linked to BC. |
| `ACCESSORY_CREATED` | `SYNCED` | ACCESSORY Product Master created from BC. |
| `ACCESSORY_ADOPTED` | `MERGED` | Existing ACCESSORY Product Master linked to BC. |
| `UNKNOWN_PANEL_PREFIX` | `SKIPPED` | BC panel prefix is not mapped or is deferred. |
| `INVALID_PAYLOAD` | `SKIPPED` | Payload cannot safely merge to core. |
| `MISSING_ITEM_NO` | `SKIPPED` | BC Item `no` is missing/invalid. |
| `INVALID_ITEM_UOM_KEY` | `SKIPPED` | BC Item UOM key is missing/invalid. |
| `INVALID_DIMENSION` | `SKIPPED` | PANEL dimension is missing or non-integer. |
| `DIMENSION_OUT_OF_RANGE` | `SKIPPED` | PANEL dimension exceeds local range. |
| `UNKNOWN_WIRE_TAIL` | `SKIPPED` | Wire tail cannot be mapped. |
| `BC_CODE_DIMENSION_MISMATCH` | `SYNCED` | BC Item No fixed-position parse differs from BC dimension fields. |
| `PRODUCT_MASTER_CONFLICT` | `CONFLICT` | Existing Product Master identity differs. |
| `ITEM_CONFLICT` | `CONFLICT` | Existing Item identity differs. |
| `GROUP_ATTRIBUTE_MISMATCH` | `SYNCED` | PANEL group has mixed descriptive attributes; `description2` is excluded. |
| `SOFT_DELETED_PRODUCT_MASTER` | `SKIPPED` | Matching Product Master is soft-deleted. |

## Assumptions

- BC Item `no` is stable enough for reference and Item external key linkage.
- BC dimension fields are authoritative for PANEL code generation.
- Accessory scope remains exactly `2` plus 7 digits.
- Product Master rows from BC should be published by default.
- Stale cleanup for Product Master rows missing from BC is deferred.
- `*G` panel variants remain deferred/skipped until PM/BC confirms their business meaning.
- ACCESSORY `description2` is the display specification source; blank stays blank.

## Open Questions / Follow-Ups

- Deferred `PG`, `YG`, `ZG`, `XG`, `UG`, and other `*G` prefixes: map, ignore forever, or handle as a new product family.
- Delta sync: confirm whether BC can provide a modified timestamp or delta endpoint so large full pulls are not required forever.
- Stale cleanup: decide whether BC-linked products missing from BC should stay unchanged, become `INACTIVE`, or require manual review.
- Item UOM conversion: confirm whether SO staging, production output, or inventory balance will need conversion beyond reference/audit.
- Large-volume tuning: revisit page/chunk/log settings after UAT/prod evidence; current worker patterns are already chunked and set-based.

## Implementation Pointers

Use this as a quick map before auditing code. Keep detailed business rules in this document and local Product Master rules in `../../item/product-master-item.md`.

| Area | Purpose | Files |
|---|---|---|
| Backend API | Exposes sync, status, BC Item search, selected import, and import status endpoints. | `src/controllers/api/BcIntegrationController.ts` |
| Backend Item sync use cases | Enqueue full Item sync and selected Item import; read BullMQ/run status; search BC Items defensively. | `src/usecases/bcIntegration/item/*` |
| Backend queue/config | Queue payload contract, deduplication, and env-driven BC config. | `src/jobs/BcPullSyncJob.ts`, `src/queues/QueueDeduplication.ts`, `src/config/BcIntegrationConfig.ts` |
| Backend domain rules | Product Master/Item code generation, wire parsing, schema enum, source marker, and delete guard. | `src/usecases/productMaster/ProductMasterHelper.ts`, `src/helpers/ItemHelper.ts`, `src/helpers/ProductWireHelper.ts`, `src/schemas/ProductMasterSchema.ts`, `src/usecases/productMaster/helpers/ProductMasterDeleteGuardHelper.ts` |
| Backend tests | API/use case and local code-generation regression coverage. | `tests/unit/usecases/bcIntegration/*Item*.test.ts`, `tests/unit/helpers/productMaster/productMasterHelper.test.ts`, `tests/unit/helpers/item/itemHelper.test.ts`, `tests/integration/usecases/productMaster/*`, `tests/integration/usecases/item/*` |
| Worker entry points | BullMQ selected import and full sync dispatch. | `src/handlers/bc/bcPullSync.handler.ts`, `src/handlers/bc/bcItemImport.handler.ts`, `src/handlers/bc/itemPullSync/index.ts` |
| Worker sync internals | BC payload normalization, PANEL/ACCESSORY classifier, merge planner, set-based DB apply, and shared types. | `src/handlers/bc/itemPullSync/helpers.ts`, `src/handlers/bc/itemPullSync/planner.ts`, `src/handlers/bc/itemPullSync/db.ts`, `src/handlers/bc/itemPullSync/types.ts` |
| Worker constants/config | Sync domain, reason codes, env-driven chunk/log behavior, and BC client setup. | `src/constants/BcIntegrationConstants.ts`, `src/config/index.ts`, `src/services/bc/*` |
| Worker tests | Classifier, planner, DB apply, and handler regression coverage. | `tests/unit/handler/bc/itemPullSync/helpers.test.ts`, `tests/unit/handler/bc/itemPullSync/planner.test.ts`, `tests/unit/handler/bc/itemPullSync/db.test.ts`, `tests/unit/handler/bc/itemPullSync/handler.test.ts`, `tests/unit/handler/bc/bcItemImport.handler.test.ts` |
| FE Product Master UI | Product Master list, Sync From BC action, Import From BC modal, detail, add/edit behavior, and locked BC-linked fields. | `app/routes/_dashboard.master-data.product._index/*`, `app/routes/_dashboard.master-data.product.$id._index/*`, `app/routes/_dashboard.master-data.product.add/*`, `app/routes/_dashboard.master-data.product.$id.edit._index/*` |
| FE code-generation consumers | Forms that derive concrete Item code from Product Master code + length. | `app/routes/_dashboard.inventories.qr-generator.add/*`, `app/routes/_dashboard.orders.create-order/*`, `app/routes/_dashboard.orders.order-list-and-tracking.$id.edit._index/*`, `app/routes/_dashboard.inventories.adjustment._index/*` |
| FE generated API types | SDK models generated from backend Swagger; do not edit manually unless fixing generated type usage in app code. | `app/sdk/model/*product-master*`, `app/sdk/model/*bc-items*` |

## Testing

Manual Product Master FE smoke:

- `../testing/product-master/product-master-bc-sync-fe-smoke-test.md`

Classifier/UOM/storage smoke:

- `../testing/product-master/item-product-master-classifier-uom-storage-smoke-test.md`

Invalid pattern SQL helper:

- `../testing/product-master/item-invalid-pattern-summary.sql.txt`

BC direct smoke:

- `../http/bc-item.http`

Local domain SOT:

- `../../item/product-master-item.md`
