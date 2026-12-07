# Adjustment V2 Mobile API

## Backend APIs
- `GET /v1/adjustments`
- `GET /v1/adjustments/:id`
- `POST /v1/adjustments`
- `GET /v1/qr/bundle/:code`

## Mobile Screen Mapping
- List screen:
  - use `GET /v1/adjustments`
  - title: `Adjustment`
  - subtitle: `Set recutting and crushing items`
  - search fields:
    - `Search new item code`
    - `Search source item code`
- Scan source bundle:
  - use `GET /v1/qr/bundle/:code`
  - scan QR source bundle or input bundle code manually
  - save on scan screen should only update local flow state
- Form / configuration:
  - use scanned bundle data as source truth
  - user inputs result `lengthMm`
  - user inputs bundle configs `qty` and `piecesCount`
  - submit to `POST /v1/adjustments`
- Detail screen:
  - use `GET /v1/adjustments/:id`

## Create Payload

```json
{
  "groups": [
    {
      "ProductMasterId": "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111",
      "sourceLengthMm": 2700,
      "sourceBundleIds": [
        "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601",
        "0195b2f3-0b90-7ac8-9f9d-13d6b0e54602"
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

## Create Payload Notes
- `groups` is required.
- `ProductMasterId` comes from scanned source item.
- `sourceLengthMm` comes from scanned source item.
- `sourceBundleIds` comes from scanned QR bundles.
- `results` can be empty or `null`.
- Empty `results` means crushing-only.
- Result item code is not sent by client.
- Result `ItemId` is not sent by client.
- Backend generates or reuses result item from `ProductMasterId + lengthMm`.
- Backend calculates classification.

## Classification Mapping
- `results: []` or `results: null`
  - crushing-only
  - no new QR batch is generated
- `result.lengthMm === sourceLengthMm`
  - `REPACKING`
- `result.lengthMm !== sourceLengthMm`
  - `RECUTTING`

## List Query

```http
GET /v1/adjustments?page=1&pageSize=10
GET /v1/adjustments?searchSourceItemCode=PC200641
GET /v1/adjustments?searchNewItemCode=PC200641
```

## List Response Notes
- Response shape is intentionally compatible with the existing adjustment list UI.
- Card primary identifier is adjustment/repacking `code`.
- `newItemCodes` can be empty for crushing-only.
- `newBatchCodes` can be empty for crushing-only.
- Mobile can display `-` when `newItemCodes` or `newBatchCodes` is empty.
- `sourceItemCodes` comes from group source snapshots.

## Detail Response Shape

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "id": "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601",
    "code": "RPK-2604-0001",
    "createdAt": "2026-04-13T08:15:00.000Z",
    "summary": {
      "sourceBundleCount": 2,
      "resultBundleCount": 3
    },
    "groups": [
      {
        "id": 1,
        "groupNo": 1,
        "ProductMasterId": "0195b2f3-9a00-7ac8-9f9d-13d6b0e54111",
        "sourceItem": {
          "id": "0195b2f3-9a00-7ac8-9f9d-13d6b0e54222",
          "itemCode": "PC20064146002700W60",
          "lengthMm": 2700,
          "name": "200 mm 64 dia Hollow Panel",
          "displaySpecification": "200 x 64 x 14 x 600 mm (W60)"
        },
        "summary": {
          "sourceBundleCount": 2,
          "resultBundleCount": 3,
          "sourceTotalPieces": 10,
          "resultTotalPieces": 10,
          "sourceTotalLengthMm": 27000,
          "resultUsedLengthMm": 27000,
          "offcutLengthMm": 0
        },
        "sourceBundles": [
          {
            "rowId": 1,
            "QrBundleId": "0195b2f3-0b90-7ac8-9f9d-13d6b0e54601",
            "bundleCode": "BATCH-2602001-B0001",
            "batchCode": "BATCH-2602001",
            "piecesCount": 5,
            "totalLengthMm": 13500,
            "previousStatus": "QR_GENERATED",
            "isStockDeducted": false
          }
        ],
        "resultConfigs": [
          {
            "resultBatchId": 1,
            "QrBatchId": "0195b2f3-0b90-7ac8-9f9d-13d6b0e54701",
            "batchCode": "BATCH-2602002",
            "ItemId": "0195b2f3-9a00-7ac8-9f9d-13d6b0e54222",
            "itemCode": "PC20064146002700W60",
            "lengthMm": 2700,
            "classification": "REPACKING",
            "qty": 2,
            "piecesCount": 4,
            "totalPieces": 8,
            "totalLengthMm": 21600,
            "bundles": [
              {
                "id": "0195b2f3-0b90-7ac8-9f9d-13d6b0e54801",
                "bundleCode": "PC20064146002700W60-001"
              }
            ]
          }
        ]
      }
    ],
    "generatedBundles": [
      {
        "id": "0195b2f3-0b90-7ac8-9f9d-13d6b0e54801",
        "bundleCode": "PC20064146002700W60-001",
        "QrBatchId": "0195b2f3-0b90-7ac8-9f9d-13d6b0e54701",
        "batchCode": "BATCH-2602002",
        "piecesCount": 4,
        "status": "QR_GENERATED",
        "createdAt": "2026-04-13T08:16:00.000Z",
        "File": null
      }
    ]
  }
}
```

## Detail UI Notes
- Left side uses `groups[].sourceBundles`.
- Right side uses `groups[].resultConfigs`.
- Bottom/generated QR section uses `generatedBundles`.
- Crushing-only detail has:
  - `groups[].resultConfigs = []`
  - `generatedBundles = []`
- `resultConfigs` is already grouped by bundle config.
- Mobile does not need to group generated bundles again for config cards.
- `generatedBundles[].createdAt` is the generated QR bundle creation timestamp.

## Scan Notes
- Accept only source bundle status:
  - `QR_GENERATED`
  - `IN_STOCK`
- Submit still revalidates status in backend transaction.
- Mobile should not assume a scanned bundle is still valid at submit time.
