# Order Change Log

## 1. Purpose

This document explains the structured order edit change log stored in:

- `tb_order_change_log`

Its goal is to capture business-facing order edit differences without mixing
that concern into the status timeline log.

## 2. What It Is

One row is created for one successful order edit event when the edit produces
at least one meaningful business-facing change.

The row stores:

- the edited order id
- the actor account id
- actor role snapshot
- change type
- structured JSON diff payload
- created timestamp

## 3. What It Is Not

This table does not replace:

- `tb_order_status_log`

Difference:

- `tb_order_status_log`
  - tracks status/timeline events
- `tb_order_change_log`
  - tracks data changes inside an order edit

## 4. When A Row Is Created

The backend writes one row for:

- admin edit
- external project-scoped edit with `order.order.update_project`
- external own-order edit with `order.order.update_own`
- revision submit
- confirmed internal allowed-header edit (without approval reset or item changes)

The row is saved:

- only when there is a meaningful business-facing change
- inside the same transaction as the order update

## 5. Meaningful Change Rule

The change log ignores technical-only changes such as:

- `displayOrder`
- `itemHash`
- `qtyOut`
- `fulfillmentStatus`
- `qtyProductionPlanned` (server-owned allocation, not an order edit input)
- `updatedAt`
- raw FK values

If an edit changes only ignored fields, no change-log row is created.

## 6. Stored Diff Shape

Main payload field:

- `summaryJson`

Current shape:

```json
{
  "orderInformationChanges": [
    {
      "field": "customerPoNumber",
      "label": "Customer PO",
      "before": "PO-001",
      "after": "PO-002"
    }
  ],
  "panelItemsChanged": true,
  "accessoryItemsChanged": false,
  "panelItemSummary": {
    "added": 1,
    "removed": 0,
    "updated": 2
  },
  "accessoryItemSummary": {
    "added": 0,
    "removed": 0,
    "updated": 0
  },
  "itemChanges": {
    "panels": [],
    "accessories": []
  }
}
```

## 7. Item Identity Rule

Item diff uses business identity, not `OrderItemId`.

- panel: `ProductMasterId + lengthMm`
- accessory: `ProductMasterId`

This keeps diffing stable even when row-level persistence changes during
reconcile.

## 8. Change Types

Current `changeType` values:

- `ADMIN_UPDATED`
- `EXTERNAL_PROJECT_UPDATED`
- `CUSTOMER_UPDATED`
- `REVISION_SUBMITTED`
- `CONFIRMED_EDIT_RESUBMITTED`

`CONFIRMED_EDIT_RESUBMITTED` is retained for historical data compatibility only.
Current customer confirmed edits and allowance grants are rejected before writes.
Confirmed internal edits use `ADMIN_UPDATED`, retain status and compare allowed
headers only; saved item rows are not rewritten or represented as item changes.

## 9. Email Usage

PL-163 edit emails use this table as their source for `What's changed`.

Used by:

- `ORDER_UPDATED_BY_ADMIN`
- `ORDER_UPDATED_BY_PROJECT_EDITOR`

The email layer:

- does not recompute diff
- loads `summaryJson` by `orderChangeLogId`
- maps it into email-safe payload blocks

## 10. Key Files

- `src/usecases/order/helpers/OrderChangeLogHelper.ts`
- `src/usecases/orderChangeLog/CreateOrderChangeLogUseCase.ts`
- `src/usecases/order/UpdateOrderUseCase.ts`
- `src/models/OrderChangeLogModel.ts`
- `src/types/OrderChangeLog.ts`
- `migrations/20260519000001-create-tb_order_change_log.js`

## 11. Related Docs

- `docs/order/cancel-edit/edit-order-flow.md`
- `docs/order/cancel-edit/domain-overview.md`
- `docs/email/order-email-receiver-matrix.md`
