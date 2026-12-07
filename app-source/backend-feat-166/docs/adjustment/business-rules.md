# Adjustment V2 Business Rules

## Scope
- Adjustment V2 covers `CRUSHING`, `REPACKING`, and `RECUTTING`.
- UI wording uses `Adjustment`.
- Backend tables still use repacking naming for historical/domain compatibility.
- Public API uses `/v1/adjustments`.

## Source Bundle Rules
- Source bundle must be scanned first.
- Allowed source QR bundle status:
  - `QR_GENERATED`
  - `IN_STOCK`
- After successful adjustment, every consumed source bundle becomes `INVALID`.
- Source bundle cannot be consumed more than once in one adjustment request.
- Source bundle cannot be reused after it has been invalidated.
- If source bundle was `IN_STOCK`, stock is deducted.
- If source bundle was `QR_GENERATED`, no stock movement is created.

Adjustment-created OUT movements receive permanent movement codes but are not undo-enabled. A normal BATCH scan of adjustment output is not an adjustment reversal. Shared Item-first locking and source-status revalidation must stay compatible with [Stock Movement Undo](../stock_movement/undo.md#transactions-and-query-constraints); that guide owns undo eligibility and lifecycle rules.

## Group Rules
- One adjustment can contain multiple groups.
- One group represents source bundles with the same:
  - `ProductMasterId`
  - source `ItemId`
  - source `lengthMm`
- `ProductMasterId` must not change within a group.
- Source `lengthMm` must not change within a group.
- Request fields `ProductMasterId` and `sourceLengthMm` are guard values.
- Backend compares those guard values against scanned QR bundle data to reject stale UI state.

## Item and Product Rules
- Item identity is `ProductMaster + lengthMm`.
- Product master is fixed from the scanned source item.
- Client does not choose result `ItemId`.
- Client sends result `lengthMm`.
- Backend finds or creates the result item from:
  - source `ProductMasterId`
  - result `lengthMm`
- Product master must be `PANEL`.
- Product master must be `PUBLISHED`.
- Result length must follow product master length rules:
  - `minLengthMm`
  - `maxLengthMm`
  - `lengthStepMm`

## Action Classification Rules
- Client does not send classification.
- Backend calculates classification per result length.
- Empty `results` means `CRUSHING` only.
- Result `lengthMm` equal to source `lengthMm` means `REPACKING`.
- Result `lengthMm` different from source `lengthMm` means `RECUTTING`.
- One group can contain both `REPACKING` and `RECUTTING` results.

## Bundle Configuration Rules
- Result rows are based on length, not item code.
- One result length can contain multiple bundle configurations.
- Each bundle configuration contains:
  - `qty`
  - `piecesCount`
- Example:
  - source length `2700`
  - result length `2700`
  - configs `2 x 4 pcs` and `1 x 2 pcs`
  - classification is `REPACKING`
  - generated bundles are split by those configs in detail response.

## Cutting Allocation Rules
- Total output length must not exceed total source length.
- Every output piece must fit into an actual source panel.
- Example invalid:
  - source `2000 x 2 pcs`
  - result `3000 x 1 pcs`
  - invalid even though total source length is `4000`.
- Example valid:
  - source `2000 x 2 pcs`
  - result `2000 x 1 pcs` and `1000 x 1 pcs`
  - valid, with `1000 mm` offcut.
- Offcut is allowed.
- Offcut is tracked in group summary.

## Transaction Rules
- Create adjustment is transactional.
- Create adjustment is fail-fast.
- Partial success is not supported.
- If one group or bundle fails validation, the entire request fails.
- Source bundles are re-locked and status is revalidated inside the transaction.
- QR batch export jobs are queued only after transaction commit.

## List Rules
- List endpoint: `GET /v1/adjustments`.
- List response follows the existing frontend list shape for compatibility.
- Supported search:
  - `searchNewItemCode`
  - `searchSourceItemCode`
- `newItemCodes` and `newBatchCodes` are empty for crushing-only adjustments.
- List uses persisted snapshots, not live QR joins, for lightweight reads.

## Detail Rules
- Detail endpoint: `GET /v1/adjustments/:id`.
- Detail response is group-aware.
- Detail response contains:
  - top-level summary
  - `groups[]`
  - `groups[].sourceItem`
  - `groups[].summary`
  - `groups[].sourceBundles[]`
  - `groups[].resultConfigs[]`
  - `generatedBundles[]`
- `sourceBundles[]` uses persisted source snapshots.
- `resultConfigs[]` is shaped for the right-side bundle configuration cards.
- `generatedBundles[]` contains generated QR bundles for QR display/download.
- Generated bundle `createdAt` is the QR bundle creation timestamp.
- Generated bundle `File` can be `null`.

## Do Not Assume
- Do not assume result item is selected by dropdown.
- Do not assume result batches are sent by item dropdown payload.
- Do not assume `source[]` and `new[]` are still the detail response.
- Do not assume crushing generates new QR bundles.
- Do not assume source bundle status remains usable after submit success.
