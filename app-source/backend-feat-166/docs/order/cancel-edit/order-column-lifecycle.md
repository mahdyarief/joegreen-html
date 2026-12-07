# Order & Order Item Column Lifecycle

This document summarizes when `tb_order` and `tb_order_item` columns are filled or changed in the main order flows.

Scope:

- Create order: `CreateOrderUseCase`
- Customer approval: `CustomerApprovalUseCase`
- Admin approval: `AdminApprovalUseCase`
- Edit order: `UpdateOrderUseCase`
- Allow customer edit: `AllowCustomerEditUseCase`
- Cancel order: `CancelOrderUseCase`
- Delivery endpoints: deprecated / return 410 in the current implementation

## tb_order

The update cells below distinguish current status: confirmed internal edits change
only shipping, delivery start/end dates and lorry crane plus necessary metadata.
Every other saved header/technical value is preserved. Confirmed customer full
edits are rejected even with an old allowance. Normal reconciliation behavior in
other cells applies only to permitted non-confirmed edits. See
[edit rules](edit-order-flow.md) for permission, project/BSO and processing guards.
Allow Customer Edit never grants an allowance under the current policy and has
no successful writes. Cancel requires internal permission, non-confirmed and
non-cancelled status, no SO staging history and no positive PANEL commitment.

| Column | Create order | Update order | Customer approval | Admin approval | Allow customer edit | Cancel order | Notes |
|---|---|---|---|---|---|---|---|
| `id` | Auto increment DB | Unchanged | Unchanged | Unchanged | Unchanged | Unchanged | Order primary key. |
| `orderCode` | Filled by `GenerateOrderCodeUseCase` | Unchanged | Unchanged | Unchanged | Unchanged | Unchanged | Order business code. PL-173 format: `ProjectCode/yyyy/mm/000001`; sequence is scoped per project per month. |
| `fulfillmentMethod` | From payload | Updated from payload | Unchanged | Unchanged | Unchanged | Unchanged | `DELIVERY` / `SELF_COLLECTION`. |
| `ProjectId` | Customer: from active project context. Internal create-any: from request body `ProjectId`. | Unchanged | Unchanged | Unchanged | Unchanged | Unchanged | Order project is locked after create. |
| `TruckId` | From payload if delivery, `null` if self collection | Updated from payload if delivery, `null` if self collection | Unchanged | Unchanged | Unchanged | Unchanged | Required for delivery. |
| `CreatedByAccountId` | Creator account | Unchanged | Unchanged | Unchanged | Unchanged | Unchanged | Can be customer or internal creator. External `update_own` only works when the external user is the creator; internal-created orders require external `update_project` or internal `update_any` for edits. |
| `truckCount` | COMBINE/REPEAT: submitted count; SPLIT: 1 per resulting order; self collection: `null` | Confirmed: preserved; otherwise submitted delivery count or `null` for collection | Unchanged | Unchanged | Unchanged | Unchanged | Creation mode is persisted as descriptive metadata. Delivery count is 1..20; edit never creates siblings. |
| `status` | Customer create: `order_created`; internal create-any: `order_sent` after auto customer approval | Internal edit retains status; customer rejected-order revision may reset to `order_created` | `order_sent` or `order_rejected_by_customer` | Approve: remains `order_sent` while BC processing; reject: `order_rejected_by_admin` | Unchanged; action rejects | `order_cancelled` only after guards pass | Worker confirms after BC success. Confirmed customer reset is closed; normal internal edit never resets approval. |
| `orderCreationMode` | DELIVERY: COMBINE/REPEAT/SPLIT; collection: null | Confirmed: preserved; other DELIVERY edits retain saved mode, collection clears it | Unchanged | Unchanged | Unchanged | Unchanged | Create-only input; PUT rejects it. No multiplication or new split during edit. |
| `deliveryPeriod` | Optional DELIVERY DAY/WEEK/MONTH metadata; collection: null | Keep saved period only while dates match; otherwise clear to null | Unchanged | Unchanged | Unchanged | Unchanged | Create-only input; legacy null remains null. |
| `truckSize` | Truck snapshot if delivery | Confirmed: preserved; otherwise latest truck snapshot for delivery, `null` for collection | Unchanged | Unchanged | Unchanged | Unchanged | Snapshot from `tb_truck`. |
| `truckMaxLoadTon` | Truck snapshot if delivery | Confirmed: preserved; otherwise latest truck snapshot for delivery, `null` for collection | Unchanged | Unchanged | Unchanged | Unchanged | Used with upper tolerance and `truckCount` for aggregate capacity validation. |
| `truckBelowToleranceTon` | Truck snapshot if delivery | Confirmed: preserved; otherwise latest truck snapshot for delivery, `null` for collection | Unchanged | Unchanged | Unchanged | Unchanged | Lower tolerance snapshot. |
| `truckAboveToleranceTon` | Truck snapshot if delivery | Confirmed: preserved; otherwise latest truck snapshot for delivery, `null` for collection | Unchanged | Unchanged | Unchanged | Unchanged | Used with max load and `truckCount` for aggregate capacity validation. |
| `lorryCrane` | From payload if delivery, `null` if self collection | Updated from payload if delivery, `null` if self collection | Unchanged | Unchanged | Unchanged | Unchanged | Model default is `false`, but self collection is stored as `null`. |
| `totalWeightKg` | Calculated from all items | Confirmed: preserved; otherwise calculated from candidate snapshots | Unchanged | Unchanged | Unchanged | Unchanged | Confirmed allowed-header edits never recalculate weight. |
| `deliveryStartDate` | From payload | Updated from payload | Unchanged | Unchanged | Unchanged | Unchanged | Lead time/blackout validated on create; on update only when date changes. |
| `deliveryEndDate` | From payload | Updated from payload | Unchanged | Unchanged | Unchanged | Unchanged | Same rule as `deliveryStartDate`. |
| `shippingName` | From payload if delivery, `null` if self collection | Updated from payload if delivery, `null` if self collection | Unchanged | Unchanged | Unchanged | Unchanged | Required by schema for delivery. |
| `shippingCompany` | From payload if delivery, `null` if self collection | Updated from payload if delivery, `null` if self collection | Unchanged | Unchanged | Unchanged | Unchanged | Required by schema for delivery. |
| `shippingPhone` | From payload if delivery, `null` if self collection | Updated from payload if delivery, `null` if self collection | Unchanged | Unchanged | Unchanged | Unchanged | Optional; empty value normalizes to null. |
| `shippingAddress` | From payload if delivery, `null` if self collection | Updated from payload if delivery, `null` if self collection | Unchanged | Unchanged | Unchanged | Unchanged | Required by schema for delivery. |
| `postalCode` | From payload if delivery, `null` if self collection | Updated from payload if delivery, `null` if self collection | Unchanged | Unchanged | Unchanged | Unchanged | Required by schema for delivery. |
| `shippingOtherDetails` | From payload if delivery, optional | Updated from payload if delivery, `null` if self collection | Unchanged | Unchanged | Unchanged | Unchanged | Optional shipping details. |
| `customerPoBase` | Trimmed input or `null`, max 25 | Omission preserves; editable changed input replaces; blank/null clears | Unchanged | Unchanged | Unchanged | Unchanged | Legacy rows without suffix are not automatically adopted. |
| `customerPoSuffix` | ENV3 + actual order ID in six-character uppercase base36 | Unchanged | Unchanged | Unchanged | Unchanged | Unchanged | Server-owned, exactly 9 characters, nullable unique index; allocated even without base. |
| `customerPoNumber` | Generated from base + saved suffix, or `null` | Recomputed on permitted base change, otherwise preserved | Unchanged | Unchanged | Unchanged | Unchanged | Server-owned final PO, max 35; legacy final remains readonly. Never generated during outbox/retry or sent to BC. |
| `rejectNote` | `null` / default | Cleared to `null` when update resets status to `order_created` | Filled on customer rejection | Filled on admin rejection | Unchanged | Unchanged | Approval does not automatically clear it unless revision submit update runs. |
| `isCustomerEditAllowed` | Default `false` | Preserved; old true values do not grant confirmed customer full edit | Unchanged | Unchanged | Unchanged; action rejects | Cleared to `false` | Legacy allowance data remains stored but cannot reopen confirmed approval. |
| `customerEditAllowedByAccountId` | Default `null` | Preserved | Unchanged | Unchanged | Unchanged; action rejects | Cleared to `null` | Historical allowance provenance, not a current grant. |
| `deliveryOrderFileId` | `null` | Unchanged | Unchanged | Unchanged | Unchanged | Unchanged | On-delivery flow deprecated / 410. |
| `proofOfDeliveryFileId` | `null` | Unchanged | Unchanged | Unchanged | Unchanged | Unchanged | Delivered flow deprecated / 410. |
| `proofOfDeliveryDate` | `null` | Unchanged | Unchanged | Unchanged | Unchanged | Unchanged | Delivered flow deprecated / 410. |
| `actualDeliveryDate` | `null` | Unchanged | Unchanged | Unchanged | Unchanged | Unchanged | Delivered flow deprecated / 410. |
| `isFulfilled` | Set to `true` | Set/kept `true` | Unchanged | Not recalculated | Unchanged | Unchanged | Compatibility flag; actual fulfillment is handled outside this system. |
| `createdAt` | Auto DB | Unchanged | Unchanged | Unchanged | Unchanged | Unchanged | Creation timestamp. |
| `updatedAt` | Auto DB | Auto changes when row is updated | Auto changes on status update | Auto changes on status update | Unchanged; no flag write | Auto changes on cancel | Sequelize timestamp. |

## tb_order_item

Confirmed internal header edits preserve every item column and timestamp, including
snapshots, quantity, displayOrder, ItemId/itemCode, compatibility fulfillment fields
and planning counters. The update/reconcile descriptions below concern permitted
non-confirmed edits only; they do not authorize technical writes after confirmed.

| Column | Create order | Current update order | Admin approval | Legacy stock-out | Edit reconcile rule | Notes |
|---|---|---|---|---|---|---|
| `id` | UUID v7 per row | Kept for items with the same `itemHash`; new UUID only for new items | Unchanged | Unchanged | Kept for same `itemHash`; new UUID only for new items | Important because claims reference `OrderItemId`. |
| `OrderId` | New order id | Unchanged for existing rows, filled for inserted rows | Unchanged | Unchanged | Unchanged for existing rows, filled for inserted rows | FK to `tb_order`. |
| `ProductMasterId` | From payload item | Kept for existing rows, filled from snapshot for new rows | Unchanged | Unchanged | Used in `itemHash`; update only for new item/snapshot refresh | Product order item. |
| `itemHash` | `md5(ProductMasterId\|lengthMm)` | Reconcile key; unchanged for the same item | Unchanged | Unchanged | Main reconcile key | DB has unique index `OrderId + itemHash`. |
| `snapProductCode` | Snapshot from product master | Refreshed from product master on update | Unchanged | Unchanged | Can be refreshed for existing item | Product snapshot at order/edit time. |
| `snapProductName` | Snapshot from product master | Refreshed from product master on update | Unchanged | Unchanged | Can be refreshed for existing item | Product snapshot at order/edit time. |
| `snapDescription` | Snapshot from product master | Refreshed from product master on update | Unchanged | Unchanged | Can be refreshed for existing item | Nullable. |
| `snapDisplaySpecification` | Snapshot from product master | Refreshed from product master on update | Unchanged | Unchanged | Can be refreshed for existing item | Used by FE/report display. |
| `category` | Snapshot `PANEL` / `ACCESSORY` | Refreshed from product master on update | Unchanged | Unchanged | Can be refreshed; identity does not change if product/length stays the same | Important for fulfillment logic. |
| `snapWidthMm` | Filled for panel, `null` for accessory | Refreshed on update | Unchanged | Unchanged | Can be refreshed for existing item | Panel only. |
| `snapDryWeightPerM2` | Filled for panel, `null` for accessory | Refreshed on update | Unchanged | Unchanged | Can be refreshed for existing item | Panel weight component. |
| `lengthMm` | From payload for panel, `null` for accessory | Part of `itemHash`; length change becomes delete old + insert new | Unchanged | Unchanged | Part of `itemHash`; length change is treated as old item removed and new item inserted | Panel only. |
| `snapUnitOfMeasure` | Filled for accessory, `null` for panel | Refreshed on update | Unchanged | Unchanged | Can be refreshed for existing item | Accessory only. |
| `snapUnitWeightKg` | Filled for accessory, `null` for panel | Refreshed on update | Unchanged | Unchanged | Can be refreshed for existing item | Accessory weight component. |
| `quantity` | From payload | Updated if `itemHash` is the same; blocked if item has claim and quantity changes | Unchanged | Legacy stock-out could increase `qtyOut` up to `quantity` | Update existing if `itemHash` is the same; block if item has claim and quantity changes | Quantity change on claimed item must be guarded. |
| `qtyProductionPlanned` | Zero for each new row, including independent SPLIT copies | Retained rows preserve it; new rows start at zero | Unchanged | Unchanged | Reject allocated delete/replacement or quantity below commitment before writes | Server-owned unsigned integer PANEL PCS; ACCESSORY remains zero. Not actual production or qtyOut; future writer is deferred. |
| `displayOrder` | From payload | Updated using temporary offset to avoid unique conflict | Unchanged | Unchanged | Update existing if `itemHash` is the same | Unique per order. Display order change is safe for claims because FK stays the same. |
| `totalWeightKg` | Calculated item weight | Updated from latest payload/product | Unchanged | Unchanged | Update existing when qty/snapshot changes | Changes with quantity or product weight. |
| `qtyOut` | Set equal to `quantity` | Set equal to `quantity` | Not recalculated | Legacy panel stock-out could change qty | Set equal to `quantity` as compatibility data | Stock-out order flow is legacy/deprecated. |
| `fulfillmentStatus` | Set to `FULFILLED` | Set to `FULFILLED` | Not recalculated | Legacy panel flow could set `PENDING` / `FULFILLED` | Set to `FULFILLED` as compatibility data | Actual fulfillment is outside this system. |
| `ItemId` | `null` on create | Existing value preserved; newly inserted non-confirmed item remains null | Bound by the existing approval ensure flow | Used by old stock/QR flow | No edit-time ensure or missing-binding repair | Confirmed header edits preserve null bindings as well as populated bindings. |
| `itemCode` | Generated from product + length | Non-confirmed: refreshed from snapshot; confirmed: preserved | Synced by existing ensure flow | Used by scan/dropdown/report | No confirmed edit-time binding | Accessory retains snapshot-based code behavior. |
| `createdAt` | Auto DB | Existing row kept; new item auto DB | Unchanged | Unchanged | Existing row kept; new item auto DB | Reconcile preserves existing row history. |
| `updatedAt` | Auto DB | Auto when existing row is updated | Auto when admin approval binds panel | Auto in legacy stock-out | Auto when existing row is updated | Sequelize timestamp. |

## Current Edit Reconcile Behavior

`UpdateOrderUseCase` selects the confirmed path before current master validation.
It locks/reloads the header, checks status/project/processing, compares saved locked
headers and line fields, validates changed dates, then writes only allowed headers
and audit rows. Email dispatch occurs after commit. No item writes or binding run.

For other permitted statuses, normal reconciliation:

1. Locks/reloads the header and rejects stale lifecycle/processing assumptions.
2. Locks existing items and reads planning counters in the same projection.
3. Compares current and incoming identities by `itemHash`.
4. Applies allocation, claim, new-length and BC-history guards before writes.
5. Updates headers, shifts retained display orders by `10000`, deletes safe removals,
   inserts new rows with zero counters, and bulk updates retained snapshots.
6. Saves audit/change logs atomically; notification/email work follows commit.

| Condition | Action | Claim guard | Binding/fulfillment guard |
|---|---|---|---|
| Existing `itemHash` still exists in payload | Update existing row | If quantity changes and item has claim, block | Do not overwrite `ItemId`; set `qtyOut = quantity`, `fulfillmentStatus = FULFILLED`. |
| Existing `itemHash` is missing from payload | Delete only if safe | Block if claim or positive planning commitment exists | Identity replacement also counts as removal and is guarded. |
| New `itemHash` not found in DB | Insert new non-confirmed row | Separate removal guard still applies to any replaced row | Counter starts at zero; no automatic Item binding. |
| Only `displayOrder` changes | Update existing row | Safe for claim | No rebind needed. |
| Current status is `order_confirmed` | Internal allowed-header path only; no reconcile | Saved item fields must match | Preserve all technical/fulfillment fields and bindings without repair. |

## Important Notes

- `itemHash` is the official DB design for unique order item identity: `md5(ProductMasterId|lengthMm)`.
- `orderCode` is immutable after create. Because it embeds `Project.code`, project code is also immutable once the project has orders.
- FE does not send `OrderItemId` or `ItemId` in update payload.
- Before confirmed status, `ItemId = null` is normal.
- For confirmed orders, `ItemId = null` must be treated as data risk.
- `isFulfilled`, `qtyOut`, and `fulfillmentStatus` are compatibility data because actual fulfillment is outside this system.
- Delivery status endpoints `on_delivery` and `delivered` are deprecated; delivery/POD file columns are not active in the normal flow.

## Final Reconcile Decisions

- Creation/non-confirmed reconciliation calculate weight and maintain compatibility
  isFulfilled/qtyOut/fulfillmentStatus. Confirmed header edits preserve all saved values.
- Reconcile uses `itemHash` as item identity.
- Same `itemHash` keeps `OrderItemId` and `ItemId`.
- New item is created only for new `itemHash`.
- Item missing from payload is deleted only when it has no replacement claim or positive planning commitment.
- Quantity change is blocked when the item already has a replacement claim; quantity cannot drop below committed planning PCS.
- Display-order-only change is allowed even when the item has a replacement claim.
- Confirmed header edits do not run ensure binding or repair null ItemId.
- Allocation counters are preserved independently of claims, BC, QR and stock flows.
- Accessory items do not require `ItemId`.
- Stock-out order flow and delivery status endpoints are legacy/deprecated.
