# Adjustment V2 FE Wiring Guide

## Purpose
This guide explains how FE should wire the new Adjustment V2 UI to backend APIs.

Use this for:
- list page integration;
- scan source bundle flow;
- form payload building;
- detail page rendering.

## Endpoints

| Screen | Method | Endpoint | Purpose |
|---|---:|---|---|
| List | GET | `/v1/adjustments` | Paginated adjustment list |
| Scan | GET | `/v1/qr/bundle/:code` | Scan/read source QR bundle |
| Create | POST | `/v1/adjustments` | Submit crushing/repacking/recutting |
| Detail | GET | `/v1/adjustments/:id` | Read adjustment detail |

## List Wiring

### Request

```http
GET /v1/adjustments?page=1&pageSize=10
GET /v1/adjustments?searchSourceItemCode=PC200641
GET /v1/adjustments?searchNewItemCode=PC200641
```

### UI Mapping

| UI | Response Field |
|---|---|
| Card primary code | `record.code` |
| Created date | `record.createdAt` |
| Source item code chips/text | `record.sourceItemCodes` |
| New item code chips/text | `record.newItemCodes` |
| New batch code chips/text | `record.newBatchCodes` |

### Empty Display
- If `newItemCodes.length === 0`, display `-`.
- If `newBatchCodes.length === 0`, display `-`.
- This usually means crushing-only.

## Scan Wiring

### Source
- FE can scan QR bundle code.
- FE can also allow manual bundle code input.
- Use `GET /v1/qr/bundle/:code` to resolve scanned bundle.

### FE Local State
Save scanned bundles only in local flow state until final submit.

Recommended source bundle state:

```ts
type ScannedSourceBundle = {
  id: string
  bundleCode: string
  status: 'QR_GENERATED' | 'IN_STOCK' | 'STOCK_OUT' | 'INVALID'
  piecesCount: number
  item: {
    id: string
    itemCode: string
    lengthMm: number
    ProductMasterId: string
    name?: string
    displaySpecification?: string | null
  }
  batch?: {
    id: string
    batchCode: string
  }
}
```

### Scan Validation UX
FE should reject or warn:
- duplicate scanned bundle;
- status not `QR_GENERATED` or `IN_STOCK`;
- scanned bundle with missing item length;
- source group contains different product master or different source length.

Backend still revalidates all of this on submit.

## Form State

Group scanned bundles by:
- `ProductMasterId`
- source `ItemId`
- source `lengthMm`

Recommended form state:

```ts
type AdjustmentFormGroup = {
  ProductMasterId: string
  sourceItemId: string
  sourceItemCode: string
  sourceLengthMm: number
  sourceBundles: ScannedSourceBundle[]
  results: AdjustmentResultRow[]
}

type AdjustmentResultRow = {
  lengthMm: number
  bundles: Array<{
    qty: number
    piecesCount: number
  }>
}
```

Important:
- FE does not select result `ItemId`.
- FE does not send result item code.
- FE sends result length and bundle configs.

## Create Payload Builder

Build payload from form groups:

```ts
function buildCreateAdjustmentPayload(groups: AdjustmentFormGroup[]) {
  return {
    groups: groups.map((group) => ({
      ProductMasterId: group.ProductMasterId,
      sourceLengthMm: group.sourceLengthMm,
      sourceBundleIds: group.sourceBundles.map((bundle) => bundle.id),
      results: group.results.map((result) => ({
        lengthMm: result.lengthMm,
        bundles: result.bundles.map((bundle) => ({
          qty: bundle.qty,
          piecesCount: bundle.piecesCount,
        })),
      })),
    })),
  }
}
```

## Create Examples

### Crushing-Only

No result rows.

```json
{
  "groups": [
    {
      "ProductMasterId": "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111",
      "sourceLengthMm": 2700,
      "sourceBundleIds": [
        "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601"
      ],
      "results": []
    }
  ]
}
```

### Repacking

Result length equals source length.

```json
{
  "groups": [
    {
      "ProductMasterId": "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111",
      "sourceLengthMm": 2700,
      "sourceBundleIds": [
        "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601"
      ],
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

### Recutting

Result length differs from source length.

```json
{
  "groups": [
    {
      "ProductMasterId": "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111",
      "sourceLengthMm": 2700,
      "sourceBundleIds": [
        "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601"
      ],
      "results": [
        {
          "lengthMm": 1000,
          "bundles": [
            { "qty": 2, "piecesCount": 3 }
          ]
        }
      ]
    }
  ]
}
```

### Mixed Result Lengths

One source group can create multiple result lengths.

```json
{
  "groups": [
    {
      "ProductMasterId": "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111",
      "sourceLengthMm": 2700,
      "sourceBundleIds": [
        "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601"
      ],
      "results": [
        {
          "lengthMm": 2700,
          "bundles": [
            { "qty": 1, "piecesCount": 4 }
          ]
        },
        {
          "lengthMm": 1000,
          "bundles": [
            { "qty": 1, "piecesCount": 2 }
          ]
        }
      ]
    }
  ]
}
```

## FE Preview Logic

FE may show temporary classification before submit:

```ts
function classifyResult(sourceLengthMm: number, resultLengthMm: number) {
  return resultLengthMm === sourceLengthMm ? 'REPACKING' : 'RECUTTING'
}
```

Backend remains the final source of truth.

## Total Length Preview

Recommended calculations:

```ts
const sourceTotalPieces = sourceBundles.reduce(
  (sum, bundle) => sum + bundle.piecesCount,
  0
)

const sourceTotalLengthMm = sourceLengthMm * sourceTotalPieces

const resultUsedLengthMm = results.reduce(
  (sum, result) =>
    sum +
    result.lengthMm *
      result.bundles.reduce(
        (bundleSum, bundle) => bundleSum + bundle.qty * bundle.piecesCount,
        0
      ),
  0
)

const offcutLengthMm = sourceTotalLengthMm - resultUsedLengthMm
```

Show error or warning when `offcutLengthMm < 0`.

Backend also validates real per-panel allocation, not only aggregate total.

## Detail Wiring

### Top-Level

| UI | Response Field |
|---|---|
| Header code | `data.code` |
| Created date | `data.createdAt` |
| Source bundle count | `data.summary.sourceBundleCount` |
| Result bundle count | `data.summary.resultBundleCount` |

### Group Section

Use `data.groups`.

| UI | Response Field |
|---|---|
| Group number | `group.groupNo` |
| Source item code | `group.sourceItem.itemCode` |
| Source length | `group.sourceItem.lengthMm` |
| Source product name | `group.sourceItem.name` |
| Source specification | `group.sourceItem.displaySpecification` |
| Total source pieces | `group.summary.sourceTotalPieces` |
| Total result pieces | `group.summary.resultTotalPieces` |
| Source total length | `group.summary.sourceTotalLengthMm` |
| Result used length | `group.summary.resultUsedLengthMm` |
| Offcut | `group.summary.offcutLengthMm` |

### Left Side: Source Bundles

Use `group.sourceBundles`.

| UI | Response Field |
|---|---|
| Bundle code | `sourceBundle.bundleCode` |
| Batch code | `sourceBundle.batchCode` |
| Pieces | `sourceBundle.piecesCount` |
| Total length | `sourceBundle.totalLengthMm` |
| Previous status | `sourceBundle.previousStatus` |
| Stock deducted marker | `sourceBundle.isStockDeducted` |

### Right Side: Result Config Cards

Use `group.resultConfigs`.

| UI | Response Field |
|---|---|
| Item code | `config.itemCode` |
| Length | `config.lengthMm` |
| Classification badge | `config.classification` |
| Bundle formula | `${config.qty}x${config.piecesCount}=${config.totalPieces} pcs` |
| Total length | `config.totalLengthMm` |
| Batch code | `config.batchCode` |
| Bundle chips | `config.bundles[].bundleCode` |

`resultConfigs` is already grouped by bundle configuration. FE does not need to group generated bundles again for the right-side cards.

### Bottom QR Section

Use `data.generatedBundles`.

| UI | Response Field |
|---|---|
| Bundle code | `bundle.bundleCode` |
| Batch code | `bundle.batchCode` |
| Pieces | `bundle.piecesCount` |
| Status | `bundle.status` |
| Created date | `bundle.createdAt` |
| QR image/file | `bundle.File` |

`File` can be `null` while QR export is not ready.

## Error Handling

Common backend errors:
- duplicate source bundle;
- source bundle not found;
- source bundle status invalid;
- source product mismatch;
- source length mismatch;
- duplicate result length in one group;
- result length outside product master rules;
- cutting allocation invalid.

Recommended UX:
- keep scanned state if submit fails;
- show backend error message;
- allow user to refresh/re-scan invalid source bundles;
- do not auto-adjust result configs silently.

## Gotchas
- Do not send `ItemId` in create payload.
- Do not send `itemCode` in create payload.
- Do not use dropdown item for result selection.
- Do not assume `classification` from FE is accepted by backend.
- Do not assume `generatedBundles` exists for crushing-only.
- Do not assume `File` is always available.
- Do not merge `resultConfigs` again; backend already prepares UI config rows.
