# Production Output

BC UAT baseline verified: 2026-09-22

## Purpose

This document is the current source of truth for the JoeGreen E-Ordering Business Central (BC) Production Output MVP.

PL-300 names the existing QR Generator UI Production Planning. Its read-side
Stock In/Out milestones and separate Stock Report are documented in
[Production Planning](../../production-planning/README.md); BC status remains
distinct. This rename does not change the BC writer/worker flow or recertify the
historical UAT results below.

Use this file for:

- Understanding the current Generate QR -> Create Production Order -> Stock In -> Production Entry flow.
- Backend, worker, and FE alignment before changing QR Batch or Stock In BC behavior.
- AI handoff without reading historical implementation plans.
- Identifying confirmed behavior, MVP decisions, deferred work, and pending BC/JoeGreen confirmation.

Historical Production Output handoffs, implementation plans, and mapping analyses are superseded after their durable decisions are transferred into this feature document, the contracts, the final mapping document, and the change index.

## Current MVP Status

- The full happy path has passed E-Ordering-to-BC UAT smoke testing.
- The feature remains configurable because BC setup is not valid for every item, location, and resource combination.
- Safe defaults keep BC writes disabled outside explicitly configured environments.
- The old Released Production Order pull/dropdown capability remains implemented but is not the primary Create QR UX.
- No Production Order List/Detail page is built for this MVP.

Latest confirmed app E2E evidence:

```text
QR Batch: BATCH-26090006
BC Production Order: PROD26-06428
Production Entry outbox: 13
BC Production Entry No.: 900000003
Log Center run: 109
Result: Posted Successfully
```

This evidence proves the tested path. It does not prove that every BC item/resource/location setup is valid.

## Current Business Flow

### 1. Reference Sync

- Standalone `BC_RESOURCE_PULL_SYNC` mirrors Resources from the BC Production company; full Released Production Order pull is disabled. [Yard/Resource Sync](../../production-planning/yard-configuration.md) owns reference publication, local Yard configuration and deployment cutover.
- The worker follows BC pagination and writes bounded local snapshots.
- Missing rows from the latest successful sync are marked inactive through `isActiveFromBc`.
- Retained PO tables/mapping helpers serve legacy reads and targeted Create PO readback; the retired full pull no longer refreshes all PO headers/lines.
- Dropdowns query local reference tables only; FE and backend dropdown handlers do not call BC directly.
- The Production Order line dropdown returns active, locally matched, published panel rows.
- `hasPositiveRemainingQuantity` is an optional dropdown filter. Remaining quantity is not an output-blocking rule.

### 2. Generate QR And Create Production Order

The primary MVP path uses Product + Length in Generate QR.

- FE keeps the old Released Production Order selection section hidden with `SHOW_BUSINESS_CENTRAL_SECTION=false`.
- FE shows `BC Production Due Date`, defaulted to H-1.
- FE shows `BC Actual Resource Code` with no default selection.
- Actual Resource is selected during Generate QR and stored on QR Batch for later Stock In; Stock In does not ask for it again.
- Backend creates the local QR Batch and QR Bundles first.
- When `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=true`, backend validates due date, Actual Resource, local BC Item mapping, and PC conversion, then creates a `PRODUCTION_ORDER_CREATE` outbox in the same local transaction.
- BC writes are performed asynchronously by `BC_PUSH_OUTBOX`; backend request handlers never write directly to BC.
- Worker creates an `actJGPProdOrderEntries` staging row, calls `JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging`, and reads the staging row back by its returned `entryNo`.
- Create Production Order succeeds only when readback has `created=true`, non-empty `createdDocumentNo`, and empty `errorMessage`.
- Worker then reads the created Released Production Order line and stores the final BC order/line snapshot on QR Batch.
- FE does not poll QR Batch status. Users see current backend status after normal navigation or refresh.

The old path that directly selects a locally synced Released Production Order line remains supported in backend and hidden FE code. Do not remove it until product owners explicitly retire the capability.

### 3. Stock In And Production Entry

Stock In classifies each QR Batch from required BC snapshot fields:

| State | Definition | Behavior |
|---|---|---|
| `LEGACY` | All required BC mapping fields are empty | Stock In succeeds locally; no BC outbox. |
| `BC_COMPLETE` | All required BC mapping fields are populated | Stock In succeeds; creates Production Entry outbox only when push flag is enabled. |
| `BC_PARTIAL` | Only some required BC mapping fields are populated | Bundle fails with `BC_MAPPING_INCOMPLETE`. |

Required fields for `BC_COMPLETE`:

- `BcReleasedProdOrderLineId`
- `bcProdOrderNo`
- `bcProdOrderLineNo`
- `bcItemNo`
- `bcUom`
- `bcActualResourceCode`

When `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=true`:

- Backend loads PC UOM conversion in one bounded query for all BC-complete batches.
- Missing or invalid PC conversion fails the affected bundle with `BC_PC_UOM_MISSING`.
- Backend creates one `StockMovement` per QR Batch group.
- Backend creates one `PRODUCTION_ENTRY` outbox per created Stock Movement.
- Outbox idempotency key is `PRODUCTION_ENTRY:STOCK_MOVEMENT:{stockMovementId}`.
- Backend enqueues `BC_PUSH_OUTBOX` only after transaction commit.
- Worker creates `actJGPProductionEntries`, verifies the returned `entryNo` when present, then calls `JGPIntegrationMgt_PostProductionEntry` with the same `entryNo`.
- Stock Out remains local-only and never creates Production Entry outbox.

## Feature Switches

| Config | Safe default | Current rule |
|---|---:|---|
| `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED` | `false` | Enables QR Batch Create Production Order outbox creation. |
| `BC_CREATE_PROD_ORDER_LOCATION_CODE` | `MAIN` | Location snapshot and Create Production Order payload value; environment-configurable. |
| `BC_PRODUCTION_OUTPUT_PUSH_ENABLED` | `false` | Enables Stock In Production Entry outbox creation for BC-complete batches. |
| `SHOW_BUSINESS_CENTRAL_SECTION` | `false` in FE code | Hides only the old Released Production Order selection section. |

The confirmed UAT happy-path combination is `WHFG + M2-20`. This is test evidence, not a universal mapping rule.

## Status Model

QR Batch Create Production Order status is stored as `TINYINT UNSIGNED`:

| Code | Constant | API label |
|---:|---|---|
| `1` | `PENDING` | `Pending` |
| `2` | `PROCESSING` | `Syncing` |
| `3` | `SUCCESS` | `Synced` |
| `4` | `FAILED` | `Failed` |

`null` means the Create Production Order flow is not applicable, such as a legacy QR Batch or disabled feature.

Push orchestration uses shared outbox statuses such as `PENDING`, `PROCESSING`, `SUCCESS`, `FAILED`, `RETRY_SCHEDULED`, and `CANCELLED`. API responses provide user-facing labels; FE must not duplicate backend status mapping.

## Quantity And UOM Rules

E-Ordering inventory and operator input use PCS. BC Production Order and Production Entry payloads use the BC base UOM contract.

For panel items:

```text
outputQuantity2nd = stock-in PCS
uom2nd = QR Batch BC second UOM, falling back to PC
outputQuantity = stock-in PCS * BC PC qtyPerUOM
unitOfMeasureCode = QR Batch BC base UOM
```

Rules:

- Use `tb_bc_item_uoms` row `(itemNo, code=PC)` as conversion source.
- Do not silently calculate BC quantity from local dimensions when the PC conversion is missing.
- Do not block Generate QR or Stock In based on planned, finished, or remaining quantity for this MVP.
- UAT proved that partial output, output at zero remaining quantity, and over-output were accepted by the tested BC environment. Whether E-Ordering should enforce a business limit remains pending.
- Keep base-UOM payload behavior until BC clarifies why `quantity=1` with `unitOfMeasureCode=PC` did not represent one PC in UAT.

## Entry Number Rules

Production Entry requires a positive, unique Int32 `entryNo` at runtime.

- Backend allocates it from local `tb_sequence` with key `bc_production_entry_no` and period `0`.
- Range comes from `BC_PRODUCTION_ENTRY_NO_START` and `BC_PRODUCTION_ENTRY_NO_MAX`.
- The same value is stored in outbox payload, sent to BC create, sent to the process function, and persisted as `bcEntryNo`.
- A BC response with a different `entryNo` fails with `BC_PRODUCTION_ENTRY_NO_MISMATCH`.
- Reusing an existing outbox must reuse its stored `entryNo`; it must not allocate another number silently.
- If a local sequence is reset while BC still contains the range, deployment must move the start above the latest used BC number before enabling writes.

Current range policy:

| Environment | Range |
|---|---:|
| local/test | `900000000-999999999` |
| development | `800000000-899999999` |
| staging/production SG | `700000000-799999999` |
| staging/production ID | `600000000-699999999` |
| staging/production MY | `500000000-599999999` |

## Outbox, Log Center, And Retry Safety

- MySQL outbox rows are the source of truth for BC push payload and status.
- BullMQ jobs contain only small references such as `outboxId`, `runId`, and trigger context.
- `tb_bc_integration_runs` is the Log Center list/summary source of truth.
- Push runs link to outbox through `referenceType=OUTBOX` and `referenceId=outboxId`.
- Raw payloads and stack traces do not belong in run context.
- Concurrent workers are guarded by atomic outbox claim status.

Retry rules:

- Create Production Order and Production Entry may be retryable only before the BC create POST starts.
- After the create POST starts, automatic retry is disabled because BC may have accepted the write.
- Preserve `bcEntryNo`, `bcDocumentNo`, and compact BC error data when available for investigation.
- Create Production Order retry after an ambiguous POST must reconcile the staging row by `entryNo` before creating another row.
- Production Entry has no confirmed BC idempotency or cleanup/cancel API. Do not blindly retry after an ambiguous create/post result.

Stock Movement Undo is a separate local compensation flow, not a BC reversal. It may atomically cancel eligible never-attempted target Production Entry outboxes; queued workers then skip them without BC calls. Both retry entry points reject cancelled/undone sources, and internal ensure rejects PROCESSING before mutation while SUCCESS remains a no-op. Feature flags do not override historical BC evidence. Read [Stock Movement Undo](../../stock_movement/undo.md#bc-eligibility-and-retry-safety) before changing these shared guards; it owns the full target/subsequent-movement eligibility rules.

## User Interface Behavior

- All user-facing wording is English.
- QR Generator list provides `Sync BC Production Orders` and BC status/order columns.
- Generate QR uses Product + Length, BC Production Due Date, and BC Actual Resource Code.
- The old Released Production Order dropdown remains hidden.
- QR Batch detail shows BC create status, entry number, due date, location, Production Order/line, item/UOM snapshots, and error when applicable.
- Stock In scan uses QR Batch snapshots; request payload remains `{ bundleIds }`.
- Stock Movement surfaces Production Entry status, BC Entry No., and BC error.
- Stock Out shows no Production Entry status and provides no BC retry action.
- FE never calls BC directly and never receives BC credentials.

## Local Data Ownership

| Local source | Responsibility |
|---|---|
| `tb_bc_released_prod_orders` | Latest local BC Released Production Order header reference. |
| `tb_bc_released_prod_order_lines` | Latest line reference plus pre-resolved local Item/Product mapping. |
| `tb_bc_resources` | Active BC Resource reference for user selection. |
| `tb_bc_item_uoms` | BC Item UOM conversion, including PC conversion. |
| `tb_qr_batch` | Immutable BC mapping/resource/create-status snapshot for later Stock In. |
| `tb_stock_movement` | Local inventory movement and Production Entry source. |
| `tb_bc_integration_outbox` | BC write payload, idempotency, status, and error source of truth. |
| `tb_bc_integration_runs` | Log Center run list and summary. |

See `../mapping/production-output-data-mapping.md` for field-level mapping and `../production-output-change-index.md` for the implementation/removal manifest.

## Confirmed Decisions

- Generate QR is the user-facing entry point.
- Create Production Order and Production Entry use outbox/worker architecture.
- Actual Resource is selected at Generate QR, stored on QR Batch, and reused by Stock In.
- No default Actual Resource is selected.
- Resource sync is standalone and serves Yard configuration plus the existing Actual Resource dropdown; shared Resource eligibility is not narrowed to Yard lanes.
- Create Production Order success is based on staging readback by its own `entryNo`, not trigger summary text.
- Production Entry Worker currently considers runtime success after staging create succeeds, returned `entryNo` is compatible, and the process function succeeds. `posted=true` readback is UAT evidence, not a current Worker step.
- Stock In is local-first. BC push failure does not roll back the committed local inventory movement.
- Stock Out never pushes Production Output.
- Remaining quantity is informational/optional filtering, not a validation gate.

## Explicitly Legacy Or Deferred

- Old Released Production Order selection in Generate QR: implemented but hidden; do not treat as the primary UX.
- Production Order List/Detail page: out of scope.
- BC Resource authoring remains out of scope; local Yard configuration and Resource Sync are implemented separately in the linked Yard guide.
- Full PO Pull scheduler/enqueue/retry/consumer execution is retired. Deployment must remove the persisted scheduler and quiesce old work; retain helpers used by targeted Create PO readback.
- Full Create Production Order retry UX: not implemented for the MVP.
- Safe Production Entry retry after an ambiguous BC write: not implemented.
- Inventory Balance integration/reconciliation: separate scope.

## Pending Confirmation

- Final production `locationCode`.
- Valid `locationCode + actualResourceCode` mapping and whether Resource options must be filtered.
- Final BC behavior for `PC` UOM payloads.
- Whether E-Ordering should block partial or over-output against `remainingQuantity`.
- Whether routing fields such as `operationNo` are required for all production setups.
- Whether Production Entry needs a Worker readback of `posted=true` as a permanent success rule.
- Safe retry/reconciliation and cleanup behavior after ambiguous Production Entry writes.

## Related Documents

- `../contracts/create-production-order.contract.md`
- `../contracts/released-production-order.contract.md`
- `../contracts/production-entry.contract.md`
- `../contracts/resource.contract.md`
- `../mapping/production-output-data-mapping.md`
- `../production-output-change-index.md`
- `../testing/production-order/create-production-order-bc-smoke-test.md`
- `../testing/production-order/production-output-mvp-e2e-smoke-test.md`
- `../testing/production-order/production-output-fe-smoke-test.md`
- `../http/bc-create-production-order.http`
- `../http/bc-production-order.http`
- `../http/bc-production-entry.http`
- `../http/bc-resource.http`
