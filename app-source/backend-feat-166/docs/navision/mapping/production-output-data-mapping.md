# Production Output Data Mapping

Last verified: 2026-09-22

## Purpose

This is the current field-level mapping for BC Production Order sync, Generate QR Create Production Order, QR Batch snapshots, and Stock In Production Entry.

Source priority:

1. Current E-Ordering backend and worker implementation.
2. Live BC metadata and UAT smoke results.
3. BC vendor documents for business meaning.
4. Approved MVP decisions in `../features/production-output.md`.

Historical mapping analyses are superseded by this document after consolidation.

## End-To-End Ownership

```text
BC Released Production Order + Resource
  -> local BC reference tables
  -> QR Batch immutable BC snapshot
  -> Stock Movement
  -> BC integration outbox
  -> BC Production Entry
```

The primary Generate QR path also creates the Released Production Order before storing its final line snapshot:

```text
Generate QR
  -> local QR Batch
  -> PRODUCTION_ORDER_CREATE outbox
  -> BC staging + trigger + readback
  -> Released Production Order line readback
  -> QR Batch BC snapshot
```

## Create Production Order Payload

Target: `actJGPProdOrderEntries`

| BC field | E-Ordering source | Rule |
|---|---|---|
| `sourceType` | Server constant | Always `Item` for this MVP. |
| `sourceNo` | Trusted local Item BC mapping | Never accept an arbitrary FE item number. |
| `quantity` | Total QR Batch PCS * BC PC `qtyPerUOM` | Send in BC base UOM. Must be positive. |
| `unitOfMeasureCode` | BC Item base UOM | Do not force `PC` until BC clarifies UAT behavior. |
| `dueDate` | `bcProdOrderDueDate` | FE defaults H-1; backend requires it when Create PO flag is enabled. |
| `locationCode` | `BC_CREATE_PROD_ORDER_LOCATION_CODE` | Environment-driven; never hardcode per request. |

Actual Resource is not part of this BC entity. E-Ordering validates and stores it on QR Batch for later Production Entry.

## Create Production Order Readback

Correlation key: BC-returned staging `entryNo`.

| BC readback field | E-Ordering target | Rule |
|---|---|---|
| `entryNo` | `tb_qr_batch.bcProdOrderEntryNo`, outbox `bcEntryNo` | Readback/correlation key. |
| `created` | Status decision | Must be `true`. |
| `createdDocumentNo` | `tb_qr_batch.bcProdOrderNo`, outbox `bcDocumentNo` | Must be non-empty. |
| `errorMessage` | `tb_qr_batch.bcProductionOrderCreateError` | Must be empty for success; store compact failure text. |

Trigger response text is informational and is not the per-request success source.

## Released Production Order Reference Sync

### Header

| BC field | Local target | Rule |
|---|---|---|
| `id` | `tb_bc_released_prod_orders.bcId` | BC technical identifier. |
| `no` | `tb_bc_released_prod_orders.no` | Stable local upsert/business reference. |
| Header descriptive/scheduling/spec fields | Matching snapshot columns and `rawPayload` | Reference/audit only unless explicitly consumed. |
| Sync presence | `isActiveFromBc` | Only rows in the latest successful snapshot remain active. |
| Sync time | `lastSyncedAt` | Last BC refresh timestamp. |

### Line

Local business key: `(prodOrderNo, lineNo)`.

| BC field | Local target | Rule |
|---|---|---|
| `id` | `tb_bc_released_prod_order_lines.bcId` | BC technical identifier. |
| Parent order `no` | `prodOrderNo` | Required Production Entry `orderNo`. |
| `lineNo` | `lineNo` | Required Production Entry `orderLineNo`. |
| `itemNo` | `itemNo` | Required Production Entry item. |
| `description`, `description2` | Same snapshot fields | Display/reference. |
| `quantity` | `quantity` | Planned quantity in line base UOM. |
| `uom` | `uom` | Production Entry base UOM snapshot. |
| `quanitty2nd` | `quantity2nd` | BC API typo is normalized locally. |
| `uom2nd` | `uom2nd` | Secondary UOM, normally `PC`. |
| `finishedQuantity` | `finishedQuantity` | Informational BC quantity. |
| `remainingQuantity` | `remainingQuantity` | Informational and optional dropdown filter; not an output gate. |
| Line technical dimensions | Matching snapshot columns | Mapping/display support. |
| Sync presence | `isActiveFromBc` | Inactive rows are excluded from dropdowns. |

Local mapping is pre-resolved during sync:

| Local field | Source/rule |
|---|---|
| `ItemId` | Resolve `tb_item.externalKey = BC:ITEM:{itemNo}`. |
| `ProductMasterId` | Resolve through the matched Item. |
| `localMatchStatus` | `MATCHED` only when Item and published PANEL Product Master are valid; otherwise `UNMATCHED`. |
| `localMatchReason` | Compact nullable explanation for an unmatched row. |

## Resource Mapping

Target: `tb_bc_resources`.

| BC field | Local target | Rule |
|---|---|---|
| `no` | `no` | Business key and Production Entry `actualResourceCode`. |
| `name` | `name` | Display/snapshot value. |
| `name2` | `name2` | Fallback display value. |
| Sync presence | `isActiveFromBc` | Dropdown exposes only active rows. |

Resource is selected by the user during Generate QR. There is no default and no confirmed automatic mapping from Released Production Order.

## QR Batch Snapshot

QR Batch is the stable boundary between Generate QR and later Stock In.

| QR Batch field | Source | Usage |
|---|---|---|
| `BcReleasedProdOrderLineId` | Selected legacy line or created PO line reference | Local traceability and BC completeness. |
| `bcProdOrderNo` | Selected line or Create PO `createdDocumentNo` | Production Entry `orderNo` and current `documentNo`. |
| `bcProdOrderLineNo` | Released PO line readback | Production Entry `orderLineNo`. |
| `bcItemNo` | Released PO line | Production Entry `itemNo`. |
| `bcItemDescription` | Released PO line | FE/reference only. |
| `bcUom` | Released PO line `uom` | Production Entry base UOM. |
| `bcUom2nd` | Released PO line `uom2nd` | Production Entry secondary UOM; fallback `PC`. |
| `bcActualResourceCode` | User-selected Resource `no` | Production Entry `actualResourceCode`. |
| `bcActualResourceName` | Resource display snapshot | FE/reference only. |
| `bcProductionOrderCreateStatus` | Backend/worker state | `Pending`, `Syncing`, `Synced`, or `Failed`. |
| `bcProdOrderEntryNo` | Create PO staging response | Support/readback reference. |
| `bcProdOrderDueDate` | Generate QR input | Create PO staging payload/snapshot. |
| `bcProdOrderLocationCode` | Environment config at creation | Create PO payload/snapshot. |
| `bcProductionOrderCreateError` | Worker failure | Detail/support only; not list response. |

Do not replace these snapshots from mutable dropdown state during Stock In.

## Stock In Mapping Classification

The backend evaluates these required QR Batch values together:

```text
BcReleasedProdOrderLineId
bcProdOrderNo
bcProdOrderLineNo
bcItemNo
bcUom
bcActualResourceCode
```

| State | Condition | Result |
|---|---|---|
| `LEGACY` | None are present | Local Stock In; no Production Entry outbox. |
| `BC_COMPLETE` | All are present | Eligible for outbox when push flag is enabled. |
| `BC_PARTIAL` | Some are present | Fail affected bundle with `BC_MAPPING_INCOMPLETE`. |

`bcUom2nd` is optional and falls back to `PC`.

## Production Entry Payload

Target: `actJGPProductionEntries`.

| BC field | E-Ordering source | Rule |
|---|---|---|
| `entryNo` | `tb_sequence` key `bc_production_entry_no` | Positive unique Int32; allocated once per new outbox. |
| `postingDate` | Worker date when absent | Date-only value. |
| `orderNo` | QR Batch `bcProdOrderNo` | Required. |
| `documentNo` | QR Batch `bcProdOrderNo` | Current implementation; required by BC. |
| `itemNo` | QR Batch `bcItemNo` | Required. |
| `orderLineNo` | QR Batch `bcProdOrderLineNo` | Required. |
| `outputQuantity2nd` | Stock Movement group PCS | Operator/local quantity. |
| `uom2nd` | QR Batch `bcUom2nd` or `PC` | Secondary UOM. |
| `outputQuantity` | PCS * BC PC `qtyPerUOM` | Base-UOM quantity. |
| `unitOfMeasureCode` | QR Batch `bcUom` | Base UOM. |
| `actualResourceCode` | QR Batch `bcActualResourceCode` | Selected during Generate QR. |

Fields not currently sent include description, routing/operation, run/setup time, scrap quantity, and scrap secondary quantity. Do not add them without a confirmed BC requirement.

## Push Tracking Mapping

| Local field | Value |
|---|---|
| Outbox `flowType` | `PRODUCTION_ORDER_CREATE` or `PRODUCTION_ENTRY` |
| Create PO source | `QR_BATCH` + QR Batch id |
| Production Entry source | `STOCK_MOVEMENT` + Stock Movement id |
| Create PO idempotency key | `PRODUCTION_ORDER_CREATE:QR_BATCH:{qrBatchId}` |
| Production Entry idempotency key | `PRODUCTION_ENTRY:STOCK_MOVEMENT:{stockMovementId}` |
| Log Center direction | `EORDERING_TO_BC` |
| Create PO domain/action | `PRODUCTION_ORDER` / `PUSH` |
| Production Entry domain/action | `PRODUCTION_ENTRY` / `PUSH` |
| Run reference | `OUTBOX` + outbox id |

## Confirmed UAT Mapping Evidence

Working combination:

```text
locationCode=WHFG
actualResourceCode=M2-20
1 PC=1.35 M2 for tested item PC10064076002250N00
```

Known failing examples:

```text
locationCode=MAIN
actualResourceCode=A1-00
result=Item Journal Line does not exist
```

Item `ZC10040076002400N00` also failed with `Item Journal Line does not exist`. Treat these as BC setup/matrix evidence, not queue, outbox, or entry number defects.

## Pending Mapping Decisions

- Final production `locationCode`.
- Valid location/resource/item/routing matrix.
- Whether Resource dropdown should be filtered by location, item, lane, or area.
- Whether `documentNo` should remain Production Order No. or use another stable business reference.
- Whether `operationNo` or other routing fields become mandatory.
- Whether remaining quantity should become a business validation rule.
- Whether Production Entry Worker must add a `posted=true` readback before marking success.
