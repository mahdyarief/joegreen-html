# PL-164/PL-165 Replacement Claim Under Review Implementation Plan

## Context

JoeGreen Panel uses order-based technical/project ordering, not retail e-commerce. Replacement claims are attached to confirmed orders and currently have this claim lifecycle:

```text
SUBMITTED -> APPROVED
SUBMITTED -> REJECTED
SUBMITTED/APPROVED -> CANCELLED when parent order is cancelled
```

PL-164 adds an optional `UNDER_REVIEW` claim status for cases that need field verification before a final approve/reject decision. PL-165 requires replacement-claim events to appear in the order log/timeline.

## Current Audit Summary

Order log table currently stores order status transitions only:

```text
tb_order_status_log
- id
- OrderId
- fromStatus
- toStatus
- ActionByAccountId
- actorRole
- note
- createdAt
```

`fromStatus` and `toStatus` are order-status enums and must remain order statuses only.

Current status-log endpoint:

```http
GET /v1/orders/:orderId/status-logs
```

Current response shape returns raw log rows in a paginated wrapper:

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "count": 1,
    "records": [
      {
        "id": 1,
        "OrderId": 31,
        "fromStatus": null,
        "toStatus": "order_created",
        "ActionByAccountId": "account-id",
        "actorRole": "Customer Creator",
        "note": "Order submitted by Customer Creator",
        "createdAt": "2026-05-16T..."
      }
    ],
    "page": 1,
    "pageSize": 10,
    "pageNum": 1
  }
}
```

FE currently renders order status labels from `toStatus`, for example:

```text
order_created -> Order Created
order_rejected_by_customer -> Order Rejected By Customer
order_sent -> Order Sent
order_rejected_by_admin -> Order Rejected By Admin
order_confirmed -> Order Confirmed
order_cancelled -> Order Cancelled
```

If replacement-claim events are inserted with `toStatus = order_confirmed` only, FE will render `Order Confirmed`, which does not satisfy PL-165. We need a separate timeline event contract.

## Design Decisions

1. `UNDER_REVIEW` is an official replacement-claim status.

2. `UNDER_REVIEW` is optional. Valid claim transitions:

```text
SUBMITTED -> UNDER_REVIEW
SUBMITTED -> APPROVED
SUBMITTED -> REJECTED
UNDER_REVIEW -> APPROVED
UNDER_REVIEW -> REJECTED
SUBMITTED/UNDER_REVIEW/APPROVED -> CANCELLED when parent order is cancelled
```

3. `fromStatus` and `toStatus` remain order statuses only.

4. Replacement-claim order-log entries are order timeline events with unchanged order status:

```text
fromStatus = current order.status
toStatus = current order.status
eventType = replacement-claim event code
statusLabel = computed response label
```

5. Store `eventType` as `TINYINT.UNSIGNED` in DB for compactness, but return both numeric and string representations in API responses.

6. Store `OrderReplacementClaimId` on order log rows to keep claim events traceable.

7. Compute `statusLabel` in backend response. Do not store labels in DB.

8. Reuse existing permission `order.replacement_claim.approve` as review permission for:
   - mark under review
   - approve
   - reject

9. Keep validation mostly outside transaction to follow existing repo pattern and keep transactions short. Use conditional updates inside transaction/write phase to prevent stale/double action where needed.

## Event Type Contract

Add event-type constants, preferably in `src/constants/AppConstants.ts` or a dedicated order-status-log helper constant if cleaner.

Recommended DB numeric codes:

```ts
ORDER_LOG_EVENT_TYPE = {
  ORDER_STATUS_CHANGED: 1,
  ORDER_ACTION: 2,
  REPLACEMENT_CLAIM_SUBMITTED: 21,
  REPLACEMENT_CLAIM_UNDER_REVIEW: 22,
  REPLACEMENT_CLAIM_APPROVED: 23,
  REPLACEMENT_CLAIM_REJECTED: 24,
} as const
```

Recommended response fields:

```json
{
  "eventTypeCode": 22,
  "eventType": "REPLACEMENT_CLAIM_UNDER_REVIEW",
  "statusLabel": "Claim Under Review"
}
```

Replacement-claim labels and notes:

| Event | statusLabel | note |
| --- | --- | --- |
| `REPLACEMENT_CLAIM_SUBMITTED` | `Replacement Claim Submitted` | `Customer submitted replacement claim` |
| `REPLACEMENT_CLAIM_UNDER_REVIEW` | `Claim Under Review` | `Replacement claim is under review` |
| `REPLACEMENT_CLAIM_APPROVED` | `Replacement Claim Approved` | `Admin approved replacement claim` |
| `REPLACEMENT_CLAIM_REJECTED` | `Replacement Claim Rejected` | `Admin rejected replacement claim` |

Existing order logs:

| Case | eventType | statusLabel |
| --- | --- | --- |
| real order status transition | `ORDER_STATUS_CHANGED` | computed from `toStatus` |
| action-only order log where `fromStatus === toStatus` | `ORDER_ACTION` | action label or computed fallback |

FE recommendation:

```ts
displayStatus = record.statusLabel ?? mask(record.toStatus)
```

## API Contract Changes

### Replacement Claim Review Action

Existing endpoint remains backward-compatible:

```http
POST /v1/replacement-claims/:replacementClaimId/approval
```

Existing payloads remain:

```json
{ "action": "approve", "items": [{ "id": "claim-item-id", "approvedQty": 2 }] }
```

```json
{ "action": "reject", "note": "Claim photos are unclear" }
```

Add new payload:

```json
{ "action": "under_review" }
```

Recommended response:

```json
{
  "message": "Data updated successfully",
  "data": {
    "id": "claim-id",
    "status": "UNDER_REVIEW",
    "code": null
  }
}
```

### Replacement Claim List/Detail Action Hints

Add permissions/action hints to claim list and detail responses:

```json
"permissions": {
  "canMarkUnderReview": true,
  "canApprove": true,
  "canReject": true
}
```

Rules:

| Claim status | has review permission | canMarkUnderReview | canApprove | canReject |
| --- | --- | ---: | ---: | ---: |
| `SUBMITTED` | yes | true | true | true |
| `UNDER_REVIEW` | yes | false | true | true |
| `APPROVED` | yes/no | false | false | false |
| `REJECTED` | yes/no | false | false | false |
| `CANCELLED` | yes/no | false | false | false |
| any | no | false | false | false |

Controller must pass `roleId` to claim list/detail use cases so backend can compute permission hints.

### Order Status Log Response

Extend log rows:

```json
{
  "id": 10,
  "OrderId": 31,
  "fromStatus": "order_confirmed",
  "toStatus": "order_confirmed",
  "eventTypeCode": 22,
  "eventType": "REPLACEMENT_CLAIM_UNDER_REVIEW",
  "statusLabel": "Claim Under Review",
  "OrderReplacementClaimId": "claim-id",
  "ActionByAccountId": "admin-id",
  "actorRole": "Admin",
  "note": "Replacement claim is under review",
  "createdAt": "2026-05-16T..."
}
```

## Batch Implementation Plan

### Batch 1 - Database, Constants, Models

- [x] Add `UNDER_REVIEW` to `ORDER_REPLACEMENT_CLAIM.STATUS`.
- [x] Add event type constants and derived types.
- [x] Add migration to alter `tb_order_replacement_claim.status` enum:
  - `SUBMITTED`
  - `UNDER_REVIEW`
  - `APPROVED`
  - `REJECTED`
  - `CANCELLED`
- [x] Add migration to `tb_order_status_log`:
  - `eventType TINYINT.UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Order timeline event type code'`
  - `OrderReplacementClaimId CHAR(36) NULL COMMENT 'Optional FK/reference to replacement claim for claim timeline events'`
  - index `idx_order_status_log_replacement_claim` on `OrderReplacementClaimId`
  - optional index `idx_order_status_log_order_event` on `(OrderId, eventType, createdAt)` only if needed; existing `OrderId` access is enough for current endpoint.
- [x] Decide FK vs no FK for `OrderReplacementClaimId`.
  - Recommended: add FK with `ON DELETE SET NULL` if migration order and table state are safe.
  - If avoiding FK friction, keep indexed nullable reference and rely on application integrity.
- [x] Update `OrderReplacementClaimModel`.
- [x] Update `OrderStatusLogModel`.
- [x] Update `TModels` only if model type shape requires it.

### Batch 2 - Order Log Helpers and Response Mapping

- [x] Extend `OrderStatusLogHelper` with:
  - event code to string name mapping
  - event code to status label mapping
  - event code to default note mapping
  - order status to label mapping for backward-compatible order logs
- [x] Update `CreateOrderStatusLogUseCase` to accept optional:
  - `eventType`
  - `OrderReplacementClaimId`
- [x] Default event type:
  - if omitted and `fromStatus === toStatus`, use `ORDER_ACTION`
  - otherwise use `ORDER_STATUS_CHANGED`
  - preserve current behavior for old callers.
- [x] Update `BulkCreateOrderStatusLogUseCase` / `buildStatusLogRows` to set `eventType = ORDER_STATUS_CHANGED`.
- [x] Update `ListOrderStatusLogsUseCase` to normalize rows to plain JSON and append:
  - `eventTypeCode`
  - `eventType`
  - `statusLabel`
- [x] Keep query simple:
  - `WHERE OrderId = :id`
  - `ORDER BY createdAt/id`
  - no join needed for timeline list.

### Batch 3 - Replacement Claim Status Flow

- [x] Update `ReplacementClaimApprovalSchema` action enum:
  - `approve`
  - `reject`
  - `under_review`
- [x] Keep approve validation:
  - items required
  - item IDs unique
  - approvedQty <= claimQty
  - at least one approvedQty > 0
- [x] Keep reject validation:
  - note required
- [x] Add under-review validation:
  - no items required
  - no note required
- [x] Update approval use case behavior:
  - `under_review` allowed only from `SUBMITTED`
  - `approve` allowed from `SUBMITTED` or `UNDER_REVIEW`
  - `reject` allowed from `SUBMITTED` or `UNDER_REVIEW`
- [x] Use conditional status update in write phase:
  - under review: `WHERE id = :id AND status = 'SUBMITTED'`
  - approve/reject: `WHERE id = :id AND status IN ('SUBMITTED', 'UNDER_REVIEW')`
  - if affected rows is 0, throw stable business error.
- [x] Continue using short transactions.
- [x] Add order log creation inside the same claim create/review transaction where feasible.
- [x] For claim create:
  - create order log `REPLACEMENT_CLAIM_SUBMITTED`
  - note `Customer submitted replacement claim`
- [x] For under review:
  - update claim to `UNDER_REVIEW`
  - create order log `REPLACEMENT_CLAIM_UNDER_REVIEW`
  - note `Replacement claim is under review`
- [x] For approve:
  - existing code/sequence behavior remains
  - create order log `REPLACEMENT_CLAIM_APPROVED`
  - note `Admin approved replacement claim`
- [x] For reject:
  - existing reject reason behavior remains
  - create order log `REPLACEMENT_CLAIM_REJECTED`
  - note `Admin rejected replacement claim`
- [x] Pass `actorRole` into replacement claim use cases from controller.

### Batch 4 - Cancel Order Cascade

- [x] Update cancel cascade active claim statuses:

```text
SUBMITTED
UNDER_REVIEW
APPROVED
```

- [x] Keep rejected claims untouched.
- [x] Keep already cancelled claims untouched.
- [x] No separate replacement-claim order log is required for automatic cancellation unless product asks for it later; current PL-165 only lists submitted/approved/rejected/under review.

### Batch 5 - Permissions and Action Hints

- [x] Reuse permission `order.replacement_claim.approve` as review permission.
- [x] Add helper for claim action hints, for example:

```ts
getOrderReplacementClaimPermissions(status, permissionCodes)
```

- [x] Add `permissions` to claim list records.
- [x] Add `permissions` to claim detail response.
- [x] Controller must pass `roleId` into:
  - list replacement claims
  - get replacement claim detail
  - not needed for list replacement claims by order; that endpoint is history-only.
- [x] Keep FE button logic driven by response:
  - `canMarkUnderReview`
  - `canApprove`
  - `canReject`

### Batch 6 - Swagger and Locales

- [x] Update Swagger in `OrderReplacementClaimController`:
  - status enum includes `UNDER_REVIEW`
  - approval action enum includes `under_review`
  - response examples include `UNDER_REVIEW`
  - explain optional flow: approve/reject can happen directly from submitted.
- [x] Update Swagger in `OrderController` status-log response:
  - `eventTypeCode`
  - `eventType`
  - `statusLabel`
  - `OrderReplacementClaimId`
- [x] Update Swagger in `OrderController` replacement-claim-by-order enum to include `CANCELLED` and `UNDER_REVIEW`.
- [x] Add locale keys if using new error keys:
  - `ReplacementClaimInvalidTransition`
  - optionally keep existing `ReplacementClaimAlreadyReviewed` for final/cancelled status.
  - Batch 6 note: no new locale key is used; existing `ReplacementClaimAlreadyReviewed` remains the active business error.

### Batch 7 - Tests

- [x] Update/create integration tests for claim create:
  - claim status remains `SUBMITTED`
  - order log event is `REPLACEMENT_CLAIM_SUBMITTED`
  - statusLabel is `Replacement Claim Submitted` through status-log list use case.
- [x] Update/create integration tests for under review:
  - `SUBMITTED -> UNDER_REVIEW`
  - order log event is `REPLACEMENT_CLAIM_UNDER_REVIEW`
  - second under-review attempt fails.
- [x] Update approval tests:
  - approve directly from `SUBMITTED`
  - reject directly from `SUBMITTED`
  - approve from `UNDER_REVIEW`
  - reject from `UNDER_REVIEW`
  - final statuses cannot be reviewed again.
- [x] Update cancel order replacement claim impact tests:
  - `UNDER_REVIEW -> CANCELLED`
  - `REJECTED` remains `REJECTED`
- [x] Add unit tests for status log helper mappings:
  - event code to event name
  - event code to status label
  - order status fallback labels.
- [x] Update status-log integration tests for default event types:
  - order status transitions produce `ORDER_STATUS_CHANGED`
  - action-only order logs produce `ORDER_ACTION`.

### Batch 8 - Verification

- [x] Run type-check/build:

```bash
yarn build
```

- [x] Run focused tests:

```bash
yarn test tests/integration/usecases/orderReplacementClaim/approveOrderReplacementClaim.test.ts
yarn test tests/integration/usecases/orderReplacementClaim/createOrderReplacementClaim.test.ts
yarn test tests/integration/usecases/orderReplacementClaim/cancelOrderReplacementClaimImpact.test.ts
yarn test tests/integration/usecases/orderStatusLog/createOrderStatusLog.test.ts
```

- [x] Run unit helper tests:

```bash
yarn test tests/unit/helpers/order/orderStatusLogHelper.test.ts
```

- [x] Generate Swagger:

```bash
yarn api:docs:gen
```

- [x] If DB is available, run migration locally/test environment.

Batch 8 note: verification was rerun with local binaries because `yarn` was not available in PATH in the final sandbox turn:

```bash
.\node_modules\.bin\tsc.cmd
node consoles\ApiDocsGen.js
.\node_modules\.bin\vitest.cmd run --project integration tests/integration/usecases/orderReplacementClaim/createOrderReplacementClaim.test.ts tests/integration/usecases/orderReplacementClaim/approveOrderReplacementClaim.test.ts tests/integration/usecases/orderReplacementClaim/cancelOrderReplacementClaimImpact.test.ts
.\node_modules\.bin\vitest.cmd run --project integration tests/integration/usecases/orderStatusLog/createOrderStatusLog.test.ts
.\node_modules\.bin\vitest.cmd run --project unit tests/unit/helpers/order/orderStatusLogHelper.test.ts
```

## Files Expected To Change

Core:

- `src/constants/AppConstants.ts`
- `src/models/OrderReplacementClaimModel.ts`
- `src/models/OrderStatusLogModel.ts`
- `src/schemas/OrderReplacementClaimSchema.ts`
- `src/usecases/orderReplacementClaim/CreateOrderReplacementClaimUseCase.ts`
- `src/usecases/orderReplacementClaim/ApproveOrderReplacementClaimUseCase.ts`
- `src/usecases/orderReplacementClaim/ListOrderReplacementClaimsUseCase.ts`
- `src/usecases/orderReplacementClaim/ListOrderReplacementClaimsByOrderUseCase.ts`
- `src/usecases/orderReplacementClaim/GetOrderReplacementClaimUseCase.ts`
- `src/usecases/order/CancelOrderUseCase.ts`
- `src/usecases/orderStatusLog/CreateOrderStatusLogUseCase.ts`
- `src/usecases/orderStatusLog/BulkCreateOrderStatusLogUseCase.ts`
- `src/usecases/orderStatusLog/ListOrderStatusLogsUseCase.ts`
- `src/usecases/orderStatusLog/helpers/OrderStatusLogHelper.ts`
- `src/controllers/api/OrderReplacementClaimController.ts`
- `src/controllers/api/OrderController.ts`
- `migrations/*`
- `locales/en.json`
- `locales/id.json`

Tests:

- `tests/unit/helpers/order/orderStatusLogHelper.test.ts`
- `tests/integration/usecases/orderReplacementClaim/createOrderReplacementClaim.test.ts`
- `tests/integration/usecases/orderReplacementClaim/approveOrderReplacementClaim.test.ts`
- `tests/integration/usecases/orderReplacementClaim/cancelOrderReplacementClaimImpact.test.ts`
- `tests/integration/usecases/orderReplacementClaim/listOrderReplacementClaims.test.ts`
- `tests/integration/usecases/orderReplacementClaim/listOrderReplacementClaimsByOrder.test.ts`
- `tests/integration/usecases/orderReplacementClaim/getOrderReplacementClaim.test.ts`
- `tests/integration/usecases/orderStatusLog/createOrderStatusLog.test.ts`
- `tests/integration/usecases/orderStatusLog/bulkCreateOrderStatusLog.test.ts`

Generated:

- `public/api-docs.json` after `yarn api:docs:gen`

## Risks and Mitigations

### Risk: FE still uses `toStatus` only

Mitigation: add `statusLabel` while preserving `toStatus`. Communicate FE should render `statusLabel ?? mask(toStatus)`.

### Risk: MySQL enum migration

Mitigation: add a new migration that fully restates enum values including `UNDER_REVIEW`; keep down migration restating the previous set if needed.

### Risk: action-only logs get misclassified

Mitigation: default `eventType` in create helper:

```text
fromStatus === toStatus -> ORDER_ACTION
otherwise -> ORDER_STATUS_CHANGED
```

Bulk order creation remains explicit `ORDER_STATUS_CHANGED`.

### Risk: stale/double review action

Mitigation: keep validation outside transaction, but use conditional update in transaction/write phase and check affected row count.

### Risk: order print accidentally includes replacement claim timeline

Mitigation: order print currently reads only `toStatus` and approval cycle data. Do not alter print queries to depend on `eventType`; replacement claim logs keep `toStatus` unchanged.

## Open Items Before Coding

- [x] Confirm whether `OrderReplacementClaimId` should have DB FK or indexed nullable reference only. Final decision: use nullable DB FK with `ON DELETE SET NULL`.
- [x] Confirm whether automatic order cancellation should create a replacement-claim cancellation timeline event. Final decision: no separate replacement-claim cancellation timeline event in PL-165 scope.
- [x] Confirm whether `permissions` are required in by-order claim history as well as global claim list/detail. Final decision: no permissions in by-order claim history; keep permissions only in global claim list and claim detail.
