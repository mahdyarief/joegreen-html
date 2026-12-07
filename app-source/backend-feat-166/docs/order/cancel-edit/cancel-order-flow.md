# Cancel Order Flow

## 1. Purpose

This document is the source of truth for current cancel order behavior.

It covers:

- who can cancel orders
- final order state
- replacement claim impact
- order log behavior
- backend flags for FE

## 2. Final Business Rules

### 2.1 Admin

- Authorized internal users can cancel an eligible non-confirmed, non-cancelled SO.
- Any SO staging history, including FAILED/SUCCESS/CANCELLED, blocks cancellation;
  pending/processing/retry-scheduled staging retains the processing-specific error.
- A positive PANEL `qtyProductionPlanned` also blocks cancellation.
- Header state is checked under lock before dependency queries or writes. Status,
  active-claim cascade and audit commit atomically; rejection changes none of them.
- This is local cancellation only, with no BC reversal or planning release.

### 2.2 Customer

- Cannot cancel orders.

### 2.3 Result of Cancel

- Order status becomes `order_cancelled`.
- Order log is written.
- Main order actions become inactive.
- Customer edit allow flag is cleared.

## 3. Replacement Claim Impact

When an order is cancelled:

- `SUBMITTED -> CANCELLED`
- `UNDER_REVIEW -> CANCELLED`
- `APPROVED -> CANCELLED`
- `REJECTED` remains `REJECTED`

Notes:

- No dedicated replacement claim log is added by the cancel flow.
- The order timeline is enough for this cascade.

## 4. Important Status Rules

- `order_cancelled` is a final state.
- Cancelled orders:
  - cannot be edited
  - cannot be reviewed
  - cannot be allowed for customer edit
  - cannot be cancelled again
  - cannot be used to create replacement claims

## 5. Permissions

### 5.1 Permission

- `order.order.cancel` (`INTERNAL`)

### 5.2 Backend Action Flag

- `permissions.canCancel`

FE should consume `canCancel` and should not infer cancel eligibility from status.
The flag retains existing visibility for internal permitted users on non-cancelled,
non-processing SOs. The action can still reject confirmed/history/allocation
dependencies with HTTP 400; visibility does not promise mutation success.

## 6. Main API

### 6.1 Cancel Order

- `POST /orders/:id/cancel`

Request:

- path param `id`
- no request body

Response:

- `id`
- `orderCode`
- `status`

### FE Integration

- List/detail callers show Cancel from BE `permissions.canCancel`; they do not infer action eligibility from role names or status. Keep the existing confirmation before the request and loading state during it.
- The existing `app/components/cancel-order-button.tsx` calls the generated cancel method with the order ID and no body. A rejection displays the returned BE message and does not optimistically mark the SO or claims cancelled.
- After success, the mutation invalidates order lists, that SO detail and its replacement-claim queries. Render the returned/refetched state and action flags rather than maintaining a second FE lifecycle rule.
- Current audience/status/history/allocation guards above supersede the historical JOE-138 all-status cancellation examples. This guide owns current wiring and behavior.

## 7. Logging

Cancel order is recorded as a status transition:

- `fromStatus = previous status`
- `toStatus = order_cancelled`

Default note:

- `Cancelled by {actorRole}`

## 8. Key Files

- `src/usecases/order/CancelOrderUseCase.ts`
- `src/usecases/order/helpers/OrderPermissionHelper.ts`
- `src/usecases/orderStatusLog/helpers/OrderStatusLogHelper.ts`
- `src/usecases/orderReplacementClaim/ApproveOrderReplacementClaimUseCase.ts`
- `src/controllers/api/OrderController.ts`
- `src/controllers/api/OrderReplacementClaimController.ts`
- `src/routes/v1/OrderRouter.ts`

## 9. Related Tests

- `tests/unit/helpers/order/orderPermissionHelper.test.ts`
- `tests/unit/helpers/order/orderStatusLogHelper.test.ts`
- `tests/integration/usecases/order/cancelOrder.test.ts`
- `tests/integration/usecases/orderReplacementClaim/cancelOrderReplacementClaimImpact.test.ts`
- `tests/integration/usecases/order/getOrder.test.ts`
- `tests/integration/usecases/order/listOrders.test.ts`
- `tests/integration/middlewares/requirePermissionMiddleware.test.ts`

## 10. Common Pitfalls

- Do not use order status directly to decide whether FE shows the cancel button.
- Do not move `REJECTED` replacement claims to `CANCELLED`.
- Do not forget to clear the allow-customer-edit flag when an order is cancelled.
- `CANCELLED` replacement claims cannot be reviewed again.
- Replacement claim review is only for active/reviewable statuses, such as `SUBMITTED` and `UNDER_REVIEW`.
