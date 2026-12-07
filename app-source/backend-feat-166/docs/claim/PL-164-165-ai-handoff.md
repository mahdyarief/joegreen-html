# PL-164/PL-165 AI Handoff

## Current State

PL-164 adds `UNDER_REVIEW` as an optional replacement claim status.

Valid review flows:

```text
SUBMITTED -> UNDER_REVIEW
SUBMITTED -> APPROVED
SUBMITTED -> REJECTED
UNDER_REVIEW -> APPROVED
UNDER_REVIEW -> REJECTED
```

Final statuses cannot be reviewed again:

```text
APPROVED
REJECTED
CANCELLED
```

Replacement claim approval is one-time per claim. Partial approval is supported only within the single approval action by setting `approvedQty` per claim item.

## PM Hold: Order Timeline Logs

PM update 18/05/2026:

Replacement claim order timeline log persistence is temporarily disabled.

Keep these parts available:

- DB columns/indexes for replacement claim timeline support
- constants/event keys
- status-label mapping
- API response contract support in order status log helper

Do not persist replacement claim timeline events to `tb_order_status_log` until PM confirms rollout.

## Under Review Email

Replacement claim under-review email is active even while timeline log persistence is on PM hold.

Trigger:

```text
Admin marks claim as UNDER_REVIEW
```

Event:

```text
REPLACEMENT_CLAIM_UNDER_REVIEW
```

Recipients:

```text
Customer Creator + Customer Approver
```

Resolution follows the order email receiver matrix:

- Customer Creator is relation-based from `Order.CreatedByAccountId`.
- Customer Approver is permission-based from active project members with `order.order.approve_customer`.
- Recipients are deduped by normalized email.

CTA:

```text
/projects/order-history/{orderId}
```

Data loading:

- use claim-specific lightweight email queries
- use `tb_order_item` snapshot fields for item name/product code
- do not join `Item`, `ProductMaster`, uploads, or photos

The disabled code is intentionally left commented so it can be re-enabled by uncommenting imports and the log-write blocks.

## Event Keys Kept

These constants remain available in `src/constants/AppConstants.ts`:

```text
ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_SUBMITTED
ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_UNDER_REVIEW
ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_APPROVED
ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_REJECTED
```

Expected labels and notes when PM hold is lifted:

| Event | statusLabel | note |
| --- | --- | --- |
| `REPLACEMENT_CLAIM_SUBMITTED` | `Replacement Claim Submitted` | `Customer submitted replacement claim` |
| `REPLACEMENT_CLAIM_UNDER_REVIEW` | `Claim Under Review` | `Replacement claim is under review` |
| `REPLACEMENT_CLAIM_APPROVED` | `Replacement Claim Approved` | `Admin approved replacement claim` |
| `REPLACEMENT_CLAIM_REJECTED` | `Replacement Claim Rejected` | `Admin rejected replacement claim` |

## Main Files

Review flow:

```text
src/usecases/orderReplacementClaim/CreateOrderReplacementClaimUseCase.ts
src/usecases/orderReplacementClaim/ApproveOrderReplacementClaimUseCase.ts
src/constants/AppConstants.ts
src/usecases/orderStatusLog/helpers/OrderStatusLogHelper.ts
```

Permissions/action hints:

```text
src/usecases/orderReplacementClaim/helpers/OrderReplacementClaimPermissionHelper.ts
```

Print guard:

```text
src/usecases/order/PrintOrderPdfUseCase.ts
src/usecases/order/helpers/OrderPrintDtoHelper.ts
```

Tests:

```text
tests/integration/usecases/orderReplacementClaim
tests/integration/usecases/orderStatusLog/createOrderStatusLog.test.ts
tests/unit/helpers/order/orderReplacementClaimPermissionHelper.test.ts
tests/unit/helpers/order/orderStatusLogHelper.test.ts
tests/unit/helpers/order/orderPrintDtoHelper.test.ts
```

## Re-enable Timeline Logs

When PM confirms rollout:

1. In `CreateOrderReplacementClaimUseCase.ts`, uncomment:
   - `ORDER_LOG_EVENT_TYPE`
   - `createOrderStatusLogUseCase`
   - `ORDER_REPLACEMENT_CLAIM_LOG_NOTE`
   - submitted log block after claim item/photo persistence

2. In `ApproveOrderReplacementClaimUseCase.ts`, uncomment:
   - `createOrderStatusLogUseCase`
   - body of `createReplacementClaimOrderLog`
   - remove `void params`

3. Update integration tests back to expecting persisted logs:
   - submitted claim creates `REPLACEMENT_CLAIM_SUBMITTED`
   - under review creates `REPLACEMENT_CLAIM_UNDER_REVIEW`
   - approve creates `REPLACEMENT_CLAIM_APPROVED`
   - reject creates `REPLACEMENT_CLAIM_REJECTED`

## Test Commands

```powershell
rtk powershell -NoProfile -Command "& .\node_modules\.bin\tsc.cmd --noEmit"
rtk powershell -NoProfile -Command "& .\node_modules\.bin\vitest.cmd run --project integration tests/integration/usecases/orderReplacementClaim"
rtk powershell -NoProfile -Command "& .\node_modules\.bin\vitest.cmd run --project integration tests/integration/usecases/orderStatusLog/createOrderStatusLog.test.ts"
rtk powershell -NoProfile -Command "& .\node_modules\.bin\vitest.cmd run --project unit tests/unit/helpers/order/orderReplacementClaimPermissionHelper.test.ts tests/unit/helpers/order/orderStatusLogHelper.test.ts tests/unit/helpers/order/orderPrintDtoHelper.test.ts"
```

## AI Prompt Starter

Use this prompt for future AI work:

```text
You are working on JoeGreen Panel backend in repo backend-164-replacement-claim-under-review.
Read docs/claim/PL-164-165-ai-handoff.md first.
Important PM update 18/05/2026: replacement claim timeline log persistence is temporarily disabled. Keep constants/contracts, but do not persist replacement claim events to tb_order_status_log unless explicitly asked to lift the PM hold.
Follow existing repo patterns, keep tests permission-based, and run the PL-164/165 focused test commands before finalizing.
```
