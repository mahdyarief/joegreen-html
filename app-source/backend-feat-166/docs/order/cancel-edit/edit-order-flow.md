# Edit Order Flow

## 1. Purpose

This document is the source of truth for the current edit order behavior.

It covers:

- internal/admin edit behavior
- external/customer edit behavior
- project-scoped edit permission
- confirmed header-only edits and legacy allowance rejection
- schedule validation
- order item reconcile
- email behavior

## 2. Final Business Rules

### 2.1 Admin

- Can edit orders in every status except `order_cancelled`.
- Admin edit does not reset status.
- Admin edit does not trigger customer approval again.
- Admin edit writes an action-only order log.
- Confirmed edits accept only shipping, delivery start/end dates and lorry crane.
  Product/length/quantity/display order, additions/removals, PO, fulfillment,
  TruckId and truckCount remain locked, regardless of planning/BC history.
- Saved item/truck/weight/binding data and planning counters are preserved.
  Current product/truck eligibility changes do not refresh or invalidate these
  saved technical values during a permitted confirmed header edit.

### 2.2 Customer Creator

- Can edit only their own order with `order.order.update_own`.
- Can edit when status is:
  - `order_created`
  - `order_rejected_by_customer`
  - `order_rejected_by_admin`
- Confirmed full customer edit is always rejected, including saved allowances
  and legacy orders with no BC history or planning allocation.

### 2.3 Project-Scoped External Editor

- Can edit other users' orders in the same active project with `order.order.update_project`.
- This permission is not automatically assigned to Customer Approver.
- It only expands ownership scope; it does not loosen status lifecycle rules.

## 3. Important Status Rules

- Edit changes one order only, including an independently editable split result;
  it never splits/merges or offers a creation mode. Truck count changes capacity,
  not quantities. Limits remain 20 trucks and 50 total panel/accessory rows;
  over-limit legacy rows require data review, not silent truncation or exemptions.
- Processing disables editing for internal and external users. Update reloads and
  locks the header, rechecks processing, and rejects stale status/edit-window changes.
- Any historical SO staging outbox (including FAILED/SUCCESS/CANCELLED) locks
  PO/fulfillment/item changes covered by the BC guard, including direct API writes.
  Other allowed headers keep their normal edit rules.
- PO base edits recompute the final PO using the saved immutable suffix. Omitted
  base preserves PO; null/blank clears base/final but keeps the suffix for re-entry.
  FE submits changed editable base only, never final PO/suffix or creation mode.
- Legacy rows without a suffix keep their saved final PO readonly; no automatic
  parsing/adoption/backfill. Omit base to edit other fields. Replacement/clearing
  of a non-null legacy PO is rejected. See [PO contract](../order_flow_specification.md).

- `order_created` is editable.
- `order_sent` is not editable for external users.
- `order_confirmed`:
  - admin can edit without status reset
  - external full edit is rejected even when `isCustomerEditAllowed = true`
- `order_cancelled` is not editable.

## 4. Allow Customer Edit Flow

The existing permission and button visibility are retained: confirmed status,
orderable Project BSO, and no open allowance. Visibility is not eligibility to
grant an allowance under the current policy.

The endpoint checks status under the SO header lock. Confirmed requests return
HTTP 400 `OrderNotEditable`; other statuses return `OrderStatusInvalid`.
No allowance, success log or email is written. There is no reachable grant path.
Previously opened allowances cannot reset a confirmed SO to `order_created`.

## 5. Permissions

- `order.order.update_any` (`INTERNAL`)
- `order.order.update_own` (`EXTERNAL`)
- `order.order.update_project` (`EXTERNAL`)
- `order.order.allow_customer_edit` (`INTERNAL`)

Permission meaning:

- `update_any`: internal can edit any order.
- `update_own`: external can edit own order in active project.
- `update_project`: external can edit any order in active project.
- `allow_customer_edit`: retains access to the existing action/button; current
  confirmed requests are rejected rather than opening an edit window.

Note: Orders created by internal users through `order.order.create_any` store the internal account as `CreatedByAccountId`. External users cannot edit those orders with `update_own`; they need `update_project` for the active project, while internal users continue to use `update_any`.

Internal `create_any`/`update_any` imply `order.order.read_any` and
`master_data.project.read` for project detail/configuration. Customer create/update
does not imply global project read. Existing custom internal roles require an
authorized admin to save the role again with `PermissionIds`, keeping all existing
selections, then users sign out/in. A name-only save or permission sync alone does
not expand implies across saved roles; registry changes do not backfill role rows.

## 6. Backend Action Flags

- `permissions.canEdit`
- `permissions.canEditBcRelevantFields` (detail only: canEdit, not confirmed, no staging history)
- `permissions.canEditTruckFields` (detail only: canEdit and not confirmed; controls ID/count)
- `permissions.canAllowCustomerEdit`
- `permissions.canReview`
- `isCustomerEditAllowed`

FE should consume these flags and should not recalculate business rules from role + status.
Editable PO base additionally requires a stored suffix; the BC flag does not make
legacy PO writable. Historical staging locks remain even while PO dispatch is deferred.

## 7. Main API

### 7.1 Edit Order

- `PUT /orders/:id`

Used for:

- admin edit
- customer creator own-order edit
- project-scoped external edit with `order.order.update_project`

### 7.2 Allow Customer Edit

- `POST /orders/:id/allow-customer-edit`

Used for:

- retaining the existing action contract while rejecting confirmed allowance grants

### FE Integration

- List/detail edit entry points consume `permissions.canEdit`. The shared edit wizard consumes the detail BC/truck field controls; it must preserve saved truck/item inputs and technical display values during a restricted confirmed full PUT.
- Allow visibility follows `permissions.canAllowCustomerEdit`. The existing `app/components/allow-customer-edit-button.tsx` retains its confirmation and generated ID-only/no-body request; current rejection displays the BE message. Visibility does not open a customer edit window.
- The Allow component retains a legacy success callback and list/detail query invalidation, but current BE status rules provide no successful grant path. That callback is not evidence that confirmed customer editing is supported. Successful permitted full edits should refresh their existing order consumers using the established query behavior.
- Current rules in this guide supersede the historical JOE-139 allowance/reset flow and obsolete permission-migration instructions. Do not reintroduce confirmed customer reset or copy its old success payload as a current contract.

## 8. Logging

### 8.1 Action-Only Log

Used for:

- admin edit order

Admin edit log keeps:

- `fromStatus = current status`
- `toStatus = current status`
- note = `ADMIN_EDITED`

### 8.2 Transition Log

Used for:

- revision submit

### 8.3 Order Change Log

Used for:

- any successful edit with meaningful business-facing changes
- admin edit
- external `update_project` edit
- external `update_own` edit
- revision submit

Order change log is stored in:

- `tb_order_change_log`

It stores:

- header-field diff
- panel/accessory item diff
- summary flags used by PL-163 edit emails

It does not replace `tb_order_status_log`.

See:

- `docs/order/order-change-log.md`

## 9. Schedule Validation

- Lead time and blackout validation runs only when `deliveryStartDate` or `deliveryEndDate` changes.
- Admin and customer can still edit without changing dates even if the existing schedule would now violate current lead time/blackout settings.
- Other validations still apply:
  - permission
  - cancelled status
  - active project scope
  - active truck
  - allowed/published product
  - panel length
  - truck capacity

Current master eligibility/length/capacity checks above apply to the normal
non-confirmed reconciliation path. Confirmed internal edits instead compare
submitted locked values with saved data and validate changed headers/dates.

### Separate Shipping PATCH

`PATCH /v1/orders/:id/shipping-address` requires `order.order.update_shipping`.
External callers need a matching assigned active project. Confirmed status needs
no full-edit allowance; cancelled/delivered or BC-processing SOs are rejected.
It writes shipping fields only, without approval reset, item reconciliation,
planning-counter mutation or full-edit audit/email behavior. Project mismatch
uses the existing HTTP 400 contract; missing auth/permission use 401/403.
The current FE has no active PATCH consumer; wizard shipping changes persist
through create POST or full PUT.

## 10. Order Item Reconcile

### Creation Metadata on Edit

- `orderCreationMode` and `deliveryPeriod` are server-maintained, nullable metadata.
  PUT rejects either input field, including null, with HTTP 422. Edit has no new
  mode/period selector, quantity multiplication, split, or merge behavior.
- DELIVERY -> DELIVERY preserves mode as descriptive metadata, not a guarantee
  that edited quantities still describe identical loads. Stored period remains
  only if requested dates exactly match DAY/WEEK/MONTH; otherwise it becomes NULL.
- Editing into SELF_COLLECTION clears both fields along with existing truck/shipping
  fields. Editing back to DELIVERY keeps both NULL; never infer or restore choices.
- Legacy NULL values remain NULL, even if dates happen to match a named period.
- Reconciliation uses the latest header under the existing transaction lock and
  saves with the same header UPDATE. No additional queries or side effects.
- Metadata maintenance alone does not trigger lead-time/blackout revalidation.
  Existing permission, processing, BC staging, and claim guards still apply.

### Item Identity

This reconciliation applies only where the non-confirmed edit flow permits it;
confirmed edits validate saved lines and perform no item writes.

- Edit order no longer delete-inserts all `tb_order_item` rows.
- Backend reconciles items using `itemHash = md5(ProductMasterId|lengthMm)`.
- Same `itemHash` keeps the same `OrderItemId`.
- New `itemHash` creates a new order item.
- New product/length identities validate Product Master min/max/step, using the minimum as step origin. Unchanged persisted identities retain legacy length eligibility; there is no client-controlled exemption.
- Missing/invalid product length configuration blocks new/changed lengths. Basic integer/positive/technical length limits, permissions, eligibility, and staging/claim guards still apply to every update.
- Save does not select a BSO line or rebuild snapshots for mapping. New item BSO line references are null; retained historical references remain unchanged. Required order-level BSO headers are reused from the loaded Project.
- Confirm resolves current exact mappings before checking quantity. See [SO staging](../../navision/features/so-staging.md#backend-api) for `ORDER_BSO_LINE_MAPPING_REQUIRED`, bounded rows, and required synchronization.
- Missing itemHash is deleted only when it has no replacement claim.
- Quantity changes are blocked when the item already has a replacement claim.
- Display-order-only changes are allowed even when the item has a replacement claim.
- Backend temporarily moves retained display orders with offset `10000` to avoid MySQL unique conflicts on `OrderId + displayOrder`.
- Claim guard error uses translation key `OrderItemHasReplacementClaim`.

### Planning Commitment Preservation

`qtyProductionPlanned` is server-owned committed PANEL PCS, including produced
commitments, not actual production or fulfillment. New lines start at zero and
retained rows exclude it from bulk snapshot writes. Removing/replacing an
allocated identity or reducing quantity below its commitment returns
`OrderProductionAllocationUpdateBlocked` before mutations. Confirmed quantity
remains locked even when the commitment is zero. ACCESSORY commitments remain zero.

## 11. Fulfillment Compatibility

- Actual fulfillment is handled outside the order backend.
- `tb_order.isFulfilled` is set to `true` on create/update as a compatibility flag.
- `tb_order_item.qtyOut` is set equal to `quantity`.
- `tb_order_item.fulfillmentStatus` is set to `FULFILLED`.
- Stock-out order flow is legacy/deprecated and is not the fulfillment source of truth.
- Confirmed header-only edits preserve these saved compatibility fields.

## 12. Confirmed Item Binding

Confirmed header edits preserve existing Item bindings and do not invoke
`EnsureOrderItemsHaveItemUseCase` or repair missing bindings. Binding remains in
the existing approval/confirmation flow; this restriction does not change that flow.

## 13. Email Behavior

- Normal admin edit does not send approval email again.
- Normal admin edit sends `ORDER_UPDATED_BY_ADMIN` to:
  - customer creator
  - customer approver
- External project-scoped edit with `order.order.update_project` sends `ORDER_UPDATED_BY_PROJECT_EDITOR` to:
  - customer creator
- Customer revision submit from rejected status sends `ORDER_UPDATED`.
- Confirmed customer edit and Allow rejection send no success/edit email.
- Normal edit where status stays `order_created` does not send `ORDER_UPDATED`.
- External own-order edit with `order.order.update_own` does not send the PL-163 edit email events.
- PL-163 edit emails render the `What's changed` section from persisted `tb_order_change_log.summaryJson`.
- Email receiver and payload details live in `docs/email/order-email-receiver-matrix.md`.

## 14. Key Files

- `src/usecases/order/UpdateOrderUseCase.ts`
- `src/usecases/order/CreateOrderUseCase.ts`
- `src/usecases/order/flow/AdminApprovalUseCase.ts`
- `src/usecases/order/flow/EnsureOrderItemsHaveItemUseCase.ts`
- `src/usecases/order/AllowCustomerEditUseCase.ts`
- `src/usecases/order/helpers/OrderPermissionHelper.ts`
- `src/usecases/order/helpers/OrderChangeLogHelper.ts`
- `src/usecases/orderChangeLog/CreateOrderChangeLogUseCase.ts`
- `src/usecases/orderStatusLog/helpers/OrderStatusLogHelper.ts`
- `src/controllers/api/OrderController.ts`
- `src/routes/v1/OrderRouter.ts`

## 15. Related Tests

- `tests/unit/helpers/order/orderDeliveryPeriodHelper.test.ts`
- `tests/unit/schemas/orderSchema.test.ts`
- `tests/unit/helpers/order/orderPermissionHelper.test.ts`
- `tests/unit/helpers/order/orderStatusLogHelper.test.ts`
- `tests/integration/usecases/order/updateOrder.test.ts`
- `tests/integration/usecases/order/getOrder.test.ts`
- `tests/integration/usecases/order/listOrders.test.ts`
- `tests/integration/usecases/order/allowCustomerEdit.test.ts`
- `tests/integration/middlewares/requirePermissionMiddleware.test.ts`

## 16. Common Pitfalls

- Do not assume `order_sent` is editable for external users.
- Do not calculate FE actions only from status.
- Do not forget internal and external edit permissions are different.
- Do not auto-assign `order.order.update_project` to Customer Approver without a business decision.
- Do not treat a saved allowance or visible Allow button as permission to edit confirmed orders.
- Do not mix action-only logs with status-transition notes without using the log helper.
- Do not delete-insert all order items because replacement claims reference `OrderItemId`.
- Do not overwrite an existing `ItemId` to `null`.
