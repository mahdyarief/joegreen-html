# Order Cancel/Edit Domain Overview

## 1. Read This First

This document is the entry point for AI/devs who need to understand order edit, order cancel, replacement claim impact, and order email behavior.

Recommended reading order:

1. `domain-overview.md` - domain map.
2. `edit-order-flow.md` - edit order details.
3. `cancel-order-flow.md` - cancel order details.
4. `order-column-lifecycle.md` - order and order item column reference.
5. `docs/email/order-email-receiver-matrix.md` - order email source of truth.

## 2. Scope

This document focuses only on:

- edit order flow
- allow customer edit flow
- cancel order flow
- replacement claim impact
- email events touched by edit/cancel flows

It does not deeply cover other order domains, such as:

- print layout
- delivery / POD
- stock movement

## 3. Main Roles

### 3.1 Admin

- Can create orders for any active project when granted `order.order.create_any`.
- Orders created by admin/internal users with `order.order.create_any` automatically pass customer approval and enter `order_sent`.
- Can edit non-cancelled orders under existing permission/project/processing guards.
- Confirmed edits change only shipping, delivery dates and lorry crane, preserving saved technical data.
- Retains the Allow Customer Edit action, but current confirmed requests are rejected without granting an allowance.
- Can cancel eligible non-confirmed orders with no BC staging history or positive PANEL planning commitment.
- Can approve orders at the admin approval stage.

### 3.2 Customer Creator

- Can create orders.
- Can edit their own orders in specific statuses.
- Cannot submit full edits for confirmed orders, including previously opened allowances.

### 3.3 Customer Approver

- Can edit orders in the active project if the role has `order.order.update_project`.
- Can review orders at the customer approval stage.
- Does not automatically receive `order.order.update_project`; the permission is assigned manually from the permission menu.

## 4. Core Order Status Lifecycle

### 4.1 Normal Flow

Customer-created order:
- `order_created`
- `order_sent`
- `order_confirmed`

Internal-created order:
- `order_sent`
- `order_confirmed`

### 4.2 Rejection / Revision Flow

- `order_rejected_by_customer`
- `order_rejected_by_admin`
- returns to `order_created` after revision submit

### 4.3 Confirmed Edit Boundary

- `order_confirmed`
- authorized internal header edit retains `order_confirmed`
- customer full edit and allowance grants are rejected
- existing shipping PATCH retains its separate permission/project/status guards

### 4.4 Final Cancel Flow

- eligible non-confirmed, non-cancelled status with no BC staging history or PANEL planning commitment
- authorized internal actor cancels under the header lock
- `order_cancelled`

## 5. Core Replacement Claim Status Lifecycle

- `SUBMITTED`
- `UNDER_REVIEW`
- `APPROVED`
- `REJECTED`
- `CANCELLED`

Notes:

- `CANCELLED` is used when the parent order is cancelled.
- When an order is cancelled:
  - `SUBMITTED -> CANCELLED`
  - `UNDER_REVIEW -> CANCELLED`
  - `APPROVED -> CANCELLED`
  - `REJECTED` remains `REJECTED`

## 6. Permissions Used

### 6.0 Create Flow

- `order.order.create`
- `order.order.create_any`

### 6.1 Edit Flow

- `order.order.update_any`
- `order.order.update_own`
- `order.order.update_project`
- `order.order.allow_customer_edit`

### 6.2 Cancel Flow

- `order.order.cancel`

### 6.3 Approval Flow

- `order.order.approve_customer`
- `order.order.approve_admin`

## 7. FE Permission Flags From Backend

Backend calculates per-order actions. FE should not recalculate business rules from status + role.

Main fields:

- `permissions.canEdit`
- `permissions.canEditBcRelevantFields` (detail only)
- `permissions.canEditTruckFields` (detail only)
- `permissions.canAllowCustomerEdit`
- `permissions.canCancel`
- `permissions.canReview`
- `isCustomerEditAllowed`

## 8. Key Business Decisions

### 8.1 Edit Order

- Authorized internal users can edit non-cancelled orders; confirmed technical fields remain locked.
- Admin edit does not trigger re-approval.
- Customer creator can edit only their own order.
- External users with `order.order.update_project` can edit other users' orders in the same active project.
- `order_sent` is not editable by external users.
- Confirmed full edit is always rejected for external users, regardless of saved allowance/history.
- Confirmed internal edits never reconcile items, refresh technical snapshots or repair missing bindings.
- Planned PCS are server-owned; retained lines preserve the counter, and allocated deletion/replacement or quantity below commitment is blocked at other editable statuses.

### 8.2 Allow Customer Edit

- Existing permission and visibility remain; a visible button does not promise action success.
- Confirmed requests return HTTP 400 `OrderNotEditable`; other statuses remain ineligible.
- No allowance, success audit or email is created, and saved allowances cannot reset confirmed approval.

### 8.3 Cancel Order

- Internal audience and `order.order.cancel` permission are both required.
- Confirmed status, any SO staging history or positive PANEL planned quantity blocks cancellation.
- Final status: `order_cancelled`.
- Cancelled orders disable other order actions.
- Active replacement claims are cancelled.

### 8.4 Email

- `ORDER_UPDATED` is sent only when edit acts as a resubmission and resets status to `order_created`.
- Normal admin edit without status reset sends `ORDER_UPDATED_BY_ADMIN`.
- External project-scoped edit with `order.order.update_project` sends `ORDER_UPDATED_BY_PROJECT_EDITOR`.
- External own-order edit with `order.order.update_own` does not send the PL-163 edit email events.
- Normal edits without status reset do not send `ORDER_UPDATED`.
- Rejection emails use `tb_order.rejectNote` as `Reject Reason`.
- Order email receivers follow `docs/email/order-email-receiver-matrix.md`.

### 8.5 Change Log

- Successful meaningful order edits also persist a structured change log in `tb_order_change_log`.
- This log stores business-facing field and item diffs.
- It is separate from `tb_order_status_log`, which remains the status/timeline log.
- PL-163 edit emails read the `What's changed` section from this persisted change log.

## 9. Key Files

### 9.1 Order Domain

- `src/usecases/order/helpers/OrderPermissionHelper.ts`
- `src/usecases/order/UpdateOrderUseCase.ts`
- `src/usecases/order/AllowCustomerEditUseCase.ts`
- `src/usecases/order/CancelOrderUseCase.ts`
- `src/usecases/order/GetOrderUseCase.ts`
- `src/usecases/order/ListOrdersUseCase.ts`

### 9.2 Logging

- `src/usecases/order/helpers/OrderChangeLogHelper.ts`
- `src/usecases/orderChangeLog/CreateOrderChangeLogUseCase.ts`
- `src/usecases/orderStatusLog/helpers/OrderStatusLogHelper.ts`
- `src/usecases/orderStatusLog/CreateOrderStatusLogUseCase.ts`

### 9.3 Replacement Claim

- `src/usecases/orderReplacementClaim/CreateOrderReplacementClaimUseCase.ts`
- `src/usecases/orderReplacementClaim/ApproveOrderReplacementClaimUseCase.ts`

### 9.4 API Wiring

- `src/controllers/api/OrderController.ts`
- `src/controllers/api/OrderReplacementClaimController.ts`
- `src/routes/v1/OrderRouter.ts`

### 9.5 Constants / Models / Schema

- `src/constants/AppConstants.ts`
- `src/constants/permissions/order.ts`
- `src/models/OrderModel.ts`
- `src/models/OrderReplacementClaimModel.ts`
- `src/schemas/OrderSchema.ts`
- `src/schemas/OrderReplacementClaimSchema.ts`

## 10. Debugging Notes

If there is an FE action button issue:

- check `OrderPermissionHelper.ts`
- check order list/detail response

If there is an edit flow issue:

- check `UpdateOrderUseCase.ts`
- check whether the user is internal/admin or external/customer
- check order status
- check the current status, trusted audience and saved field controls; an old allowance cannot reopen confirmed full edit

If there is a cancel flow issue:

- check `CancelOrderUseCase.ts`
- check permission `order.order.cancel`
- check cancelled/confirmed status, latest staging processing/history and positive PANEL planning commitment

If replacement claim behavior after cancel looks wrong:

- check cascade logic in `CancelOrderUseCase.ts`
- check review guard in `ApproveOrderReplacementClaimUseCase.ts`

## 11. Related Docs

- `docs/order/cancel-edit/edit-order-flow.md`
- `docs/order/cancel-edit/cancel-order-flow.md`
- `docs/order/cancel-edit/order-column-lifecycle.md`
- `docs/order/order-change-log.md`
- `docs/email/order-email-receiver-matrix.md`
- FE wiring docs live in `docs/idle-wiring/`
