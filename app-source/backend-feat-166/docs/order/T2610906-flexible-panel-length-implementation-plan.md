# T2610906 - Flexible Panel Length Implementation Plan

Date: 2026-10-18

Status: Planning complete; implementation has not started.

## Objective

Allow permitted customers and internal users to enter panel length using the existing Product Master minimum, maximum, and step rules. Resolve BSO lines only during admin confirm, after the required BC data has been synchronized.

Repositories:

- Backend: `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping`
- Frontend: `D:\Work\Nusantech\JoeGreen\QR\fe`
- Worker, compatibility reference only: `D:\Work\Nusantech\JoeGreen\QR\integration`

## Confirmed Scope

- Replace the panel length dropdown with numeric input and increment/decrement controls.
- Use `minLengthMm`, `maxLengthMm`, and `lengthStepMm` from Product Master. Follow the existing backend formula, rather than introducing a separate order-specific step formula.
- BC item import defaults `lengthStepMm` to 50. Read the actual product configuration instead of hardcoding 50 in the form.
- Preserve the saved length of existing order items when their product/length identity is unchanged. Validate new or changed lengths against the current product configuration.
- Create/update must not query or select a BSO line. The order-level Project/BSO header association remains required.
- Product eligibility, permissions, lifecycle, truck capacity, item uniqueness, and claim guards remain effective.
- Admin confirm checks all local active BSO mappings before calling line availability. Missing mapping blocks the complete order.
- Missing mapping and quantity shortage are distinct errors. Both use a table capped at 20 displayed items, with total counts and truncation metadata.
- Update the BSO in BC, synchronize the relevant data, and confirm again. If the BSO uses a new BC Item, import/sync Item before BSO.
- Existing SO staging history continues to lock item changes, including length.
- No new endpoint, permission, database table, migration, worker payload, or worker handler change is expected.

Out of scope: concurrency changes, retry/recovery, BC staging cleanup, SO update/cancel, automatic sync during confirm, Product Master range ownership changes, and unrelated technical cleanup.

## Audit References

- [Fullstack workflow](../../.agents/workflows/fullstack-feature-workflow.md)
- [Architecture](../../.agents/workflows/architecture.md)
- [Validation](../../.agents/workflows/zod-validation.md)
- [Testing](../../.agents/workflows/testing.md)
- [Swagger](../../.agents/workflows/swagger-docs.md)
- [SO staging](../navision/features/so-staging.md)
- [BSO as Project](../navision/features/bso-as-project.md)
- [Item/Product Master sync](../navision/features/item-product-master-bc-sync.md)
- [Order edit](cancel-edit/edit-order-flow.md)
- [Order flow](order_flow_specification.md)

Current source findings:

- `ListAvailableProductsUseCase` already returns Product Master length configuration and separately loads BSO-derived `availableLengths`.
- `GetOrderUseCase` already includes all three length configuration fields in `Items[].ProductMaster`.
- FE create copies the available product record into its form. FE edit currently copies min/max but not `lengthStepMm`.
- Create/update call `resolveOrderProjectBsoSnapshots`, which rejects missing product/length mapping and selects the first matching BC line.
- `OrderBsoConfirmAllocationPlanner` independently loads current mappings by Project, BSO number, and product, then groups by product/length and allocates FIFO. It does not require the order item's saved BSO line snapshot.
- `OrderItem` BSO reference columns already allow null.
- Worker SO staging consumes final allocated entries from the outbox, not Product Master length rules or the pre-confirm order-item line snapshot.

## Length Rules

For a new or changed panel length:

```text
lengthMm is a positive integer
lengthMm <= ITEM.MAX_PANEL_LENGTH_MM
minLengthMm <= lengthMm <= maxLengthMm
(lengthMm - minLengthMm) % lengthStepMm == 0
```

- Reuse `validatePanelLength` for range/step validation. Keep the existing schema-level integer and item-code ceiling checks.
- Read product configuration from DB in BE; FE receives it through existing responses.
- Keep controls and typed-input validation aligned with the same step origin. Do not silently round invalid input.
- Do not default missing min/max/step to invented values. Use a controlled configuration error for new/changed lengths if configuration is invalid.
- The legacy exception applies only to min/max/step, not to authorization, staging locks, product eligibility, or existing basic schema rules.
- Determine unchanged legacy length from persisted items belonging to the current order, using existing product/length reconciliation. Do not accept a client-supplied bypass flag.
- Keep the saved value when opening or submitting an unchanged legacy item. A length change must satisfy the current rules.

## Persistence And Query Boundaries

- Validate and store only the BSO header from the already-loaded Project during create/update. Preserve the existing missing-header guard without loading BSO lines.
- Build order item snapshots from submitted products, lengths, and quantities once. New item line-reference fields remain null.
- Retained historical BSO line snapshots need no backfill or re-resolution. They are not the confirm-time source of truth.
- A changed product/length follows existing item reconciliation; its newly inserted snapshot has no selected BSO line.
- Remove the second snapshot/reconcile pass when it exists only to attach BSO lines.
- Reuse the existing bulk product load and persisted-item load for validation; do not add per-item DB queries.
- Confirm reuses the existing set-based candidate query, including Project/BSO scoping, and groups results in memory.
- Inspect all items before slicing error rows to 20. The cap must not limit validation coverage or totals.
- Keep BC availability outside the write transaction and retain existing bounded concurrency, FIFO, PC/M2 conversion, and payload aggregation.
- Do not modify existing transaction/concurrency behavior as part of this task.

## Endpoint Contract

### Existing Request And Success Shapes

- `POST /v1/orders`: same request and success shape; panel length uses product rules and no longer requires a BSO line mapping at save time.
- `PUT /v1/orders/:id`: same request and success shape; new/changed lengths use product rules and unchanged saved lengths are preserved.
- `GET /v1/orders/available-products`: keep `minLengthMm`, `maxLengthMm`, `lengthStepMm`, and `availableLengths`. The latter remains for compatibility but no longer restricts FE numeric input.
- `GET /v1/orders/:id`: keep existing `Items[].ProductMaster` configuration and permission flags.
- `POST /v1/orders/:orderId/approval`: extend admin approve errors only; customer approval and rejection flows remain as implemented.
- `POST /v1/orders/:orderId/admin-approval`: use the same admin-confirm contract and use case.
- SO staging status polling, success processing metadata, and existing 503 responses retain their current shapes.

### Missing Mapping Response

Use HTTP `400` with code `ORDER_BSO_LINE_MAPPING_REQUIRED` on both admin-confirm entry points.

```json
{
  "message": "Some order items are not mapped to the project BSO. Update the BSO if needed, synchronize the relevant Item/BSO data, and confirm again.",
  "code": "ORDER_BSO_LINE_MAPPING_REQUIRED",
  "details": {
    "summary": {
      "totalItems": 2,
      "unmappedItems": 1,
      "displayedUnmappedItems": 1,
      "truncated": false
    },
    "unmappedItems": [
      {
        "orderItemId": "11111111-1111-4111-8111-111111111111",
        "productMasterId": "22222222-2222-4222-8222-222222222222",
        "productName": "Example panel",
        "productCode": "EXAMPLE-PANEL",
        "displaySpecification": "Example panel specification",
        "itemCode": null,
        "lengthMm": 3050
      }
    ]
  }
}
```

Mapping-error field rules:

- `message` and `code` are strings; `details` contains `summary` and `unmappedItems` for this code.
- Summary counts are nonnegative integers. `totalItems` counts all order items; `unmappedItems` counts every item without an active matching candidate. `displayedUnmappedItems` equals the returned array length.
- `unmappedItems` contains 1-20 rows in saved display order. `truncated` is true when the total unmapped count exceeds the displayed count.
- Each row supplies the listed identity/display fields. IDs are UUID strings. `productName` and `productCode` are strings. `displaySpecification`, `itemCode`, and `lengthMm` are nullable; length is an integer when present. Accessory mapping errors may have null length.
- Do not include availability/shortage quantities, a fulfilled count, raw BC errors, BSO line numbers, or staging identifiers in this response.
- The response reports missing local mappings, not proof that the length is absent in current BC data.
- Add translations through existing error helpers in both `locales/en.json` and `locales/id.json`.
- Extend current Swagger 400 schemas additively. Preserve the existing shortage fields and their SDK compatibility; document the fields applicable to each error code.

### Validation Order And FE Handling

1. Keep existing access, lifecycle, Project/BSO header, and BSO status checks.
2. Load all order items and current active candidate mappings.
3. If mapping is missing, return the mapping error before line-availability calls, item materialization, or outbox creation.
4. Otherwise run existing BC availability and FIFO allocation.
5. Quantity shortage retains `ORDER_BSO_QUANTITY_INSUFFICIENT`, `details.insufficientItems`, current PC fields, and the existing 20-row cap.
6. Continue the existing outbox/worker path only after all prechecks pass.

FE reuses the confirm modal/table presentation. For mapping errors, show product, code/specification, length, and the mapping reason/instruction. Quantity availability is not checked; omit those columns or show a dash. Do not label other items as fulfilled. Do not start polling for mapping or shortage errors.

## Execution Order

Execute only the batch requested by the user. Main owns foundation and the contract checkpoint. After SDK generation, backend A batches and frontend B batches can proceed independently.

### Batch 1 - Foundation And Final HTTP Contract

Backend/main ownership. This batch prepares the contract; runtime changes follow in A2-A3.

- [ ] Add the mapping error code, detail-row limit, and response types using existing order/constants/type conventions; avoid a new error framework.
- [ ] Reuse existing schemas, `validatePanelLength`, and error helpers. Identify the controlled configuration-error key if no suitable key exists.
- [ ] Add English/Indonesian messages for the mapping error and any required length-configuration error.
- [ ] Update create/update Swagger descriptions for product-based length validation, unchanged legacy lengths, and confirm-only line resolution.
- [ ] Extend both admin-confirm 400 contracts with the complete mapping-error shape above, nullability, maxItems, descriptions, and valid examples.
- [ ] Preserve quantity-shortage and 503 shapes, request shapes, route permissions, and success responses.
- [ ] Review the final contract against the FE table requirements before requesting SDK generation.
- [ ] Record that nullable columns are sufficient and no migration or worker payload change is required.

### Checkpoint 1 - Owner-Run Swagger And SDK Generation

The user runs, in the respective repositories:

```bash
# Backend
yarn api:docs:gen

# Frontend
yarn generate-sdk
```

- [ ] Generated OpenAPI contains mapping details for both approval endpoints and preserves existing shortage responses.
- [ ] Generated SDK includes `unmappedItems` and mapping summary fields.
- [ ] Existing SDK min/max/step fields and confirm processing fields remain compatible.
- [ ] Contract generation is successful and the contract is frozen before the FE fork starts.

### Batch A2 - Backend Create And Update

- [ ] Replace create-time line resolution with header-only validation from the already-loaded Project.
- [ ] Restore product min/max/step validation for new panel lengths.
- [ ] Build item snapshots once without selected BSO line references.
- [ ] On update, reuse existing persisted-item reconciliation to preserve unchanged legacy lengths and validate new/changed identities.
- [ ] Remove update-time line lookup and snapshot rebuilding performed solely for line mapping; preserve required order-level BSO header handling.
- [ ] Preserve existing historical item snapshots without a data backfill.
- [ ] Preserve duplicate product/length, claim, product eligibility, truck capacity, processing, and staging-history guards.
- [ ] Remove or narrow obsolete line-resolution code/tests only where directly superseded by this task; do not drop columns or perform unrelated refactors.
- [ ] Verify no new per-item query or live BC call is added to create/update.

Primary files: `CreateOrderUseCase.ts`, `UpdateOrderUseCase.ts`, `helpers/OrderProjectBsoSnapshotHelper.ts`, `helpers/OrderValidationHelper.ts`, and `helpers/OrderSnapshotHelper.ts` under `src/usecases/order/`.

### Batch A3 - Backend Confirm Mapping Validation

- [ ] Add missing-mapping detection to the existing allocation planner before `fetchBsoLineAvailabilities` is called.
- [ ] Reuse candidate grouping for both validation and allocation; do not run a second mapping query.
- [ ] Return the mapping-specific failure with accurate all-item counts and at most 20 display rows.
- [ ] Route the failure through existing structured 400 helpers in `AdminApprovalUseCase`.
- [ ] Create no local Item, outbox, staging log, or enqueue side effect on mapping failure.
- [ ] Preserve quantity-shortage/503 handling, BSO status checks, FIFO, and final aggregation by BSO line.
- [ ] Confirm the worker still receives the same complete allocated payload; change no worker code.

Primary files: `helpers/OrderBsoConfirmAllocationPlanner.ts` and `flow/AdminApprovalUseCase.ts` under `src/usecases/order/`.

### Batch A4 - Backend Tests And Documentation

- [ ] Update tests that currently require a panel-length mapping during create/update.
- [ ] Cover min/max boundaries, step origin, invalid step, missing configuration, required length, integer rules, and technical ceiling.
- [ ] Cover creating a valid unmapped length and changing to a valid unmapped length without a line query.
- [ ] Cover unchanged legacy length preservation, including an otherwise allowed non-item edit on an order with staging history.
- [ ] Cover exact product/length matching, mapping appearing after sync, and missing/inactive/wrong-BSO candidates.
- [ ] Cover one missing mapping blocking all items, zero availability calls/writes on mapping failure, 20-row truncation, and accurate total counts.
- [ ] Retain focused coverage for normal shortage, successful FIFO allocation, permission/staging locks, and unchanged worker payload.
- [ ] Update `docs/navision/features/so-staging.md` and relevant order docs with implemented rules and contract.
- [ ] Update affected BSO documentation only where it describes order line resolution timing. Keep worker import behavior unchanged.

### Batch B2 - Frontend Create And Edit Length Input

FE fork ownership after Checkpoint 1; may run alongside A2-A4.

- [ ] Replace length Select with numeric input and increment/decrement controls in the shared panel form.
- [ ] Read min/max/step from product metadata and use the same origin/formula as BE.
- [ ] Show range/step information and clear validation; preserve blank/invalid input until corrected rather than silently rounding it.
- [ ] Keep unchanged legacy values intact and exempt them from new range/step checks; validate new/changed values.
- [ ] Forward `ProductMaster.lengthStepMm` in edit initialization, alongside min/max.
- [ ] Remove the add-panel dependency on `availableLengths`; preserve allowed-product, permission, and item-count restrictions.
- [ ] Remove edit-only dropdown metadata merging/pagination when it has no remaining consumer; use existing detail metadata without adding requests.
- [ ] Preserve item-code updates, weight calculation, truck validation, and readonly behavior.

Primary files in `app/routes/`: `_dashboard.projects.create-order/2-product-step.tsx`, its shared `order-form.tsx` where necessary, and `_dashboard.projects.order-history.$id.edit._index/edit-order-page.tsx`.

### Batch B3 - Frontend Confirm Mapping Error

- [ ] Consume the generated mapping-error fields and recognize `ORDER_BSO_LINE_MAPPING_REQUIRED`.
- [ ] Reuse the confirm modal/table to show unmapped item identity, length, and the mapping instruction.
- [ ] Show total/displayed unmapped counts and truncation; show no false quantity/fulfilled values.
- [ ] Keep modal open and do not start polling on mapping failure.
- [ ] Preserve existing PC shortage, availability/status error, processing, polling, and SO number behavior.
- [ ] Add a mapping-error debug scenario to the existing debug mechanism; keep it gated by the existing flag.

Primary files: `actions-order-approval.tsx` and `bc-so-confirm-debug.ts` under `app/routes/_dashboard.orders.order-list-and-tracking.$id._index/`.

### Batch B4 - Frontend Verification And Handoff

- [ ] Create `fe/docs/testing/order/T2610906-flexible-panel-length-browser-test.md` with prerequisites, steps, and expected-result checkboxes.
- [ ] Cover create/edit boundaries and step, unchanged legacy values, readonly state, code/weight recalculation, and empty BSO length options.
- [ ] Cover mapping errors below/above 20 rows, no polling on error, existing shortage PC display, and successful processing after sync.
- [ ] Distinguish source-reviewed, owner-reported, pending, and skipped evidence. QA executes browser/API tests.
- [ ] Report FE commands and address owner-reported failures in the FE thread.
- [ ] Return a short handoff with the contract used, changed files, behavior, verification evidence, and outstanding issues.

### Checkpoint 2 - Owner-Run Verification

Backend owner runs after A2-A4:

```bash
yarn type-check
yarn build
yarn test:unit -- tests/unit/helpers/order tests/unit/usecases/order
yarn test:integration -- tests/integration/usecases/order
```

Use the existing prepared test environment. Do not add migration, database reset, or dependency-install steps for this task.

Frontend owner runs after B2-B4:

```bash
yarn typecheck
yarn build
```

- [ ] BE owner-run checks pass; resolve failures in the BE track.
- [ ] FE owner-run checks pass; resolve failures in the FE track.
- [ ] QA/owner reports browser and real API results using the checklist.
- [ ] A valid missing length saves, confirm returns mapping rows without an outbox, and confirm succeeds after Item/BSO synchronization when quantity is sufficient.
- [ ] Mapping and shortage failures remain separate and do not start polling.

### Batch 5 - Main Integration Check And Durable Documentation

Depends on both tracks and their verification results.

- [ ] Review the FE handoff against BE behavior and generated SDK.
- [ ] Cross-check create/update, legacy preservation, both admin-confirm routes, cap/summary values, and unchanged status polling.
- [ ] Confirm no new mapping-at-save query, N+1 query, worker payload drift, or unintended permission change.
- [ ] Record real verification results and any accepted limitations without treating static review as executed testing.
- [ ] Transfer final rules, contract, and file ownership to durable feature/testing docs before removing this temporary plan.

## Completion Criteria

- [ ] Numeric length input follows existing product min/max/step consistently in BE and FE.
- [ ] Unchanged legacy lengths remain usable under existing permissions and edit guards.
- [ ] Create/update resolve no BSO line; Project/BSO header and product eligibility remain enforced.
- [ ] Confirm validates all mappings before quantity checks and returns at most 20 missing-mapping rows with correct totals.
- [ ] All confirm validation failures block the whole order without creating an outbox.
- [ ] Existing availability, FIFO, worker payload, and processing UX remain compatible.
- [ ] Swagger, SDK, implementation, translations, tests, and durable documentation agree.
- [ ] Owner/QA verification is reported and remaining gaps are recorded.
