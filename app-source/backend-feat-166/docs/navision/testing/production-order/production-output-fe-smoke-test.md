# Production Output FE Smoke Test

Resource/PO pull historical boundary - 20 November 2026: the combined Production Order/Resource sync and PO PULL retry cases below describe the earlier MVP. Full PO Pull is now retired; do not rerun those enqueue/retry cases. Use [the Yard guide](../../../production-planning/yard-configuration.md) for current behavior and [LOCAL Yard/Resource evidence](../../../smoke-test/yard-configuration-resource-sync-local-live-testing.md) for current verification. Earlier results remain historical; this note does not recertify other BC push/QR/stock cases.

Last updated: 2026-09-22

## Purpose

Verify current FE behavior for Production Order/Resource sync, Generate QR Create Production Order, QR Batch status/detail, Stock In, and Stock Movement BC output visibility.

This checklist covers FE and browser-visible API behavior. Direct BC checks and backend/worker/database checks are documented separately.

## Prerequisites

- [ ] Backend, worker, and FE use the intended environment.
- [ ] Latest backend migrations are applied.
- [ ] FE SDK matches the latest backend Swagger.
- [ ] User has `inventory.qr_batch.read` and `inventory.qr_batch.create`.
- [ ] Sync testing user has `settings.system_setting.manage`.
- [ ] At least one BC-linked published PANEL Product Master and Item exists.
- [ ] At least one active BC Resource exists.
- [ ] BC UAT writes are approved before enabling either BC write flag.

Developer verification command:

```bash
cd D:\Work\Nusantech\JoeGreen\QR\fe
yarn typecheck
```

SDK generation is needed only after a backend Swagger contract change:

```bash
cd D:\Work\Nusantech\JoeGreen\QR\fe
yarn generate-sdk
```

## TC-01 Sync Production Orders And Resources

Steps:

- [ ] Open QR Generator list as a user with sync permission.
- [ ] Click `Sync BC Production Orders`.
- [ ] Observe loading, disabled state, and notification.
- [ ] Observe the button again after the request completes.

Expected:

- [ ] Button is visible only with `settings.system_setting.manage`.
- [ ] FE calls the E-Ordering backend, never BC directly.
- [ ] Success title is `Production Order sync queued`.
- [ ] Success description is `Production Order and Resource sync from BC has been added to the queue.`.
- [ ] Button is disabled while mutation is pending, during the 30-second success cooldown, or while backend reports waiting/active jobs.
- [ ] Delayed jobs alone do not keep the button disabled.
- [ ] Error title is `Unable to queue Production Order sync` and loading stops after failure.

## TC-02 QR Generator List

Steps:

- [ ] Open the list with legacy, pending, synced, and failed QR Batches when available.

Expected:

- [ ] `BC PRODUCTION ORDER`, `BC PROD. LINE`, and `BC STATUS` columns are visible.
- [ ] Missing values render as `-`.
- [ ] Status label comes from backend `bcProductionOrderCreateStatusLabel`.
- [ ] FE uses the numeric status only for visual color and does not redefine the status wording.

## TC-03 Current Generate QR Form

Steps:

- [ ] Open Create Generate QR.
- [ ] Inspect Bundle Details.
- [ ] Open the Actual Resource dropdown and search.

Expected:

- [ ] The old `Business Central` Released Production Order section is hidden.
- [ ] Product and Length remain the primary item selection flow.
- [ ] `BC Production Due Date` is visible, required, and defaults to H-1.
- [ ] `BC Actual Resource Code` is visible, required, and has no default value.
- [ ] Resource options come from the E-Ordering backend local dropdown.
- [ ] FE does not request the Production Order line dropdown while the old section is hidden.
- [ ] FE never calls BC directly.

## TC-04 Create QR With BC Create Flag Disabled

Precondition:

- [ ] Backend has `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=false`.

Steps:

- [ ] Select Product, Length, Due Date, and Actual Resource.
- [ ] Configure bundles and submit.
- [ ] Inspect `POST /v1/qr-batches`.
- [ ] Open list and detail.

Expected:

- [ ] Payload contains `ProductMasterId`, numeric `lengthMm`, `bcProdOrderDueDate`, `actualResourceCode`, and `bundles`.
- [ ] Payload does not contain `BcReleasedProdOrderLineId`.
- [ ] QR Batch is created locally.
- [ ] No `PRODUCTION_ORDER_CREATE` outbox is created.
- [ ] List BC status is `-`.
- [ ] Detail does not show a noisy empty Create Production Order status.

## TC-05 Create QR With BC Create Flag Enabled

Precondition:

- [ ] Backend has `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=true`.
- [ ] `BC_CREATE_PROD_ORDER_LOCATION_CODE` is set for approved UAT data.
- [ ] Worker consumes `BC_PUSH_OUTBOX`.

Steps:

- [ ] Submit a valid Generate QR form.
- [ ] Inspect request payload and success notification.
- [ ] Open the QR Generator list.
- [ ] Open QR Batch detail before and after Worker completion using manual refresh/navigation.

Expected:

- [ ] Success notification title is `QR Created Successfully`.
- [ ] Description indicates the QR Batch was created and BC sync runs when enabled.
- [ ] Initial backend status is `Pending`.
- [ ] List/detail can show `Pending`, `Syncing`, `Synced`, or `Failed` from backend labels.
- [ ] FE does not poll QR Batch status automatically.
- [ ] On success, detail shows BC Entry No., Due Date, Location, Production Order, line, item, and UOM snapshots.
- [ ] On failure, compact BC error is visible in detail but not in list.

## TC-06 QR Batch Detail

Expected when BC data exists:

- [ ] A read-only `Business Central` section is visible.
- [ ] Create status uses backend label.
- [ ] BC Production Order, line, item, UOM, Actual Resource, due date, and location are displayed when available.
- [ ] Missing optional values render safely.

Expected for a legacy/non-BC QR Batch:

- [ ] Empty BC content is not rendered as a noisy section.

## TC-07 Stock In

Steps:

- [ ] Scan a bundle from a successful Create Production Order QR Batch.
- [ ] Confirm scan result displays BC Production Order and line.
- [ ] Submit Stock In.
- [ ] Inspect the browser request.

Expected:

- [ ] Stock In request remains `{ bundleIds }`.
- [ ] FE does not ask for or submit Actual Resource during Stock In.
- [ ] FE groups summary using item and BC Production Order mapping.
- [ ] Backend result is displayed without FE inventing BC mapping rules.
- [ ] FE does not call BC directly.

## TC-08 Stock Movement BC Output

Steps:

- [ ] Open Stock Movement detail for a BC-enabled Stock In.
- [ ] Open a legacy Stock In movement.
- [ ] Open a Stock Out movement.

Expected:

- [ ] BC-enabled Stock In shows BC Output Status, BC Entry No. when available, and BC Error when failed.
- [ ] Retry action appears only for a failed Production Entry outbox according to current backend capability.
- [ ] Legacy Stock In without outbox shows `-` for BC output fields.
- [ ] Stock Out shows `-` for BC output fields and no retry action.

## TC-09 Resource Dropdown Cache

Steps:

- [ ] Open the default first page without search.
- [ ] Search for a Resource.
- [ ] Clear the search.

Expected:

- [ ] Default first-page request can use backend response cache.
- [ ] Search requests bypass the default cache.
- [ ] Non-default pages/page sizes are not stored under the default cache key.

## TC-10 Legacy Released Production Order Section

This regression is skipped while `SHOW_BUSINESS_CENTRAL_SECTION=false`.

When explicitly re-enabled for testing:

- [ ] FE loads active, matched, published PANEL Production Order lines from backend.
- [ ] One option displays Production Order and line in one label.
- [ ] Selection fills Product, Length, Item Code, and Product Dimension.
- [ ] Actual Resource has no default and is required for this path.
- [ ] Payload includes `BcReleasedProdOrderLineId` and `actualResourceCode`.
- [ ] Remaining quantity is informational and does not block submit.

## References

- `../../features/production-output.md`
- `production-output-mvp-e2e-smoke-test.md`
- `create-production-order-bc-smoke-test.md`

