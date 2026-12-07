# SO Staging

Last updated: 2026-10-09

PM has deferred customer PO transmission to BC; local PO generation/display/edit
remains active. Deployment verification must confirm PO omission and stable
staging/retry behavior in the target BC environment.

## Purpose

This document is the current source of truth for JoeGreen E-Ordering Sales Order (SO) staging to Business Central (BC).

Use this file for:

- Understanding the current SO staging MVP behavior.
- Backend, worker, and FE alignment before changing order confirmation or BC SO staging logic.
- AI handoff when a thread needs current SO rules without reading old implementation plans.
- Production-grade refactor preparation.

Historical SO implementation plans, old mapping analysis, old contract files, and old FE handoff prompts are superseded by this file.

## Current MVP Behavior

SO staging is driven by Project-linked BSO.

- BC BSO Header is the E-Ordering Project source.
- Order header references `ProjectId`.
- Order create/update does not ask users to select BSO header or BSO line.
- Backend derives SO staging BSO header from Project.
- Backend derives SO staging BSO line from active `tb_project_bso_line_product`.
- One E-Ordering order item can create one or more final BC SO staging rows when quantity is split across multiple matching BSO lines.
- Admin confirm starts BC SO staging processing.
- Admin confirm validates local Project BSO status and then checks current BC BSO status realtime.
- Admin confirm performs a BC BSO line availability pre-check before creating the SO staging outbox.
- Backend allocates requested quantity FIFO across active Project-BSO line mappings for the same product and panel length.
- Order status remains `order_sent` while BC staging is processing.
- Worker changes order status to `order_confirmed` only after BC staging POST and BC process function succeed.
- Quantity shortage blocks confirm and returns structured user-facing shortage rows in PC.
- Completed or unknown BSO status blocks confirm before SO staging outbox creation.
- BC availability check failure blocks confirm with a retryable `503` response and creates no outbox.
- Failed BC staging keeps order status unchanged and returns a user-facing failure.
- SO update/cancel to BC is not implemented in this MVP.
- Delivery dates are not sent to BC for SO staging and are not BC-staging relevant edit fields.
- Delivery date edits still follow normal order date validation, permission, status, and BC processing guards.

## Explicitly Removed / Legacy Behavior

Do not reintroduce these as current behavior:

- SO create/update BSO dropdown.
- SO create/update BSO line dropdown.
- FE-provided BSO header or line fields as source of truth.
- `/v1/dropdown/bc/blanket-sales-orders` for SO create/update.
- `/v1/dropdown/bc/blanket-sales-orders/:bsoId/lines` for SO create/update.
- Order detail `BC Sync` technical section for current MVP.
- Order detail `Retry BC Sync` button for current MVP.
- Order detail item-level BC staging flags for current MVP.
- Order detail `BSO LINE` item-table display.
- Detailed BC errors in customer-facing UI.
- Blind retry while old BC staging rows remain unresolved.

## BC API

SO staging uses the BC Sales/Master company.

```http
POST /api/appCentric/actJGP/v2.0/companies({BC_SALES_COMPANY_ID})/actJGPSOEntries
POST /ODataV4/JGPIntegrationMgt_fnGetBSOLineLineAvailability?company={BC_SALES_COMPANY_ID}
POST /ODataV4/JGPIntegrationMgt_CreateSOFromStaging?company={BC_SALES_COMPANY_ID}
```

BC process function body:

```json
{}
```

Known runtime behavior:

- `actJGPSOEntries` creates one staging row.
- `JGPIntegrationMgt_CreateSOFromStaging` is global per company/staging table.
- The process function does not accept order id, `entryNo`, `externalDocumentNo`, `customerPoNo`, or batch id.
- Do not process multiple unrelated E-Ordering SO contexts in one BC process session.
- BC metadata exposes more writable-looking fields than the app sends. Treat smoke-test payloads as BC experiments, not the E-Ordering runtime contract.
- E-Ordering runtime payload is allocation-based and built from confirm-time FIFO allocation entries.
- `postingDate`, `orderDate`, and `documentDate` are accepted by BC metadata but are not sent by E-Ordering MVP.
- `dueDate` is intentionally omitted in current MVP payloads because BC accepts it as optional.
- Customer PO is not sent to BC, per PM decision. New entries omit `customerPoNo`; the worker strips any historical saved entry field before POST, including retries. Only final PO root metadata is carried for UAT. Previously transmitted BC rows require separate operator review; code does not retract them.
- `JGPIntegrationMgt_fnGetBSOLineLineAvailability` is used at confirm time and is treated as returning the BSO line primary UOM decimal.
- `actJGPBSOs` is checked at confirm time by BSO no to ensure current BC `bsoStatus` is still orderable before staging starts.

## Temporary UAT Error Test Hook

This hook exists only for controlled manual UAT error-path testing. Disable it after testing; removing it is outside the current feature scope.

- Enter the trigger in the normal editable PO input. BE saves the final suffixed `customerPoNumber`, which the hook reads from outbox root metadata. The base stays in the app DB/FE and is not carried to the worker.
- Worker opt-in is `BC_SO_STAGING_UAT_TEST_HOOK_ENABLED=true`, default false. Production indicators in NODE_ENV/APP_ENV/BC environment override opt-in.
- Root final PO metadata is local-only. Historical root base metadata is ignored; any historical entry `customerPoNo` is stripped before dispatch.
- Worker applies the hook only when building the BC POST payload.
- Local outbox payload and item logs keep the original backend-generated `entryNo`.
- Normal orders without these trigger values are unchanged.

Supported trigger values:

Before testing, confirm `entryNo = 900000001` already exists in the target BC
non-production company. The hook does not create that prerequisite row; without
it, a duplicate Entry No error is not guaranteed. Use disposable UAT orders.

- `BC_TEST_ENTRYNO_EXISTS`
  - Worker sends existing BC `entryNo = 900000001` for staging POST.
  - Expected result: BC rejects the staging insert with duplicate Entry No error.
  - This is the preferred safe error-path test because BC rejects the row before insert.

- `BC_TEST_PARTIAL_DUP`
  - Worker sends the first row normally.
  - Worker sends row 2 and later with existing BC `entryNo = 900000001`.
  - Expected result: at least one row may become local `SUCCESS`, then the next row fails with BC duplicate Entry No error.
  - Use only on disposable UAT orders because this can leave partial staging rows in BC.

Legacy outboxes may retain the exact old `BC_TEST_PARTIAL_ENTRYNO_EXISTS` root
trigger under the same opt-in/non-production restrictions. The two current triggers
match either exactly or with a valid generated suffix. Do not remove root final
PO metadata using old hook-cleanup instructions; it is still used for local identity
and controlled UAT. Disable the hook after testing rather than rewriting payloads.

## BC Contract Summary

Entity: `actJGPSOEntry`

| Field | Type | Max Length | Nullable | Sent By E-Ordering | Rule |
| --- | --- | ---: | --- | --- | --- |
| `id` | `Edm.Guid` | - | no | no | BC generated technical key. |
| `entryNo` | `Edm.Int32` | - | metadata/runtime mismatch | yes | Runtime mandatory, non-zero, globally unique. |
| `blanketOrderNo` | `Edm.String` | 20 | yes | yes | Required by BC/PDF. From Project BSO. |
| `blanketOrderLineNo` | `Edm.Int32` | - | yes | yes | Required by BC/PDF. From Project-BSO line mapping. |
| `postingDate` | `Edm.Date` | - | yes | no | Accepted by BC metadata but omitted by E-Ordering MVP. |
| `orderDate` | `Edm.Date` | - | yes | no | Accepted by BC metadata but omitted by E-Ordering MVP. |
| `documentDate` | `Edm.Date` | - | yes | no | Accepted by BC metadata but omitted by E-Ordering MVP. |
| `dueDate` | `Edm.Date` | - | yes | no | Omitted for MVP. |
| `externalDocumentNo` | `Edm.String` | 35 | yes | yes | E-Ordering `orderCode` for tracing. |
| `customerPoNo` | `Edm.String` | 35 | yes | no | Transmission deferred by PM. Omitted by BE and stripped from historical worker payloads before POST. |
| `currencyCode` | `Edm.String` | 10 | yes | no | Let BC derive. |
| `paymentMethodCode` | `Edm.String` | 10 | yes | no | Let BC derive. |
| `quantity` | `Edm.Decimal` | - | yes | yes | Required. Primary BC quantity. |
| `uomCode` | `Edm.String` | 10 | yes | yes | Primary BC UOM. |
| `quantity2nd` | `Edm.Decimal` | - | yes | panel only | Panel PC quantity. |
| `uom2ndCode` | `Edm.String` | 10 | yes | panel only | Panel secondary UOM, usually `PC`. |
| `unitPrice` | `Edm.Decimal` | - | yes | no | Let BC derive from BSO/setup. |
| `lineAmountDisc` | `Edm.Decimal` | - | yes | no | Let BC derive. |
| `created` | `Edm.Boolean` | - | yes | no | BC readback/status flag after process. |
| `createdDocumentNo` | `Edm.String` | 20 | yes | no | BC readback Sales Order No on staging row when available. |

PDF listed `locationCode`, but current metadata does not expose it on `actJGPSOEntry`; do not send it unless BC changes the API.

## Payload Rules

Common fields:

- `entryNo`: backend generated unique integer.
- `blanketOrderNo`: Project BSO no from `Project.bcBlanketOrderNo`.
- `blanketOrderLineNo`: active Project-BSO line mapping.
- `externalDocumentNo`: E-Ordering `orderCode`.
- `postingDate`, `orderDate`, `documentDate`: accepted by BC metadata but not sent by E-Ordering MVP.
- `customerPoNo`: not sent. Final PO is retained only in local order/outbox metadata; worker never generates a reference.

Panel:

- E-Ordering quantity is PC.
- BC primary quantity is M2.
- Formula: `quantity = pcs * (snapWidthMm / 1000) * (lengthMm / 1000)`.
- `uomCode = "M2"`.
- `quantity2nd = pcs`.
- `uom2ndCode = BSO line uom2nd || "PC"`.
- Missing panel width or length must fail before posting to BC.

Accessory / non-panel:

- `quantity = tb_order_item.quantity`.
- `uomCode = BSO line uom` when available.
- `quantity2nd` and `uom2ndCode` are omitted for MVP.

Example panel payload:

```json
{
  "entryNo": 900000001,
  "blanketOrderNo": "BSO-JGMPL25-00010",
  "blanketOrderLineNo": 70000,
  "externalDocumentNo": "JOE/QF/2896/FR1.6/C/2026/08/000001",
  "quantity": 1.59,
  "uomCode": "M2",
  "quantity2nd": 1,
  "uom2ndCode": "PC"
}
```

Example accessory payload:

```json
{
  "entryNo": 900000002,
  "blanketOrderNo": "BSO-JGMPL25-00010",
  "blanketOrderLineNo": 10000,
  "externalDocumentNo": "JOE/QF/2896/FR1.6/C/2026/08/000001",
  "quantity": 1,
  "uomCode": "BAG"
}
```

## EntryNo

Outboxes keep optional root `customerPoNumber` metadata, without
a payload version. None is mapped to a BC PO field. The worker no longer
applies root/entry PO matching or BC PO length validation to entries, because any
historical `customerPoNo` is discarded at the outbound boundary. Saved payloads
are not rewritten, entry numbers remain stable, and successful staging rows are
still skipped on retry. Saved payloads with an old version marker remain supported;
the unused marker is ignored, never sent to BC. No root PO injection occurs.

No additional re-confirmation restriction depends on payload version or PO root
metadata. Existing processing/success/refresh guards remain authoritative. Review
BC state before retry or re-confirmation, especially after partial staging.
PO/fulfillment/item edit locks remain unchanged even though PO transmission is deferred.

UAT selection uses the saved final `customerPoNumber`, without base metadata or
version detection. Current triggers use anchored regex: exact trigger or trigger
followed by `-(DID|DMY|DSG|SID|SMY|SSG|PID|PMY|PSG)[0-9A-Z]{6}`.
Ordinary POs, extra text, unknown prefixes, and wrong suffix lengths do not match.
The old long partial trigger is supported only as an exact legacy value.
Retry reads the same stored outbox snapshot; it does not load the latest order PO.

Release checks:
- Verify `customerPoNo` is absent on normal, saved legacy, and retry POSTs.
- Verify UAT hook matches saved final PO exactly/with valid suffix, defaults disabled, and
  cannot run in production even when opted in. Production indicators include
  `production`, `prod`, `p-id`, `p-my`, and `p-sg` in NODE_ENV/APP_ENV/BC environment.
- Keep environment labels correct; arbitrary custom BC environment names cannot
  be inferred as production automatically.
- Review partial/dirty staging rows before retry or the global process call.
- Do not re-enable PO mapping without a separate decision and multi-line PO UAT.

For order/PO lifecycle and environment identity, see
[Order Flow](../../order/order_flow_specification.md).

`entryNo` is the BC staging row identity used by E-Ordering.

Rules:

- Runtime mandatory even if metadata is loose.
- Type must fit BC `Int32`.
- Must be unique in BC.
- One final BC staging row gets one `entryNo`.
- One local order item may be represented by multiple final rows if FIFO allocation splits it across multiple BSO lines.
- Backend allocates `entryNo` from local `tb_sequence`.
- Worker consumes the allocated value and must not invent its own sequence.
- Successful item logs with `bcStagingId` keep their previous `entryNo`.
- Failed/not-posted final rows get new `entryNo` values if the same order is confirmed again after failure.

Environment range:

```env
BC_SO_STAGING_ENTRY_NO_START=900000000
BC_SO_STAGING_ENTRY_NO_MAX=999999999
```

Suggested shared BC Trail ranges:

- local: `900000000-999999999`
- development: `800000000-899999999`
- staging SG: `700000000-799999999`
- staging ID: `600000000-699999999`

Do not lower the DB sequence below a value already used in BC.

## Order Confirm Lifecycle

Customer approval flow remains unchanged.

Internal/admin confirm flow:

1. Admin confirms an `order_sent` order through the existing approval endpoint.
2. Backend validates local Project BSO status and blocks completed/unknown status.
3. Backend checks current BC BSO status realtime from Sales/Master company and blocks completed/unknown status.
4. Backend validates Project-BSO resolver and checks BC BSO line availability.
5. Backend blocks confirm with `ORDER_BSO_QUANTITY_INSUFFICIENT` if requested PC quantity cannot be allocated.
6. Backend creates/reuses one SO staging outbox.
7. Backend creates final-row staging logs and allocates `entryNo` in bulk.
8. Backend enqueues `BC_PUSH_OUTBOX` with small job data.
9. Backend returns processing response while order stays `order_sent`.
10. FE polls lightweight SO staging status.
11. Worker posts all final staging rows to BC.
12. Worker calls `JGPIntegrationMgt_CreateSOFromStaging` only after all final staging rows succeed.
13. Worker marks order `order_confirmed` only after BC process success.
14. Worker keeps email behavior held for MVP.

Processing statuses:

- `PENDING`
- `PROCESSING`
- `RETRY_SCHEDULED`

While latest SO staging outbox is processing:

- admin confirm/revise is blocked;
- cancel is blocked;
- edit/update that can affect staging is blocked;
- list/detail permissions return disabled action flags.

After SO staging outbox history exists but is not processing, delivery date edits may still be allowed by normal order permissions because delivery dates are not part of the runtime BC payload.

## Backend API

Existing confirm endpoint:

```http
POST /v1/orders/:orderId/approval
```

Admin confirm can return BC processing metadata:

```json
{
  "id": 123,
  "orderCode": "BSO-JGMPL25-00010/2026/08/000001",
  "status": "order_sent",
  "bcSoStagingStatus": "PENDING",
  "isBcProcessing": true,
  "statusUrl": "/v1/orders/123/bc-so-staging/status"
}
```

Confirm shortage response:

```json
{
  "message": "Some order quantities exceed available BSO quantity.",
  "code": "ORDER_BSO_QUANTITY_INSUFFICIENT",
  "details": {
    "summary": {
      "totalItems": 12,
      "fulfilledItems": 10,
      "insufficientItems": 2,
      "displayedInsufficientItems": 2,
      "truncated": false
    },
    "insufficientItems": [
      {
        "orderItemId": "019fef1c-b214-7e51-8e42-a21f68ee2010",
        "productMasterId": "019fef1c-b214-7e51-8e42-productmaster",
        "productName": "JGP Panel 100mm",
        "productCode": "PANEL-100",
        "displaySpecification": "100 x 64 x 7 x 3000 mm",
        "itemCode": "PS10064073000N00",
        "lengthMm": 3000,
        "requestedPcs": 40,
        "availablePcs": 25,
        "shortagePcs": 15,
        "uom2ndCode": "PC",
        "requestedQuantity": 80,
        "availableQuantity": 50,
        "shortageQuantity": 30,
        "uomCode": "M2"
      }
    ]
  }
}
```

BSO status guard response:

```json
{
  "message": "Project BSO is completed and cannot be used for this transaction.",
  "code": "PROJECT_BSO_COMPLETED",
  "details": {
    "bsoStatus": "COMPLETED"
  }
}
```

BSO status response rules:

- HTTP status is `400` for completed/known non-orderable local or BC status.
- Known local/BC non-orderable codes are `PROJECT_BSO_COMPLETED` and `PROJECT_BSO_NOT_ORDERABLE`.
- Unknown local or BC status is treated as non-orderable.
- If realtime BC status cannot be checked, confirm fails with `ORDER_BSO_STATUS_CHECK_FAILED` as a controlled retryable error and no SO staging outbox is created.
- FE should show a simple user-facing error and should not start BC polling.

Shortage response rules:

- HTTP status is `400`.
- FE should display user-facing PC values: `requestedPcs`, `availablePcs`, and `shortagePcs`.
- `insufficientItems` is capped at 20 for MVP.
- Normal customer-facing UI must not show BSO line no, `entryNo`, staging id, raw BC payload, or technical logs.

BC availability check failure response:

```json
{
  "message": "Unable to verify BSO availability from Business Central. Please try again.",
  "code": "ORDER_BSO_AVAILABILITY_CHECK_FAILED",
  "details": {
    "retryable": true
  }
}
```

Availability failure response rules:

- HTTP status is `503`.
- No SO staging outbox is created.
- FE should not render shortage rows and should not start BC polling.

Lightweight polling endpoint:

```http
GET /v1/orders/:orderId/bc-so-staging/status
```

Status response shape:

```json
{
  "orderId": 123,
  "orderStatus": "order_sent",
  "bcSoStagingStatus": "PROCESSING",
  "isProcessing": true,
  "isSuccess": false,
  "isFailed": false,
  "bcDocumentNo": null
}
```

Current MVP does not expose a customer-facing retry endpoint in UI. Internal log-center retry may exist separately, but SO order detail manual retry UI is held.

## Worker Behavior

Worker:

- dispatches `BC_PUSH_OUTBOX` by outbox `flowType`;
- handles `SO_STAGING` in the SO staging push handler;
- claims one outbox row at a time;
- posts final entries sequentially to `/actJGPSOEntries`;
- strips local-only fields, such as `orderItemId`, before BC POST;
- marks item log `SUCCESS` with BC staging `id` after staging POST success;
- skips item logs already `SUCCESS` with `bcStagingId`;
- rejects duplicate `entryNo` in one payload;
- rejects duplicate `blanketOrderNo + blanketOrderLineNo` in one payload;
- stops and marks failure if any item POST fails;
- calls `JGPIntegrationMgt_CreateSOFromStaging` only when all expected item logs are staged successfully;
- treats process response as success only when it is a valid success / SO number result;
- updates order status from `order_sent` to `order_confirmed` after BC process success;
- does not finalize if the order is no longer `order_sent`.

MVP retry behavior:

- BullMQ auto retry for SO staging push is disabled with `attempts=1`.
- Worker finalizes SO staging failures as `FAILED`, not automatic `RETRY_SCHEDULED`.
- Manual retry UI is held for MVP.

## FE Behavior

Create/edit order:

- FE sends only normal order products/accessories.
- FE does not send manual BSO header or BSO line fields.
- Panel length options come from `GET /v1/orders/available-products?ProjectId=...`.
- Panel length must use BSO-derived `availableLengths`.
- If no available length exists, user cannot add that panel from the selection table.

Backend order availability rules:

- Order create/update validates concrete orderable panel lengths from active `tb_project_bso_line_product` rows, not from `ProductMaster.lengthStepMm`.
- `ProductMaster.lengthStepMm` remains valid for item creation, adjustment, and non-order technical product flows.
- PANEL BSO mapping resolves by `ProjectId + ProductMasterId + lengthMm`.
- ACCESSORY/non-panel BSO mapping resolves by `ProjectId + ProductMasterId`; local canonical `tb_project_bso_line_product.lengthMm` is `NULL`.
- Raw BC BSO lines may still contain accessory `length = 0`; worker project import normalizes that to local mapping `lengthMm = NULL`.
- If multiple active BSO lines match the same product and length, MVP uses the first active row ordered by `bcBlanketOrderLineNo`.

Order confirm:

- FE calls `POST /v1/orders/:orderId/approval`.
- If response returns `isBcProcessing=true`, confirm modal remains open.
- Modal copy: `Sending order to Business Central...`.
- FE polls `GET /v1/orders/:orderId/bc-so-staging/status` every 3 seconds for up to 2 minutes.
- On `SUCCESS` or `order_confirmed`, FE closes modal, shows success, and invalidates order detail/list.
- On `FAILED`, FE closes modal and shows generic error: `Failed to send order to Business Central.`
- On timeout, FE shows warning: `Order is still being processed. Please refresh this page for the latest status.`
- On `ORDER_BSO_QUANTITY_INSUFFICIENT`, FE shows the shortage modal/table using PC fields and does not start polling.
- On `ORDER_BSO_AVAILABILITY_CHECK_FAILED`, FE shows a simple retryable error and does not start polling.
- On BSO status guard errors, FE shows a simple error and does not start polling.
- Order detail polling uses the lightweight status endpoint, not heavy order detail.

Visibility:

- Order detail displays root `bcSalesOrderNo` when available and `-` when null.
- Customer-facing UI does not show BC Sync, Retry BC Sync, BSO line, item staging flags, raw payload, or detailed BC errors.
- FE action visibility follows backend permission flags.

## Runtime Findings Summary

Runtime evidence is maintained in:

- `../metadata/bc-so-staging-runtime-findings.md`

Important findings:

- `entryNo` is mandatory, `Int32`, and unique.
- Duplicate `entryNo` fails at staging insert.
- `customerPoNo` is optional but global duplicate can fail or partially fail BC processing.
- Duplicate `customerPoNo` can leave row(s) `created=false`.

These PO findings describe historical/direct BC tests, not current app dispatch.
E-Ordering currently omits PO; reconsider these risks only before separately approved
PO transmission or when reviewing previously transmitted staging rows.
- Qty invalid can fail the whole attempt and leave all rows `created=false`.
- A valid later row can still fail while an old invalid `created=false` row remains.
- `JGPIntegrationMgt_CreateSOFromStaging` is global per company/staging table.
- Do not trust process response text alone.
- Success should eventually be verified by staging row readback and standard Sales Order readback.
- `BSO-JGMPL25-00031` has known dirty/stuck BC staging behavior in UAT and should be treated as debug/caution data, not clean happy-flow test data.
- `BSO-JGMPL26-00028` was checked as a clean UAT candidate for future happy/split retests.
- `BSO-JGMPL26-00030` has dirty rows from earlier UAT tests and should not be used for retry/full SO staging tests until BC cleanup.

## MVP Limitations

- No update SO to BC.
- No cancel SO to BC.
- No customer-facing BC sync details.
- No order detail manual retry UI.
- No detailed BC error shown to end user.
- No customer-facing manual BSO line selection.
- No `customerPoNo` uniqueness validation.
- No robust cleanup/reconcile for old BC `created=false` rows.
- No guaranteed production-grade idempotency until BC confirms recovery rules.
- Realtime BSO status is checked only at confirm time; normal create/update/replacement guards use local `Project.bsoStatus`.

## Deferred Automated Tests

Add automated coverage when this flow moves beyond manual MVP verification:

- Allocation planner unit tests for exact fit, FIFO split across BSO lines, insufficient total availability, zero/negative availability skip, multiple order items aggregated to one BSO line, and panel PC/M2 conversion.
- Backend confirm tests for structured shortage response, no-outbox behavior when shortage occurs, and allocated payload without duplicate BSO lines.
- Backend confirm tests for completed/unknown BSO status local guard, realtime BC guard, and no-outbox behavior.
- Worker defensive test for duplicate BSO line payload rejection.
- Backend and worker typecheck/test commands in the normal CI flow.

## Production-Grade Follow-Up

Before making SO staging production-grade, design and implement:

- BC staging row readback by expected `entryNo` / `externalDocumentNo`.
- Created SO readback from standard BC API with line verification.
- `NEED_REVIEW` or equivalent state for unresolved/partial BC rows.
- Official cleanup/cancel flow for BC `created=false` rows.
- Safe retry behavior that does not blindly create new rows while old unresolved rows can block global processing.
- Worker readback verification by expected `entryNo` after `CreateSOFromStaging`.
- Optional `customerPoNo` uniqueness rule if business wants to send PO consistently.
- Update/cancel SO contract after BC confirmation.
- Admin observability through a dedicated integration log center if needed.

## Implementation Touchpoints

Backend:

- `src/usecases/order/helpers/OrderProjectBsoSnapshotHelper.ts`
- `src/usecases/order/helpers/OrderBsoAvailabilityHelper.ts`
- `src/usecases/order/helpers/OrderBsoConfirmAllocationPlanner.ts`
- `src/usecases/order/helpers/OrderBcSoStagingOutboxHelper.ts`
- `src/usecases/order/helpers/OrderBcSoStagingProcessingGuardHelper.ts`
- `src/usecases/order/GetBcSoStagingStatusUseCase.ts`
- `src/usecases/order/ListAvailableProductsUseCase.ts`
- `src/usecases/order/GetOrderUseCase.ts`
- `src/models/BcSoStagingEntryLogModel.ts`
- `src/controllers/api/OrderController.ts`
- `src/routes/v1/OrderRouter.ts`
- `src/helpers/SequenceHelper.ts`
- `migrations/20260806000001-add-entry-no-to-bc-so-staging-entry-logs.js`
- `migrations/20260806000002-ensure-bc-so-staging-entry-no-range.js`

Worker:

- `integration/src/handlers/bc/bcPushOutbox.handler.ts`
- `integration/src/handlers/bc/soStagingPush/handler.ts`
- `integration/src/handlers/bc/soStagingPush/db.ts`
- `integration/src/handlers/bc/soStagingPush/types.ts`
- `integration/src/jobs/index.ts`

Frontend:

- `fe/app/queries/orders.ts`
- `fe/app/routes/_dashboard.orders.order-list-and-tracking.$id._index/actions-order-approval.tsx`
- `fe/app/routes/_dashboard.orders.order-list-and-tracking.$id._index/route.tsx`
- `fe/app/routes/_dashboard.orders.order-list-and-tracking.$id._index/order-detail.tsx`
- `fe/app/routes/_dashboard.projects.create-order/2-product-step.tsx`
- `fe/app/routes/_dashboard.projects.order-history.$id.edit._index/edit-order-page.tsx`

Environment:

- `BC_SO_STAGING_ENTRY_NO_START`
- `BC_SO_STAGING_ENTRY_NO_MAX`
- `BC_SALES_COMPANY_ID`

## Related Active Docs

Feature context:

- `bso-as-project.md`

Runtime evidence:

- `../metadata/bc-so-staging-runtime-findings.md`

BC HTTP smoke:

- `../http/bc-so-end-to-end.http`
- `../http/bc-so-serial-blocking-test.http`
- `../http/bc-so-confirm-allocation-readback.http`

Practical test data:

- `../testing/so/so-multiline-test-candidate.txt`
