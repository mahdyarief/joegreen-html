# Production Output Change Index

MVP baseline verified: 2026-09-22

Purpose: quick operational index for JoeGreen E-Ordering x Business Central Production Output changes. Use this file when a later change needs to adjust, hide, remove, or rollback the current Production Order / Production Output implementation.

This file is the implementation and removal manifest. For current business behavior, start with `features/production-output.md`.

## Component Status

| Component | Status | Notes |
| --- | --- | --- |
| Standalone Resource pull sync | Implemented | BC_RESOURCE_PULL_SYNC maintains Resource mirror/Yard candidates and serves Actual Resource dropdown. |
| Full Production Order pull | Retired | Manual/schedule/retry/consumer disabled; history and shared readback helpers retained. |
| Actual Resource selection in Generate QR | Active | Required when BC Create Production Order is enabled; has no default. |
| Old Released Production Order line selection | Legacy active, hidden | Backend support remains; FE is hidden by `SHOW_BUSINESS_CENTRAL_SECTION=false`. |
| Generate QR to Create Production Order | Optional, flag-gated MVP | Controlled by `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED`. |
| Stock In to Production Entry | Optional, flag-gated MVP | Controlled by `BC_PRODUCTION_OUTPUT_PUSH_ENABLED`. |
| Stock Out push to BC | Not implemented | Intentionally outside Production Output scope. |
| Automatic retry after an ambiguous BC write | Deferred | Manual investigation is required to avoid duplicate BC writes. |
| Production Order List/Detail page | Out of scope | QR Batch list/detail provides the current visibility. |

## Documentation Read Order

1. `features/production-output.md` for current behavior and boundaries.
2. This file for code ownership, blast radius, rollback, and removal.
3. `contracts/create-production-order.contract.md`, `contracts/production-entry.contract.md`, `contracts/released-production-order.contract.md`, and `contracts/resource.contract.md` for BC API details.
4. `mapping/production-output-data-mapping.md` for final BC-to-local field ownership.
5. `testing/production-order/` for direct BC, application E2E, and FE verification.
6. [Yard/Resource Sync](../production-planning/yard-configuration.md) for current Resource APIs, storage, worker, cache and deployment guards.

## Current Rollout State

- Production Output push is controlled by `BC_PRODUCTION_OUTPUT_PUSH_ENABLED`.
- `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=false` remains the default safe/rollback mode.
- PM has reopened Stock In to BC for the demo/UAT flow; enable the flag only in the target environment being tested.
- Standalone Resource sync is independent of the push flag. Full Production Order pull is retired.
- Create QR legacy Product + Length path is the current user-facing path.
- Generate QR can optionally request BC Create Production Order when `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=true`.
- Create QR now sends `bcProdOrderDueDate` and user-selected `actualResourceCode`; backend creates the local QR Batch first, then queues `PRODUCTION_ORDER_CREATE` outbox for the worker.
- Create QR Business Central section is currently hidden in FE while waiting for BC confirmation.
- Stock In legacy/non-BC batches remains local-only.
- Stock In BC-complete batches creates Production Entry outbox only when `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=true`.
- Stock In does not collect Actual Resource; it reuses the QR Batch `bcActualResourceCode` snapshot.
- Stock Out does not push Production Output to BC.
- Backend request handlers must not write directly to BC.
- Worker writes to BC only through `BC_PUSH_OUTBOX`.
- Latest app E2E smoke passed: QR Batch `BATCH-26090006` created BC Production Order `PROD26-06428`; Stock In created Production Entry outbox `13`; worker posted BC entry `900000003`; Log Center run `109` finished `SUCCESS`.
- Latest UAT smoke proved Create Production Order -> Production Entry can succeed when BC location/resource setup is valid (`WHFG + M2-20`).
- Confirmed direct BC smoke: Create PO staging `990000016` created `PROD26-06421`; Production Entry `19` returned `Posted Successfully`; line ended with `finishedQuantity=1.35`, `remainingQuantity=0`.
- Item `ZC10040076002400N00` failed with `Item Journal Line does not exist`; treat as BC item/resource/location setup-specific and do not retry automatically because duplicate Production Entry risk remains after BC write attempts.
- `MAIN` location remains a known failure risk. Direct smoke created Production Entry `18` for `PROD26-06419` but post failed with `Item Journal Line does not exist`; previous `MAIN + A1-00` failed with the same class of issue. Valid `locationCode + actualResourceCode` mapping is pending BC/JoeGreen confirmation.
- BC confirmed Create Production Order trigger processes all pending rows and concurrent trigger calls are acceptable. E-Ordering must read back each request by its own `entryNo`.
- UAT retest `quantity=1`, `unitOfMeasureCode=PC` created `PROD26-06418` but did not produce `1 PC`; keep base-UOM payload until BC clarifies.

## Feature Switches

### Backend

- `BC_PRODUCTION_OUTPUT_PUSH_ENABLED`
  - Location: backend env config.
  - `false`: Stock In is local-only for legacy and BC-complete QR batches.
  - `true`: BC-complete Stock In creates Production Entry outbox and enqueues `BC_PUSH_OUTBOX`.
- `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED`
  - Location: backend env config.
  - `false`: Create QR creates local QR Batch only.
  - `true`: Create QR creates local QR Batch, then queues BC Create Production Order through outbox/worker.
- `BC_CREATE_PROD_ORDER_LOCATION_CODE`
  - Location: backend env config.
  - Default: `MAIN`.
  - Demo override: UAT should use `WHFG` for the currently confirmed end-to-end Production Entry happy path with Actual Resource `M2-20`.

### Frontend

- `SHOW_BUSINESS_CENTRAL_SECTION`
  - File: `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.qr-generator.add\qr-form.tsx`
  - Current value: `false`
  - Effect: hides only the old Create QR Business Central / Released Production Order dropdown section.
  - Actual Resource is no longer controlled by this flag; Create QR Create Production Order still requires `BC Actual Resource Code`.

## Backend Files

### Production Order Sync API

Files:
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\routes\v1\BcIntegrationRouter.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\controllers\api\BcIntegrationController.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\bcIntegration\productionOrder\EnqueueBcProdOrderPullSyncUseCase.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\bcIntegration\productionOrder\GetBcProdOrderPullSyncStatusUseCase.ts`

Purpose:
- Retains legacy PO status/history; manual full-pull enqueue returns503. Use standalone Resource operations from the Yard guide.

Current state:
- Legacy status is retained for inspection, not Resource Sync button control. Resource busy/status follows the Yard guide, including retry backoff.

If sync button must be hidden:
- Retired PO enqueue must remain disabled even if old UI/route definitions exist. Preserve status/history and shared code dependencies.

### Dropdown APIs

Files:
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\routes\v1\DropdownRouter.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\controllers\api\DropdownController.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\schemas\DropdownSchema.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\dropdown\ListBcProductionOrderLinesDropdownUseCase.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\dropdown\ListBcResourcesDropdownUseCase.ts`

Purpose:
- Provides local-only dropdowns for BC Production Order Lines and Actual Resources.

Current state:
- Active backend endpoints.
- FE Create QR should still call the Resource dropdown for `BC Actual Resource Code`, even while the old Business Central section is hidden.

If BC dropdown is removed from FE:
- These backend endpoints can remain harmless as internal/admin-ready references.
- Remove only if the backend Production Output BC path is fully removed.

### Reference Models

Files:
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\models\BcReleasedProdOrderModel.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\models\BcReleasedProdOrderLineModel.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\models\BcResourceModel.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\models\AllModel.ts`

Purpose:
- Local reference snapshots for BC Released Production Orders, lines, and Resources.

Current state:
- Active.
- Used by sync, dropdowns, and BC Create QR path.

If Production Output is postponed:
- Keep Resource models for standalone Resource Sync/Yard and Actual Resource consumers, even if Production Output push is postponed. Retain PO models for targeted readback and history.
- Any model/table removal requires a separate dependency/retention decision and forward migration review; do not roll back applied schema merely because the full-pull consumer was retired.

### QR Batch BC Mapping

Files:
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\models\QrBatchModel.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\schemas\QrBatchSchema.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\qrBatch\CreateQrBatchUseCase.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\qrBatch\helpers\QrBatchBcProductionOrderCreateOutboxHelper.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\qrBatch\ListQrBatchesUseCase.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\qrBatch\GetQrBatchUseCase.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\controllers\api\QrBatchController.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\controllers\api\QrController.ts`

Purpose:
- Supports optional BC-mapped QR Batch creation and exposes stored BC snapshot fields.
- Supports optional Generate QR -> BC Create Production Order outbox creation.

Current state:
- Backend supports both legacy and BC paths.
- FE uses Product + Length path and sends `bcProdOrderDueDate` plus `actualResourceCode`.
- When `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=true`, backend creates `PRODUCTION_ORDER_CREATE` outbox.
- When `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=true`, backend must require and snapshot `actualResourceCode`.
- Status labels returned by backend: `Pending`, `Syncing`, `Synced`, `Failed`.

If BC Create QR path must be removed:
- Remove or ignore `BcReleasedProdOrderLineId` and `actualResourceCode` request fields.
- Set `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=false` before removing code.
- Keep `bcProdOrderDueDate` harmless until FE/SDK cleanup is approved.
- Keep response fields if old BC-mapped batches may exist and still need display.
- Avoid dropping DB columns unless historical BC-mapped QR batches are no longer needed.

### QR Bundle Scan

File:
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\qr\ScanQrBundleUseCase.ts`

Purpose:
- Returns bundle, item, product, and QR Batch BC snapshot fields for Stock In UI.

Current state:
- Active.
- Legacy bundles return null BC fields.

If BC columns are hidden in Stock In:
- Keep response fields; FE can ignore them.

### Stock In Production Entry

Files:
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\stockMovement\StockInUseCase.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\stockMovement\helpers\StockMovementBcProductionEntryOutboxHelper.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\controllers\api\StockMovementController.ts`

Purpose:
- Allows Stock In for legacy batches.
- Validates BC mapping completeness.
- Creates Production Entry outbox only for BC-complete batches when enabled.

Current state:
- Active passive-mode logic.
- `BC_MAPPING_INCOMPLETE` and `BC_PC_UOM_MISSING` can appear in Stock In per-bundle result.

If Production Entry push must be fully disabled:
- Keep `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=false`.
- No code removal needed.

If BC validation must also be removed:
- Adjust `StockInUseCase.ts` mapping classification carefully.
- Confirm whether corrupt partial BC mappings should still be blocked for audit safety.

### Stock Movement BC Output Display / Retry

Files:
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\stockMovement\ListStockMovementsUseCase.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\stockMovement\RetryBcProductionEntryUseCase.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\routes\v1\StockMovementRouter.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\controllers\api\StockMovementController.ts`

Purpose:
- Adds BC Production Entry outbox summary to Stock Movement list.
- Supports manual retry by Stock Movement ID.

Current state:
- Active.
- Rows without Production Entry outbox return `bcProductionEntryOutbox = null`.

If FE hides BC status:
- Backend can remain unchanged.

If retry is removed:
- Remove/hide FE retry button first.
- Backend retry endpoint can remain for Log Center unless Product Output retry is fully removed.

### Log Center

Files:
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\bcIntegration\logCenter\BcIntegrationLogCenterHelpers.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\bcIntegration\logCenter\RetryBcIntegrationLogUseCase.ts`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\controllers\api\BcIntegrationController.ts`

Purpose:
- Shows Production Order pull and Production Output push in Log Center.
- Routes Resource and existing push retry; full Production Order PULL retry is disabled.

Current state:
- Active.
- Source of truth list/summary remains `tb_bc_integration_runs`.
- Push details use outbox reference, not raw payload in run context.

If Production Output retry is removed:
- Remove `PUSH + PRODUCTION_ENTRY` retry route.
- Keep read-only Log Center labels if historical runs exist.

### Active Run Guard

Files:
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\src\usecases\bcIntegration\run\BcActiveRunGuardHelper.ts`
- Existing enqueue use cases for Customer, Item, BSO, Production Order.

Purpose:
- Prevents stale pending/processing Log Center runs from permanently blocking manual sync.

Current state:
- Active shared behavior.
- Should remain even if Production Output UI is hidden.

## Worker Files

### Queue Registry

Files:
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\jobs\index.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\constants\BcIntegrationConstants.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\config\index.ts`

Purpose:
- Registers BC_RESOURCE_PULL_SYNC and BC_PUSH_OUTBOX; full PO Pull consumer is not registered.
- Resource global/local concurrency is1; preserve existing push concurrency.

Current state:
- Active.
- BC_PROD_ORDER_PULL_SYNC_CONCURRENCY is retained legacy configuration, not an active consumer. Resource concurrency is fixed by its constants/registration.
- `BC_PUSH_OUTBOX_CONCURRENCY` default is `1`.

### Production Order Pull Sync (Retained Legacy Code)

Files:
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\prodOrderPullSync\handler.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\prodOrderPullSync\db.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\prodOrderPullSync\helpers.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\prodOrderPullSync\types.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\bcPullSync.handler.ts`

Purpose:
- Pulls BC Resources and Released Production Orders from production company.
- Upserts local reference rows.
- Resolves local Item/Product mapping in bounded chunks.
- Marks stale references inactive after a successful full pull.

Current state:
- Full-pull consumer retired. The code below describes retained legacy capability, not an active Resource writer.

Retain shared mapping/persistence helpers used by Create PO targeted readback. Do not re-register the full-pull worker merely because legacy selection/history code remains.

Any later full source removal is separate scope: first trace targeted Create PO readback, retained reference/history and dropdown dependencies. Retirement of the full-pull consumer does not authorize deleting shared handlers/helpers or historical endpoints/tables.

### Push Outbox Dispatcher

Files:
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\bcPushOutbox.handler.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\soStagingPush\db.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\soStagingPush\types.ts`

Purpose:
- Routes shared `BC_PUSH_OUTBOX` jobs by persisted outbox `flowType`.

Current state:
- Active.
- Required for both SO Staging and Production Entry.

Do not remove this dispatcher unless replacing the shared outbox design.

### Production Entry Push

File:
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\productionEntryPush\handler.ts`

Purpose:
- Pushes one Production Entry outbox to BC.
- Creates BC production entry staging row.
- Calls `JGPIntegrationMgt_PostProductionEntry`.
- Disables automatic retry once create request has started to avoid double-post risk.
- Requires backend-allocated Production Entry `entryNo` in the outbox payload.
- Calls the post function with the same `entryNo`; mismatched BC response `entryNo` fails the outbox.
- Stores `bcEntryNo` for success and failure investigation.

Current state:
- Active but only runs when backend creates Production Entry outbox.

If Production Entry push is postponed:
- Keep backend flag `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=false`.
- Worker can remain registered; it will be idle for Production Entry if no outbox is created.

If Production Entry push is removed:
- Remove dispatcher branch only if no historical/retry processing is needed.
- Keep SO Staging branch untouched.

### Create Production Order Push

Files:
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\productionOrderCreatePush\handler.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\productionOrderCreatePush\db.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\productionOrderCreatePush\index.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\bcPushOutbox.handler.ts`
- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\soStagingPush\types.ts`

Purpose:
- Pushes Generate QR Create Production Order outbox rows to BC.
- Creates BC Create Production Order staging row.
- Calls `JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging`.
- Reads back the staging row by `entryNo`.
- Upserts the created Released Production Order header/line snapshot for later Stock In.

Current state:
- Active only when backend creates `PRODUCTION_ORDER_CREATE` outbox.
- Automatic retry is disabled after BC create POST starts to avoid duplicate Production Orders.

If Create Production Order push is postponed:
- Set `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=false`.
- Worker code can remain registered and idle.

## Frontend Files

### QR Generator List

Files:
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.qr-generator._index\route.tsx`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.qr-generator._index\qr-list.tsx`

Purpose:
- Shows `Sync BC Production Orders`.
- Shows BC Production Order / BC Prod. Line columns.
- Shows BC Create Production Order status column from backend label.

Current state:
- Active.
- Sync button permission: `settings.system_setting.manage`.

If sync button is hidden:
- Remove/hide button block in route file.
- Backend sync endpoint can remain.

If BC columns are hidden:
- Remove columns from `qr-list.tsx`.
- Backend response can remain unchanged.

### Create QR

Files:
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.qr-generator.add\qr-form.tsx`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.qr-generator.add\route.tsx`

Purpose:
- Contains legacy QR form, due date for Generate QR -> BC Create Production Order, and hidden old BC Production Order dropdown path.

Current state:
- Business Central section hidden by `SHOW_BUSINESS_CENTRAL_SECTION=false`.
- Submit sanitizes only old Released Production Order fields when section is hidden; Actual Resource remains active.
- Legacy Product + Length path remains active.
- `BC Production Due Date` is visible in Bundle Details and defaults to H-1.
- `BC Actual Resource Code` should be visible in Bundle Details and required for Create Production Order flow.
- Submit sends `bcProdOrderDueDate` as `YYYY-MM-DD` and `actualResourceCode` as the synced BC Resource No.

If BC dropdown must be re-enabled:
- Set `SHOW_BUSINESS_CENTRAL_SECTION=true`.
- Confirm backend dropdown endpoints and SDK are current.
- Retest Product/Length auto-fill and Actual Resource required validation.

If BC dropdown must be removed permanently:
- Remove `SelectBcProductionOrderField`.
- Remove BC dropdown query imports/types.
- Keep route payload legacy-only by deleting `getBcMappingPayload` or making it always return `{}`.
- Keep `bcProdOrderDueDate` if `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=true` remains supported.

### QR Batch Detail

Files:
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.qr-generator.$id._index\route.tsx`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.qr-generator.$id._index\detail-qr-bundles.tsx`

Purpose:
- Shows read-only Business Central section for BC-mapped QR batches and Generate QR Create Production Order status.

Current state:
- Active.
- Section is hidden automatically for legacy/non-BC batches with no BC create status.
- Section can appear before BC mapping is complete when Create Production Order status is `Pending` or `Syncing`.
- Error message is shown only in detail.

If all BC UI must be hidden:
- Remove/hide Business Central section in `detail-qr-bundles.tsx`.

### Stock In Modal

File:
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.stock-management._index\partials\modal-stock-in.tsx`

Purpose:
- Shows BC Production Order / Line columns for scanned bundles.
- Groups summary by item + BC Production Order + BC line.
- Submits only `{ bundleIds }`.

Current state:
- Active.
- Legacy/non-BC bundles are allowed.
- No FE direct BC call.

If BC columns are hidden:
- Remove BC columns from scanned item table and summary table.
- Keep submit payload unchanged.

### Stock In Result Modal

Files:
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.stock-management._index\partials\stock-process-result-modal.tsx`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.stock-management._index\partials\stock-process-result.types.ts`

Purpose:
- Shows Stock In result rows and failed reason.

Current state:
- Active.
- Web displays raw backend reason, including `BC_MAPPING_INCOMPLETE` or `BC_PC_UOM_MISSING`.

If web needs friendly BC reason messages:
- Add FE mapping here.
- Keep backend reason enum unchanged.

### Stock Movement Detail

Files:
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.stock-management.$id\stock-management-detail.tsx`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.inventories.stock-management.$id\bc-production-entry-constants.ts`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\queries\stock-movement.ts`

Purpose:
- Shows BC Output Status, BC Entry No., BC Error, and Retry BC Sync.

Current state:
- Active.
- Retry button shown only for `FAILED` Production Entry outbox.
- Movements without outbox display `-`.

If BC status display is hidden:
- Remove BC output columns and action button from table.
- Query/backend can remain unchanged.

### Log Center FE

Files:
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.settings.bc-integration-logs._index\integration-log-list.tsx`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.settings.bc-integration-logs._index\integration-log-constants.ts`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\queries\bc-integration.ts`

Purpose:
- Shows Production Order and Production Output activities.
- Shows outbox-backed detail row as `Production Output`.
- Provides Log Center retry through backend.

Current state:
- Active.

If Production Output is hidden from Log Center:
- Remove `PRODUCTION_ENTRY` domain option and detail label handling.
- Consider historical runs before hiding.

### FE SDK

Files:
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\sdk\api\bc-integration-api.ts`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\sdk\api\dropdown-api.ts`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\sdk\api\qr-batch-api.ts`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\sdk\api\stock-movement-api.ts`
- related generated models under `D:\Work\Nusantech\JoeGreen\QR\fe\app\sdk\model`

Purpose:
- Generated from backend Swagger.

Current state:
- Generated by developer after backend Swagger updates.

If backend contract changes:
- Regenerate SDK before FE compile/typecheck.

## Migrations

Files:
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\migrations\20260717000003-add-local-mapping-to-bc-bso-lines.js`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\migrations\20260717000004-create-tb_bc_released_prod_orders.js`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\migrations\20260717000005-create-tb_bc_released_prod_order_lines.js`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\migrations\20260717000006-create-tb_bc_resources.js`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\migrations\20260717000007-add-bc-production-output-fields-to-qr-batch.js`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\migrations\20260717000008-add-active-flag-to-bc-production-references.js`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\migrations\20260717000009-add-bc-production-order-create-fields-to-qr-batch.js`

Purpose:
- Adds BSO local mapping optimization, BC Production Order/Resource references, QR Batch BC fields, and active/stale flags.
- Adds QR Batch Create Production Order status fields and `PRODUCTION_ORDER_CREATE` outbox flow type.

Rollback note:
- Do not drop columns/tables casually if data already exists in UAT/prod.
- Prefer hiding FE and disabling push via env before schema rollback.

## Tests And Smoke Docs

Files:
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\docs\navision\testing\production-order\create-production-order-bc-smoke-test.md`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\docs\navision\testing\production-order\production-output-mvp-e2e-smoke-test.md`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\docs\navision\testing\production-order\production-output-fe-smoke-test.md`
- `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping\docs\navision\testing\log-center\bc-integration-log-center-e2e-checklist.md`

Suggested commands:
- Backend build: developer runs `yarn build` in backend repo.
- Worker tests/build: developer runs project-specific worker commands.
- FE typecheck: developer runs `yarn typecheck` in FE repo.
- SDK generation: developer runs after backend Swagger changes.

## Generate QR Create Production Order Rules

- Create QR never writes directly to BC from backend request handler.
- Backend creates local QR Batch first.
- Backend creates `PRODUCTION_ORDER_CREATE` outbox only when `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=true`.
- Worker consumes the outbox through `BC_PUSH_OUTBOX`.
- Success is based on `actJGPProdOrderEntries` readback by `entryNo`.
- Trigger function response text is informational only.
- FE does not poll detail/list; user refreshes manually.
- FE shows backend status labels directly.
- FE shows Create Production Order error only in QR Batch detail.
- FE sends bundle PCS quantities; backend converts PCS to BC base UOM.
- FE requires user-selected `BC Actual Resource Code`; backend validates it against synced `tb_bc_resources.no` and stores the QR Batch snapshot for later Production Entry.
- Do not validate `BC_CREATE_PROD_ORDER_LOCATION_CODE + actualResourceCode` combination yet; let BC return a Production Entry error until the mapping rule is confirmed.
- Keep base UOM payload, not PC, until BC clarifies PC UOM behavior.
- `BC_CREATE_PROD_ORDER_LOCATION_CODE` is configurable; do not hardcode `MAIN` in code.

## Decision Points Before Re-Enabling BC Create QR

- Confirmed by PM: `actualResourceCode` selection remains user-selected in Create QR.
- Confirm valid `locationCode + actualResourceCode` mapping. UAT success: `WHFG + M2-20`; UAT failure: `MAIN + A1-00` with `Item Journal Line does not exist`.
- Confirm whether Generate QR / Create Production Order should use `WHFG`, `MAIN`, or another location.
- Confirm why `quantity=1`, `unitOfMeasureCode=PC` produced `quanitty2nd=0.74074` in `PROD26-06418`. Until clarified, backend should convert PCS to base UOM and send base UOM.
- Confirm `documentNo` for Production Entry. Current implementation uses Production Order No. as `documentNo`.
- Confirm whether over-output should remain allowed.
- Confirm whether `operationNo` or routing fields are required by BC in production.
- Confirm BC idempotency/status strategy for Production Entry post. For Create Production Order, BC confirmed failed staging retries should create a new row and readback should use `entryNo`.

## Fast Change Recipes

### Hide Create QR BC Dropdown Only

Change:
- Set/keep `SHOW_BUSINESS_CENTRAL_SECTION=false` in FE QR form.

No backend/worker change needed.

### Hide All BC UI From QR Generator

Change:
- Hide sync button in QR Generator list route.
- Remove BC columns in QR list.
- Hide Business Central section in QR detail.
- Keep backend/worker if admin sync or historical data is still needed.

### Disable BC Production Entry Push

Change:
- Set `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=false`.

No worker code change needed. Existing Production Entry worker remains idle unless outbox exists.

### Remove Production Entry Retry UI

Change:
- Hide `Retry BC Sync` in FE Stock Movement detail.
- Optionally hide Production Output retry action in Log Center.
- Backend retry can remain for admin/API until removal is confirmed.

### Remove Production Output Flow Fully

Preferred order:
1. Set `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=false` and `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=false` in every environment.
2. Inspect and resolve in-flight `PRODUCTION_ORDER_CREATE` and `PRODUCTION_ENTRY` outboxes and `BC_PUSH_OUTBOX` jobs. Do not blindly retry ambiguous writes.
3. Hide or remove FE BC fields, statuses, sync actions, and retry actions while preserving historical visibility if operations still need it.
4. Stop backend outbox creation and queue enqueue paths before removing worker consumers.
5. Remove worker dispatch and handlers only after no pending or processing rows remain.
6. Preserve standalone Resource Sync/Yard and their reference tables independently of Production Output push removal. Review retained PO readback/history dependencies separately before any source/schema removal.
7. Remove API schemas, dropdowns, cache keys, locales, constants, and FE SDK usage only after confirming there are no remaining consumers.
8. Preserve historical columns/tables unless data retention is explicitly approved. Never delete an executed migration; use a new forward migration for schema removal.
9. Regenerate Swagger and FE SDK after any API contract removal.
10. Update the feature, contract, mapping, testing, and this change-index documentation.
11. Search Backend, Worker, and FE for the residue keywords below before declaring removal complete.

Residue keywords:

- `PRODUCTION_ORDER_CREATE`
- `PRODUCTION_ENTRY`
- `BC_PROD_ORDER_PULL_SYNC`
- `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED`
- `BC_PRODUCTION_OUTPUT_PUSH_ENABLED`
- `BC_CREATE_PROD_ORDER_LOCATION_CODE`
- `BC_PRODUCTION_ENTRY_NO_`
- `BcReleasedProdOrderLineId`
- `bcProdOrder`
- `bcProductionOrderCreate`
- `bcActualResource`
- `BC_MAPPING_INCOMPLETE`
- `BC_PC_UOM_MISSING`
- `SHOW_BUSINESS_CENTRAL_SECTION`
