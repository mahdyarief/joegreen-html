# Adjustment V2 AI Handoff

## Purpose
Use this document when continuing, debugging, or extending Adjustment V2.

Adjustment V2 replaces the old item-dropdown repacking flow with a length-based flow:
- source QR bundles are scanned;
- source product master cannot change;
- client sends output length and bundle configs;
- backend finds or creates result item from `ProductMasterId + lengthMm`.

## Main Files

### API Layer
- `src/routes/v1/AdjustmentRouter.ts`
  - registers `GET /adjustments`
  - registers `GET /adjustments/:id`
  - registers `POST /adjustments`
- `src/controllers/api/AdjustmentController.ts`
  - request/response wrapper
  - Swagger annotations

### Schema
- `src/schemas/AdjustmentSchema.ts`
  - `CreateAdjustmentSchema`
  - `ListAdjustmentsQuerySchema`
  - `AdjustmentIdParamSchema`
  - duplicate source bundle validation
  - duplicate result length validation per group

### Use Cases
- `src/usecases/adjustment/CreateAdjustmentUseCase.ts`
  - creates adjustment transaction
  - locks source bundles
  - creates groups/source snapshots/result batches
  - creates generated QR batches
  - deducts stock for `IN_STOCK` source bundles
  - queues QR export jobs after commit
- `src/usecases/adjustment/ListAdjustmentsUseCase.ts`
  - list endpoint
  - existing frontend-compatible list response
  - raw SQL header paging + EXISTS filters
  - loads current-page group/result snapshots only
- `src/usecases/adjustment/GetAdjustmentUseCase.ts`
  - detail endpoint
  - group-aware UI response
  - source uses persisted snapshots
  - generated bundles query loads live QR status and optional File metadata

### Helpers
- `src/usecases/adjustment/helpers/AdjustmentValidationHelper.ts`
  - preload scanned source bundles
  - preload product masters in one query
  - validate source status/product/category/length
  - validate group consistency
  - validate guard fields `ProductMasterId` and `sourceLengthMm`
  - classify result as `REPACKING` or `RECUTTING`
  - calculate group summary values
- `src/usecases/adjustment/helpers/CuttingAllocationHelper.ts`
  - pure cutting allocation logic
  - validates real per-panel feasibility

### Models and Migrations
- `src/models/RepackingGroupModel.ts`
- `src/models/RepackingModel.ts`
- `src/models/RepackingSourceBundleModel.ts`
- `src/models/RepackingResultBatchModel.ts`
- `migrations/20260414000001-create-tb_repacking_group.js`
- `migrations/20260414000002-add-repacking-group-id-to-tb_repacking_source_bundle.js`
- `migrations/20260414000003-add-repacking-group-id-to-tb_repacking_result_batch.js`

## Tables

### `tb_repacking`
- Header table.
- Stores adjustment ID, code, creator, timestamps.
- Public API calls this Adjustment, but table remains repacking.

### `tb_repacking_group`
- New V2 grouping table.
- One row per source product/source item/source length group.
- Stores group summaries for lightweight list/detail reads.
- Stores source item snapshots:
  - `ProductMasterId`
  - `SourceItemId`
  - `sourceItemCode`
  - `sourceLengthMm`
  - `snapItemName`
  - `snapDisplaySpecification`

### `tb_repacking_source_bundle`
- Stores consumed source bundle snapshots.
- Has `RepackingGroupId`.
- Uses snapshot fields for detail source cards.
- Tracks:
  - `previousStatus`
  - `isStockDeducted`

### `tb_repacking_result_batch`
- Stores generated output batch snapshots.
- Has `RepackingGroupId`.
- One row per generated QR batch/result length.
- Stores:
  - `ItemId`
  - `QrBatchId`
  - `classification`
  - `snapItemCode`
  - `snapLengthMm`
  - `snapBatchCode`
  - totals

## Create Payload

```json
{
  "groups": [
    {
      "ProductMasterId": "uuid",
      "sourceLengthMm": 2700,
      "sourceBundleIds": ["uuid"],
      "results": [
        {
          "lengthMm": 2700,
          "bundles": [
            { "qty": 2, "piecesCount": 4 },
            { "qty": 1, "piecesCount": 2 }
          ]
        }
      ]
    }
  ]
}
```

Notes:
- Empty `results` means crushing-only.
- `ItemId` is intentionally not sent.
- Result item is resolved by backend.
- `ProductMasterId` and `sourceLengthMm` are guard values, not source of truth.

## Classification Rules
- `results = []` or `null`: crushing-only.
- `result.lengthMm === sourceLengthMm`: `REPACKING`.
- `result.lengthMm !== sourceLengthMm`: `RECUTTING`.
- Classification is calculated by backend.

## Query Strategy

### Create
- Validate schema first.
- Prepare source/result data outside transaction.
- Source bundle preload:
  - `QrBundle -> QrBatch -> Item`
- Product master preload:
  - one `ProductMaster.findAll` for unique product master IDs.
- Preload existing result items:
  - generate requested item codes;
  - `Item.findAll WHERE itemCode IN (...)`;
  - missing items use transactional `findOrCreate`.
- Inside transaction:
  - create header;
  - lock source bundles;
  - apply locked statuses to prepared snapshots;
  - create group rows;
  - bulk create source snapshots per group;
  - create generated QR batches per result;
  - invalidate source bundles;
  - deduct stock per item only for source bundles that were `IN_STOCK`;
  - bulk create result batch snapshots;
  - enqueue QR export jobs after commit.

### List
- Uses raw SQL for header page and count.
- Search uses indexed `EXISTS` clauses:
  - `searchNewItemCode` checks `tb_repacking_result_batch.snapItemCode`
  - `searchSourceItemCode` checks `tb_repacking_group.sourceItemCode`
- After page IDs are known, loads group/result snapshots only for current page.
- Response shape intentionally matches the existing adjustment list UI.

### Get Detail
- Loads:
  - `Repacking`
  - `RepackingGroup`
  - `RepackingSourceBundle`
  - `RepackingResultBatch`
  - generated `QrBundle` with optional `Upload as File`
- Does not live-query source QR bundles.
- Does not join ProductMaster/Item/QrBatch for display fields.
- Source display uses snapshots.
- Result config cards are built from result snapshots + generated bundles grouped by `piecesCount`.

## Detail Response Shape
- Top-level:
  - `id`
  - `code`
  - `createdAt`
  - `summary`
  - `groups`
  - `generatedBundles`
- Group:
  - `ProductMasterId`
  - `sourceItem`
  - `summary`
  - `sourceBundles`
  - `resultConfigs`
- `generatedBundles` is for bottom QR section.
- `generatedBundles[].createdAt` comes from the generated QR bundle row.
- Crushing-only:
  - `resultConfigs = []`
  - `generatedBundles = []`

## Important Decisions
- New endpoints are `/v1/adjustments`.
- Adjustment V2 is the active backend API for repacking, recutting, and crushing workflows.
- No legacy fallback is needed for V2 list/detail because old development data can be cleaned.
- Product master is fixed from scanned source bundle.
- Client sends length, not result item.
- Source snapshots are used to keep history stable and detail queries light.
- FK column names use PascalCase style, for example `RepackingGroupId`.

## Permission and UI Context
- Permissions:
  - `inventory.repacking.read`
  - `inventory.repacking.create`
- UI title: `Adjustment`.
- UI subtitle: `Set recutting and crushing items`.
- List search fields:
  - `Search new item code`
  - `Search source item code`
- List card primary identifier is adjustment/repacking `code`.
- Crushing-only cards can display `-` for empty new item code or new batch code.
- Scan screen can scan source QR bundle or accept manual bundle code input.
- Scan screen save should only update local flow state.
- Final persistence happens only through `POST /v1/adjustments`.

## Tests

### Unit
- `tests/unit/usecases/adjustment/CuttingAllocationHelper.test.ts`
  - same-length repacking allocation
  - valid recutting allocation
  - crushing-only allocation
  - reject output length greater than source
  - reject output total greater than source total
  - reject impossible per-panel allocation

### Integration
- `tests/integration/usecases/adjustment/createAdjustment.test.ts`
  - crushing-only
  - same-length repacking with multiple bundle configs
  - recutting item creation from product master + length
  - partial stock deduction
  - validation failures
- `tests/integration/usecases/adjustment/getAdjustment.test.ts`
  - crushing-only detail
  - result configs split by pieces count
  - mixed repacking and recutting
  - generated bundle File metadata
  - not found
- `tests/integration/usecases/adjustment/listAdjustments.test.ts`
  - ordering
  - pagination
  - source/new item search
  - crushing-only empty new arrays

Run examples:

```bash
yarn test:unit -- tests/unit/usecases/adjustment/CuttingAllocationHelper.test.ts
```

```bash
yarn test:integration -- tests/integration/usecases/adjustment
```

## Common Gotchas
- Do not reintroduce result item dropdown behavior.
- Do not require `ItemId` in create payload.
- Do not use live source QR bundle data for detail source cards.
- Do not remove transactional source bundle lock in create.
- Do not queue QR export before commit.
- Do not assume generated bundle configs equal result batch rows; detail splits result configs by generated bundle `piecesCount`.
- Do not truncate shared ProductMaster rows in adjustment integration tests unless setup is changed.
- If integration tests are rerun without DB reset, shared ProductMaster setup must avoid duplicate generated product codes.

## Related Docs
- `docs/adjustment/README.md`
- `docs/adjustment/business-rules.md`
- `docs/adjustment/mobile-api.md`
