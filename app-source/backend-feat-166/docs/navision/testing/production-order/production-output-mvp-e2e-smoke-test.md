# Production Output MVP Backend/Worker E2E Smoke Test

Resource/PO pull historical boundary - 20 November 2026: the combined Production Order/Resource sync and PO PULL retry cases below describe the earlier MVP. Full PO Pull is now retired; do not rerun those enqueue/retry cases. Use [the Yard guide](../../../production-planning/yard-configuration.md) for current behavior and [LOCAL Yard/Resource evidence](../../../smoke-test/yard-configuration-resource-sync-local-live-testing.md) for current verification. Earlier results remain historical; this note does not recertify other BC push/QR/stock cases.

Last executed: 2026-09-19

## Purpose

Verify the E-Ordering backend, database, BullMQ worker, Log Center, and Business Central path from Generate QR through Production Entry.

This document does not cover FE presentation. Use `production-output-fe-smoke-test.md` for UI checks and `create-production-order-bc-smoke-test.md` for direct BC contract evidence.

## Safety Rules

- Use only approved dummy UAT data.
- Enable BC write flags only in the intended test environment.
- Stop when a BC write result is ambiguous.
- Do not retry automatically after a Create Production Order or Production Entry create POST may have reached BC.
- Keep the Worker running only under the test operator's control.
- Do not treat one working item/resource/location combination as a global BC rule.

## Required Configuration

For the confirmed happy path:

```env
BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=true
BC_CREATE_PROD_ORDER_LOCATION_CODE=WHFG
BC_PRODUCTION_OUTPUT_PUSH_ENABLED=true
BC_PRODUCTION_ENTRY_NO_START=900000000
BC_PRODUCTION_ENTRY_NO_MAX=999999999
```

Select Actual Resource `M2-20` for the confirmed UAT item/setup.

## Latest Executed Result

| Check | Result |
|---|---|
| QR Batch | `BATCH-26090006` |
| BC Production Order | `PROD26-06428` |
| Bundle scan | Complete BC mapping returned |
| Stock In | `SUCCESS` |
| Production Entry outbox | `13`, `SUCCESS` |
| BC Production Entry No. | `900000003` |
| BC process response | `Posted Successfully` |
| Log Center | Run `109`, `SUCCESS` |

Conclusion: local entry range, QR Batch snapshot, outbox, queue dispatch, Worker push, BC process call, and Log Center lifecycle passed end to end.

Negative evidence:

- Item `ZC10040076002400N00` failed with `Item Journal Line does not exist`.
- It was not retried because the BC create/post outcome can be duplicate-sensitive.
- This is treated as a BC item/resource/location/routing setup issue, not an outbox, queue, or entry-number defect.

## TC-01 Pre-Check

Steps:

- [ ] Backend is running and healthy.
- [ ] Worker is connected to Redis and the intended database.
- [ ] Backend and Worker point to the same environment.
- [ ] BC OAuth and Production company configuration are valid.
- [ ] Latest migrations are applied.
- [ ] Test operator has an authenticated admin/internal token.

Expected:

- [ ] Backend, DB, Redis, Worker, and BC authentication are reachable.
- [ ] No unrelated pending BC write outbox is mistaken for this test.

## TC-02 Production Order And Resource Sync

Steps:

- [ ] Trigger the backend Production Order sync endpoint.
- [ ] Wait for `BC_PROD_ORDER_PULL_SYNC` Worker completion.
- [ ] Inspect the Log Center run.
- [ ] Inspect active rows in `tb_bc_released_prod_orders`, `tb_bc_released_prod_order_lines`, and `tb_bc_resources`.

Expected:

- [ ] Run finishes `SUCCESS` or an explained `PARTIAL_SUCCESS`.
- [ ] Current BC headers, lines, and Resources are active.
- [ ] Missing rows from the latest successful snapshot are inactive.
- [ ] Eligible panel lines have `ItemId`, `ProductMasterId`, and `localMatchStatus=MATCHED`.
- [ ] Pull/import anomaly details link to the run through `BcIntegrationRunId`.

## TC-03 Local Dropdown Contracts

Steps:

- [ ] Call the Production Order line dropdown without remaining-quantity filter.
- [ ] Call it with `hasPositiveRemainingQuantity=true`.
- [ ] Call it with `hasPositiveRemainingQuantity=false`.
- [ ] Call the Resource dropdown with and without search.

Expected:

- [ ] Dropdowns read local DB and do not call BC.
- [ ] Production Order lines are active, matched, and linked to published PANEL products.
- [ ] Remaining quantity changes only when the explicit filter is supplied.
- [ ] Resource dropdown returns active Resources only.

This validates the retained legacy selection capability. It is not the primary Generate QR happy path.

## TC-04 Generate QR Creates Local Batch And Create PO Outbox

Request uses the primary Product + Length path:

```json
{
  "ProductMasterId": "<panel-product-master-id>",
  "lengthMm": 2400,
  "bcProdOrderDueDate": "<YYYY-MM-DD>",
  "actualResourceCode": "M2-20",
  "bundles": [
    { "index": 1, "qty": 1 }
  ]
}
```

Steps:

- [ ] Submit `POST /v1/qr-batches` without `BcReleasedProdOrderLineId`.
- [ ] Inspect QR Batch, bundles, Create PO outbox, and Integration Run in DB.
- [ ] Inspect the queued `BC_PUSH_OUTBOX` job data.

Expected:

- [ ] QR Batch and bundles are created locally in one transaction.
- [ ] Actual Resource code/name are stored as QR Batch snapshots.
- [ ] QR Batch Create PO status is `PENDING`.
- [ ] One `PRODUCTION_ORDER_CREATE` outbox exists with source `QR_BATCH`.
- [ ] Idempotency key is `PRODUCTION_ORDER_CREATE:QR_BATCH:{qrBatchId}`.
- [ ] Outbox payload uses trusted local item/UOM conversion and configured location.
- [ ] Log Center run references the outbox.
- [ ] Queue job contains only small identifiers/context.

## TC-05 Worker Creates BC Production Order

Steps:

- [ ] Wait for `BC_PUSH_OUTBOX` to process the Create PO outbox.
- [ ] Inspect QR Batch, outbox, Log Center run, and local Released PO references.

Expected:

- [ ] QR Batch transitions `Pending -> Syncing -> Synced`.
- [ ] Worker creates one BC staging row and captures returned `entryNo`.
- [ ] Worker calls the BC process function.
- [ ] Worker reads its staging row back by the same `entryNo`.
- [ ] Success requires `created=true`, non-empty `createdDocumentNo`, and empty `errorMessage`.
- [ ] QR Batch stores final Production Order No., line No., item/UOM snapshots, and keeps Actual Resource snapshot.
- [ ] Local Released PO header/line references are upserted.
- [ ] Outbox and Log Center run finish `SUCCESS`.

Failure safety:

- [ ] Failure before BC create may become `RETRY_SCHEDULED` when classified retryable.
- [ ] Failure after BC create starts becomes terminal `FAILED`, preserving available `entryNo`, document number, and error.

## TC-06 Scan And Stock In

Steps:

- [ ] Scan one generated bundle after QR Batch Create PO status is `Synced`.
- [ ] Submit Stock In using `{ "bundleIds": ["<bundle-id>"] }`.
- [ ] Inspect Stock Movement, bundle status, Item stock, outbox, and Integration Run.

Expected:

- [ ] Scan response includes complete QR Batch BC mapping.
- [ ] Stock In request does not contain Actual Resource.
- [ ] Local Stock Movement and bundle/stock updates commit successfully.
- [ ] One `PRODUCTION_ENTRY` outbox is created for the Stock Movement.
- [ ] Outbox idempotency key is `PRODUCTION_ENTRY:STOCK_MOVEMENT:{stockMovementId}`.
- [ ] Payload uses QR Batch order/line/item/UOM/resource snapshots.
- [ ] Payload contains one backend-allocated Production Entry `entryNo`.
- [ ] `outputQuantity2nd` equals Stock In PCS.
- [ ] `outputQuantity` equals PCS multiplied by BC PC `qtyPerUOM`.
- [ ] Queue job is added after transaction commit with small job data.

## TC-07 Worker Posts Production Entry

Steps:

- [ ] Wait for Worker to process the Production Entry outbox.
- [ ] Inspect outbox identifiers/status and Log Center run.
- [ ] For an approved test, read the BC Production Entry and Released PO line directly.

Expected:

- [ ] Worker sends the backend-allocated positive `entryNo`.
- [ ] Returned `entryNo`, when present, matches the requested value.
- [ ] Worker calls `JGPIntegrationMgt_PostProductionEntry` with the same value.
- [ ] Outbox stores `bcEntryNo` and current `bcDocumentNo`.
- [ ] Outbox and Log Center run finish `SUCCESS` when the process function succeeds.
- [ ] Direct UAT readback can confirm `posted=true` and updated finished/remaining quantities.

Failure safety:

- [ ] Failure after create starts is terminal and is not auto-retried.
- [ ] Available BC identifiers are preserved for investigation.

## TC-08 Feature-Off Behavior

### Create Production Order Disabled

- [ ] Set `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=false`.
- [ ] Create QR through Product + Length.
- [ ] Confirm local QR Batch creation succeeds.
- [ ] Confirm no `PRODUCTION_ORDER_CREATE` outbox/run/job is created.

### Production Entry Disabled

- [ ] Set `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=false`.
- [ ] Stock In a BC-complete bundle.
- [ ] Confirm local Stock In succeeds.
- [ ] Confirm no `PRODUCTION_ENTRY` outbox/run/job is created.

Production Order/Resource pull sync must remain usable while Production Entry push is disabled.

## TC-09 Mapping And UOM Guards

### Partial BC Mapping

- [ ] Use a controlled QR Batch fixture with only some required BC snapshot fields.
- [ ] Submit Stock In.
- [ ] Confirm affected bundle fails with `BC_MAPPING_INCOMPLETE`.
- [ ] Confirm no local movement or Production Entry outbox is created for the failed bundle.

### Missing PC Conversion

- [ ] Use a controlled BC-complete fixture without valid `(itemNo, PC)` conversion.
- [ ] Submit Stock In with push enabled.
- [ ] Confirm affected bundle fails with `BC_PC_UOM_MISSING`.
- [ ] Confirm no Production Entry outbox is created for the failed bundle.

### Invalid Resource

- [ ] Create QR with an unknown `actualResourceCode`.
- [ ] Confirm backend rejects it and creates neither QR Batch nor outbox.

Do not corrupt shared UAT data to execute these tests. Prefer controlled local/test fixtures.

## TC-10 Legacy And Stock Out Regression

### Legacy Stock In

- [ ] Stock In a QR Batch with all BC mapping fields empty.
- [ ] Confirm local Stock In succeeds.
- [ ] Confirm no Production Entry outbox or Log Center push run is created.

### Stock Out

- [ ] Stock Out an eligible in-stock bundle.
- [ ] Confirm normal local behavior succeeds.
- [ ] Confirm no Production Entry outbox or BC push job is created.

## Result Summary

Latest primary happy path:

- [x] Create QR created a local QR Batch and Create PO outbox.
- [x] Worker created and read back a BC Released Production Order.
- [x] QR Batch stored complete BC order/line/resource mapping.
- [x] Stock In created a Production Entry outbox.
- [x] Worker posted Production Entry using local `900000000+` sequence range.
- [x] Log Center recorded successful Create PO and Production Entry lifecycles.
- [x] Known BC setup failure was preserved without unsafe retry.

Remaining limitations are maintained in `../../features/production-output.md`.

