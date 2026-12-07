# Item/Product Master BC Classifier, UOM, and Storage Smoke Test

Purpose: manual/e2e smoke checklist for completed Item/Product Master BC sync revisions:

- Classifier/UOM revision: PANEL vs ACCESSORY classification, ACCESSORY `baseUOM`/`kgPerM2` mapping.
- Reference storage optimization: store only in-scope Item/UOM references and suppress non-scope row-level log noise.
- ACCESSORY display specification revision: ACCESSORY `displaySpecification` follows BC Item `description2`.

Scope: local/UAT backend + worker + DB behavior. FE visual smoke is tracked separately.

Source of truth:

- BC sync/import behavior: `../../features/item-product-master-bc-sync.md`
- Local Product Master/Item domain behavior: `../../../item/product-master-item.md`

## Test Samples

Use local DB only for Codex-run checks.

| Sample Type | Item No. | Expected Scope | Notes |
| --- | --- | --- | --- |
| Valid PANEL | `PC07040086000100N00` | PANEL | ProductMaster + Item, plus PANEL UOM reference rows. |
| Valid ACCESSORY | `20000015` | ACCESSORY | Pattern `2` + 7 digits; ProductMaster only. |
| Non-scope Item | `40000004` | unsupported/non-scope | No reference/core/log rows from import/sync. |
| Special PANEL Prefix | real `PW/PL/PT/YW` row | supported PANEL | ProductMaster + Item with dedicated special panel type/prefix. |
| Deferred `G` Prefix | real `PG/YG/*G` row | actionable invalid PANEL | Skipped until PM/BC confirms the business meaning. |

## Responsibility Split

Codex can run end-to-end:

- [x] Login API check.
- [x] Backend BC Item search check.
- [x] Local DB baseline for selected samples.
- [x] Selected Item import e2e, if user approves write operation.
- [x] Import status polling.
- [x] Local DB verification after import.
- [x] Selected re-import idempotency check.

User runs manually:

- [x] Any DB cleanup/reset. Cleanup is user-owned and intentionally not scripted here.
- [x] Backend/worker restart if needed.
- [x] Full Item sync / `Sync From BC`.
- [x] Full Item sync re-run for idempotency.

Codex verifies after user-run steps:

- [x] Before/after count comparison.
- [x] Sample-specific DB behavior.
- [x] Duplicate checks.
- [x] Latest ITEM run status/counters.
- [x] Checklist and implementation-plan status updates after evidence is available.

## Prerequisites

- [ ] Backend is running with latest backend branch.
- [ ] Worker is running with latest worker branch.
- [ ] Backend and worker point to the same local DB and Redis.
- [ ] BC OAuth/API env is configured.
- [ ] Login with `admin@gmail.com` works.
- [ ] Worker env keeps default production-safe logging:
  - [ ] `BC_SYNC_VERBOSE_SUCCESS_LOG=false`
  - [ ] `BC_SYNC_PROGRESS_LOG_ENABLED=true`
  - [ ] `BC_SYNC_PROGRESS_LOG_EVERY_CHUNKS` set to a positive integer.

## Phase A - Codex-Run Targeted E2E

This phase is fast and does not require full BC pull sync.

### A1 Login, Health, and Readiness

Codex steps:

- [x] Check `/healthz`.
- [x] Check `/readyz`.
- [x] Login via `/v1/auth/login`.

Expected:

- [x] Health returns `200`.
- [x] Readiness returns `database=connected` and `redis=connected`.
- [x] Login returns `200`.

### A2 Search Selected Samples

Codex steps:

- [x] Search PANEL sample through backend `GET /v1/bc/items/search`.
- [x] Search ACCESSORY sample through backend `GET /v1/bc/items/search`.
- [x] Search non-scope sample through backend `GET /v1/bc/items/search`.
- [x] Search one supported special-prefix sample if needed/available.
- [x] Search one deferred `G` prefix sample if needed/available.

Expected:

- [x] PANEL sample is searchable and has local status `NEW`, `IMPORTED`, or `CONFLICT`.
- [x] ACCESSORY sample is searchable and not treated as PANEL.
- [x] Non-scope sample is searchable but `SKIPPED`/non-selectable in FE contract.
- [x] Supported special-prefix sample is importable/imported using the mapped special panel type.
- [x] Deferred `G` prefix sample is `SKIPPED`/non-selectable or otherwise unresolved until mapped.

### A3 Baseline Selected Samples

Codex steps:

- [x] Query selected sample rows in `tb_bc_items`.
- [x] Query selected sample rows in `tb_bc_item_uoms`.
- [x] Query selected sample ProductMaster and Item rows.
- [x] Query selected sample `tb_bc_sync_logs`.

Expected:

- [x] Existing rows are recorded before import.
- [x] If rows already exist, targeted E2E validates adoption/idempotency instead of create-from-zero.

### A4 Selected Import

Requires explicit user approval because it enqueues a write job.

Codex steps:

- [x] Trigger selected import for safe sample set:
  - [x] `PC07040086000100N00`
  - [x] `20000015`
  - [x] optionally `40000004` only if API allows/direct queue test is desired.
- [x] Poll `/v1/bc/items/import/:jobId/status`.
- [x] Verify DB after completion.

Expected:

- [x] Valid PANEL is stored in `tb_bc_items`.
- [x] Valid PANEL UOM rows are stored in `tb_bc_item_uoms`.
- [x] Valid PANEL has BC-linked ProductMaster and BC-linked Item.
- [x] Valid ACCESSORY is stored in `tb_bc_items`.
- [x] Valid ACCESSORY has BC-linked ProductMaster.
- [x] Valid ACCESSORY does not create `tb_item`.
- [x] Valid ACCESSORY does not write new `tb_bc_item_uoms`.
- [x] Valid ACCESSORY `displaySpecification` uses BC Item `description2`; if missing/blank, it is `''`.
- [x] Valid ACCESSORY `unitOfMeasure` uses BC Item `baseUOM`.
- [x] Valid ACCESSORY `unitWeightKg` uses BC Item `kgPerM2`; if missing/not positive, it is `0`.
- [x] Non-scope direct queue, if tested, does not create reference/core/log rows.

### A5 Selected Re-Import Idempotency

Codex steps:

- [x] Import the same selected samples again.
- [x] Verify duplicate checks for selected samples.

Expected:

- [x] No duplicate `tb_bc_items.no`.
- [x] No duplicate `tb_bc_item_uoms.itemNo + code`.
- [x] No duplicate BC-linked ProductMaster `externalKey`.
- [x] No duplicate BC-linked Item `externalKey`.
- [x] Counts do not grow unexpectedly except allowed actionable warning logs.

## Phase B - User-Run Full Sync Smoke

Run this only after Phase A is safe.

User steps:

- [x] Cleanup/reset DB if user wants create-from-zero evidence.
- [x] Tell Codex before full sync so Codex can capture baseline counts.
- [x] Trigger full Item sync using FE `Sync From BC` or `POST /v1/bc/master-sync/items`.
- [x] Wait until worker queue is idle/completed.
- [x] Tell Codex when sync is done.

Codex verification:

- [x] Compare before/after counts:
  - [x] `tb_bc_items`
  - [x] `tb_bc_item_uoms`
  - [x] BC-linked ProductMaster
  - [x] BC-linked Item
  - [x] ITEM logs
  - [x] latest ITEM runs
- [x] Verify valid PANEL/reference/core behavior.
- [x] Verify valid ACCESSORY/reference/core behavior.
- [x] Verify non-scope rows do not bloat `tb_bc_items`, `tb_bc_item_uoms`, or `tb_bc_sync_logs`.
- [x] Verify latest worker summary/log evidence includes ignored counters when available.
- [x] Verify `tb_bc_integration_runs` counters use existing total/success/failed/skipped semantics.

Expected:

- [x] Full sync completes without failed worker job.
- [x] Storage scope matches the reference storage optimization decision.
- [x] Log noise is reduced for non-scope rows.

## Phase C - User-Run Full Sync Idempotency

User steps:

- [x] Trigger full Item sync once more.
- [x] Wait until worker queue is idle/completed.
- [x] Tell Codex when sync is done.

Codex verification:

- [x] Duplicate check: `tb_bc_items.no`.
- [x] Duplicate check: `tb_bc_item_uoms.itemNo + code`.
- [x] Duplicate check: BC-linked ProductMaster `externalKey`.
- [x] Duplicate check: BC-linked Item `externalKey`.
- [x] Compare core/reference count stability.

Expected:

- [x] No duplicate reference/core rows.
- [x] Re-run is idempotent.
- [x] Counts remain stable except legitimate newly available BC rows.

## Result

- [x] Phase A selected import e2e passed.
- [x] Phase B full sync smoke passed, if executed.
- [x] Phase C full sync idempotency passed, if executed.
- [x] Classifier/UOM revision verification is complete.
- [x] Reference-storage optimization verification is complete.
- [x] Current behavior is maintained in `../../features/item-product-master-bc-sync.md`.

## Evidence Notes

Phase A was run against local DB on 2026-08-11.

- Login, `/healthz`, and `/readyz` passed.
- Search results:
  - `PC07040086000100N00` -> `IMPORTED`
  - `20000015` -> `IMPORTED`
  - `40000004` -> `SKIPPED`
- Single selected imports passed:
  - PANEL job run IDs `41` and `44` succeeded with `itemUomReferenceRowsUpserted=2`.
  - ACCESSORY job run IDs `42` and `45` succeeded with `itemUomReferenceRowsUpserted=0` and `unsupportedItemUomsIgnored=1`.
  - Non-scope job run IDs `43` and `46` succeeded with `unsupportedItemsIgnored=1`, `unsupportedItemUomsIgnored=1`, and zero reference/log writes in worker summary.
- Duplicate checks for selected samples returned no rows.
- Existing local rows meant this smoke validated adoption/idempotency behavior, not create-from-zero behavior.
- ACCESSORY `unitWeightKg = kgPerM2` was revalidated after the classifier/UOM revision.
- ACCESSORY `displaySpecification = description2` was revalidated after the ACCESSORY display-spec source revision.
- Multi-item selected import passed after active-run dedupe fix:
  - Run ID `47`, job ID `7`, status `SUCCESS`.
  - Selected/found/missing: `3/3/0`.
  - `itemReferenceRowsUpserted=2` for PANEL + ACCESSORY.
  - `itemUomReferenceRowsUpserted=2` for PANEL UOM only.
  - `unsupportedItemsIgnored=1` and `unsupportedItemUomsIgnored=2` for non-scope rows.
  - `logsInserted=0`, `successLogsSuppressed=3`.
  - Run row uses `referenceType=IMPORT_BATCH`, confirming JSON-array active-run lookup is no longer used.

Phase B/C full sync was run against local DB on 2026-08-11.

- First full sync completed with `failed=0`, `conflicted=0`, `itemRowsFetched=47135`, `itemUomRowsFetched=90343`, `itemReferenceRowsUpserted=45170`, `itemUomReferenceRowsUpserted=77502`, `unsupportedItemsIgnored=1965`, `unsupportedItemUomsIgnored=12841`, `accessoryItemReferencesPlanned=16`, `panelItemUomReferencesPlanned=77502`.
- After full sync counts:
  - `tb_bc_items=45170`
  - `tb_bc_item_uoms=77502`
  - BC ProductMaster `164`
  - BC Item `38219`
  - ITEM sync logs `6533`
- Scope checks passed:
  - Unsupported numeric non-accessory references: `0`
  - ACCESSORY references: `16`
  - ACCESSORY UOM references: `0`
  - Non-accessory numeric UOM references: `0`
- Sample checks passed:
  - `20000015` ACCESSORY ProductMaster uses `unitOfMeasure=BAG`, `unitWeightKg=10.00`.
  - `PC07040086000100N00` PANEL has ProductMaster, Item, and PANEL UOM references.
  - `40000004` is not retained as in-scope reference after reset/full sync.
- Second full sync completed with `failed=0`, `conflicted=0`, `productCreatesPlanned=0`, `itemCreatesPlanned=0`, `accessoryCreatesPlanned=0`.
- Idempotency checks passed after second full sync:
  - `tb_bc_items=45170`
  - `tb_bc_item_uoms=77502`
  - BC ProductMaster `164`
  - BC Item `38219`
  - Duplicate groups for BC item refs, UOM refs, ProductMaster externalKey, and Item externalKey are all `0`.
- ITEM row-level warning logs are inserted per run for actionable issues only. After two full syncs, ITEM sync logs are `13066` because the same `6533` actionable warnings were logged again for the second run.

Additional validation was run against local DB on 2026-08-24 after the special panel type and ACCESSORY display-spec revisions.

- Latest ITEM sync run:
  - Run ID `69`
  - Domain/action: `ITEM` / `PULL`
  - Status: `PARTIAL_SUCCESS`
  - `failedCount=0`
  - `skippedCount=1152`
- Special panel prefix verification passed:
  - ProductMaster rows: `PW=6`, `PL=5`, `PT=6`, `YW=5`
  - Item rows: `PW=1749`, `PL=1550`, `PT=1551`, `YW=400`
  - Unsupported `G` prefixes in ProductMaster/Item core tables: `0`
  - `PG` rows remain logged as `UNKNOWN_PANEL_PREFIX` / `SKIPPED`.
- ACCESSORY display specification verification passed:
  - BC-linked active ACCESSORY rows checked: `16`
  - `displaySpecification` matched BC Item `description2`: `16`
  - Mismatch rows: `0`
  - `20000014` has BC `description2 = NULL` and ProductMaster `displaySpecification = ''`, as expected.
