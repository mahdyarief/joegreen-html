# Adjustment V2 Manual API Test Cases

Dokumen ini berisi test case manual untuk endpoint Adjustment V2 berdasarkan sample data DB development.

## Endpoint

- `POST /v1/adjustments`
- `GET /v1/adjustments`
- `GET /v1/adjustments/:id`

## Headers

```http
Authorization: Bearer <ADMIN_OR_REPACKING_TOKEN>
Content-Type: application/json
```

## Important Notes

- Source bundle hanya valid jika status `QR_GENERATED` atau `IN_STOCK`.
- Setelah `POST /v1/adjustments` sukses, semua source bundle yang dipakai akan berubah menjadi `INVALID`.
- Jangan reuse bundle yang sudah berhasil dipakai di test success lain.
- Semua bundle dalam satu group harus punya `ProductMasterId`, `ItemId`, dan `sourceLengthMm` yang sama.
- `ProductMasterId` dan `sourceLengthMm` di payload adalah guard value dari hasil scan.
- Empty `results` berarti crushing-only.
- `lengthMm` sama dengan source berarti `REPACKING`.
- `lengthMm` beda dari source berarti `RECUTTING`.

## DB Verification Queries

Set variable ini setelah `POST /v1/adjustments` sukses:

```sql
SET @adjustmentId = '<created-adjustment-id>';
```

### Summary Check

Query ini memberi ringkasan utama dalam satu result set.

```sql
SELECT 'tb_repacking' AS target, COUNT(*) AS total
FROM tb_repacking
WHERE id = @adjustmentId

UNION ALL

SELECT 'tb_repacking_group', COUNT(*)
FROM tb_repacking_group
WHERE RepackingId = @adjustmentId

UNION ALL

SELECT 'tb_repacking_source_bundle', COUNT(*)
FROM tb_repacking_source_bundle
WHERE RepackingId = @adjustmentId

UNION ALL

SELECT 'tb_repacking_result_batch', COUNT(*)
FROM tb_repacking_result_batch
WHERE RepackingId = @adjustmentId

UNION ALL

SELECT 'generated_qr_batch', COUNT(DISTINCT QrBatchId)
FROM tb_repacking_result_batch
WHERE RepackingId = @adjustmentId

UNION ALL

SELECT 'generated_qr_bundle', COUNT(*)
FROM tb_qr_bundle qb
JOIN tb_repacking_result_batch rb ON rb.QrBatchId = qb.QrBatchId
WHERE rb.RepackingId = @adjustmentId

UNION ALL

SELECT 'source_bundle_invalid', COUNT(*)
FROM tb_qr_bundle qb
JOIN tb_repacking_source_bundle sb ON sb.QrBundleId = qb.id
WHERE sb.RepackingId = @adjustmentId
  AND qb.status = 'INVALID'

UNION ALL

SELECT 'stock_movement_REPACKING', COUNT(*)
FROM tb_stock_movement
WHERE refType = 'REPACKING'
  AND refId = @adjustmentId

UNION ALL

SELECT 'stock_movement_bundle_REPACKING', COUNT(*)
FROM tb_stock_movement_bundle smb
JOIN tb_stock_movement sm ON sm.id = smb.StockMovementId
WHERE sm.refType = 'REPACKING'
  AND sm.refId = @adjustmentId;
```

### Group Summary Detail

```sql
SELECT
  rg.id AS RepackingGroupId,
  rg.groupNo,
  rg.ProductMasterId,
  rg.SourceItemId,
  rg.sourceItemCode,
  rg.sourceLengthMm,
  rg.snapItemName,
  rg.snapDisplaySpecification,
  rg.sourceTotalBundles,
  rg.sourceTotalPieces,
  rg.sourceTotalLengthMm,
  rg.resultTotalBundles,
  rg.resultTotalPieces,
  rg.resultUsedLengthMm,
  rg.offcutLengthMm
FROM tb_repacking_group rg
WHERE rg.RepackingId = @adjustmentId
ORDER BY rg.groupNo ASC;
```

### Source Bundle Snapshot Detail

```sql
SELECT
  sb.id AS rowId,
  sb.RepackingGroupId,
  sb.QrBundleId,
  sb.previousStatus,
  sb.isStockDeducted,
  sb.snapBundleCode,
  sb.snapPiecesCount,
  sb.snapBatchCode,
  qb.status AS currentBundleStatus
FROM tb_repacking_source_bundle sb
JOIN tb_qr_bundle qb ON qb.id = sb.QrBundleId
WHERE sb.RepackingId = @adjustmentId
ORDER BY sb.id ASC;
```

### Result Batch Snapshot Detail

```sql
SELECT
  rb.id AS resultBatchId,
  rb.RepackingGroupId,
  rb.ItemId,
  rb.classification,
  rb.QrBatchId,
  rb.snapItemCode,
  rb.snapLengthMm,
  rb.snapBatchCode,
  rb.snapTotalBundles,
  rb.snapTotalPieces
FROM tb_repacking_result_batch rb
WHERE rb.RepackingId = @adjustmentId
ORDER BY rb.id ASC;
```

### Generated Bundle Detail

```sql
SELECT
  qb.id AS QrBundleId,
  qb.bundleCode,
  qb.status,
  qb.piecesCount,
  qb.createdAt,
  qb.QrBatchId,
  rb.snapBatchCode,
  rb.classification,
  rb.snapItemCode,
  rb.snapLengthMm
FROM tb_qr_bundle qb
JOIN tb_repacking_result_batch rb ON rb.QrBatchId = qb.QrBatchId
WHERE rb.RepackingId = @adjustmentId
ORDER BY rb.id ASC, qb.bundleCode ASC;
```

### Stock Movement Detail

```sql
SELECT
  sm.id AS StockMovementId,
  sm.ItemId,
  sm.movementType,
  sm.qty,
  sm.qtyBefore,
  sm.qtyAfter,
  sm.refType,
  sm.refId,
  sm.refCode
FROM tb_stock_movement sm
WHERE sm.refType = 'REPACKING'
  AND sm.refId = @adjustmentId
ORDER BY sm.id ASC;
```

```sql
SELECT
  smb.id AS StockMovementBundleId,
  smb.StockMovementId,
  smb.BundleId,
  smb.piecesCount,
  qb.bundleCode
FROM tb_stock_movement_bundle smb
JOIN tb_stock_movement sm ON sm.id = smb.StockMovementId
JOIN tb_qr_bundle qb ON qb.id = smb.BundleId
WHERE sm.refType = 'REPACKING'
  AND sm.refId = @adjustmentId
ORDER BY smb.id ASC;
```

## Available Source Data

| Alias | QrBundleId | bundleCode | status | piecesCount | batchCode | itemCode | lengthMm | ProductMasterId |
|---|---|---|---|---:|---|---|---:|---|
| A1 | `019dcec0-6c04-724a-8fbe-9bc65c612729` | `PS20064146003000W45-0001` | `QR_GENERATED` | 1 | `BATCH-26040030` | `PS20064146003000W45` | 3000 | `019d6be6-2f72-731b-96b2-7c115483235d` |
| A2 | `019dcec0-6c04-724a-8fbe-9f087c1216d9` | `PS20064146003000W45-0002` | `QR_GENERATED` | 2 | `BATCH-26040030` | `PS20064146003000W45` | 3000 | `019d6be6-2f72-731b-96b2-7c115483235d` |
| A3 | `019dcec0-6c04-724a-8fbe-a04f1fed9cf8` | `PS20064146003000W45-0003` | `QR_GENERATED` | 2 | `BATCH-26040030` | `PS20064146003000W45` | 3000 | `019d6be6-2f72-731b-96b2-7c115483235d` |
| B1 | `019dbeac-4497-7709-9d2c-ba30c08df541` | `PS20064042003000N00-0001` | `IN_STOCK` | 3 | `BATCH-26040029` | `PS20064042003000N00` | 3000 | `019d6be6-2f72-731b-96b3-c6a7a662d4a8` |
| B2 | `019dbeac-4497-7709-9d2c-bd81b9973c31` | `PS20064042003000N00-0002` | `QR_GENERATED` | 3 | `BATCH-26040029` | `PS20064042003000N00` | 3000 | `019d6be6-2f72-731b-96b3-c6a7a662d4a8` |
| B3 | `019dbeac-4497-7709-9d2c-c2c19da33392` | `PS20064042003000N00-0003` | `QR_GENERATED` | 3 | `BATCH-26040029` | `PS20064042003000N00` | 3000 | `019d6be6-2f72-731b-96b3-c6a7a662d4a8` |
| B4 | `019dbeac-4497-7709-9d2c-c6dfeb5a1304` | `PS20064042003000N00-0004` | `QR_GENERATED` | 3 | `BATCH-26040029` | `PS20064042003000N00` | 3000 | `019d6be6-2f72-731b-96b3-c6a7a662d4a8` |
| B5 | `019dbeac-4497-7709-9d2c-c96dca6bf442` | `PS20064042003000N00-0005` | `QR_GENERATED` | 3 | `BATCH-26040029` | `PS20064042003000N00` | 3000 | `019d6be6-2f72-731b-96b3-c6a7a662d4a8` |
| B6 | `019dbeac-4497-7709-9d2c-cfa72faec670` | `PS20064042003000N00-0006` | `QR_GENERATED` | 10 | `BATCH-26040029` | `PS20064042003000N00` | 3000 | `019d6be6-2f72-731b-96b3-c6a7a662d4a8` |
| B7 | `019dbeac-4497-7709-9d2c-d22f9b533453` | `PS20064042003000N00-0007` | `QR_GENERATED` | 10 | `BATCH-26040029` | `PS20064042003000N00` | 3000 | `019d6be6-2f72-731b-96b3-c6a7a662d4a8` |
| C1 | `019da962-458d-719c-98b1-ddb8d4216c31` | `UC20064083002000N00-0021` | `QR_GENERATED` | 2 | `BATCH-26040026` | `UC20064083002000N00` | 2000 | `019d6be6-2f72-731b-96b3-6732eb728d7d` |
| C2 | `019da962-458d-719c-98b1-e1bc65c3d7c9` | `UC20064083002000N00-0022` | `QR_GENERATED` | 3 | `BATCH-26040026` | `UC20064083002000N00` | 2000 | `019d6be6-2f72-731b-96b3-6732eb728d7d` |
| D1 | `019da961-2ea1-751d-a3fd-86d7d1da2fb1` | `UC20064083001650N00-0002` | `IN_STOCK` | 5 | `BATCH-26040025` | `UC20064083001650N00` | 1650 | `019d6be6-2f72-731b-96b3-6732eb728d7d` |
| D2 | `019da961-2ea1-751d-a3fd-8855aa5d8f0a` | `UC20064083001650N00-0003` | `IN_STOCK` | 4 | `BATCH-26040025` | `UC20064083001650N00` | 1650 | `019d6be6-2f72-731b-96b3-6732eb728d7d` |
| D3 | `019da961-2ea1-751d-a3fd-8f52d6336140` | `UC20064083001650N00-0004` | `QR_GENERATED` | 4 | `BATCH-26040025` | `UC20064083001650N00` | 1650 | `019d6be6-2f72-731b-96b3-6732eb728d7d` |
| D4 | `019da961-2ea1-751d-a3fd-9386c22ab381` | `UC20064083001650N00-0005` | `QR_GENERATED` | 4 | `BATCH-26040025` | `UC20064083001650N00` | 1650 | `019d6be6-2f72-731b-96b3-6732eb728d7d` |

## TC-POST-001 Crushing Only

Purpose: consume scanned source bundles as crushing-only and generate no new QR batch.

Request:

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b2-7c115483235d",
      "sourceLengthMm": 3000,
      "sourceBundleIds": [
        "019dcec0-6c04-724a-8fbe-9bc65c612729",
        "019dcec0-6c04-724a-8fbe-9f087c1216d9",
        "019dcec0-6c04-724a-8fbe-a04f1fed9cf8"
      ],
      "results": []
    }
  ]
}
```

Expected response:

```json
{
  "message": "Data created successfully",
  "data": {
    "id": "<created-adjustment-id>",
    "code": "RPK-2604-0001"
  }
}
```

Expected status: `200 OK`

Expected DB/state:

- `tb_repacking` has one row with returned `id`.
- `tb_repacking_group` has one row:
  - `sourceTotalBundles = 3`
  - `sourceTotalPieces = 5`
  - `sourceTotalLengthMm = 15000`
  - `resultTotalBundles = 0`
  - `resultTotalPieces = 0`
  - `resultUsedLengthMm = 0`
  - `offcutLengthMm = 15000`
- `tb_repacking_source_bundle` has 3 rows.
- `tb_repacking_result_batch` has 0 rows.
- Source bundles A1, A2, A3 become `INVALID`.
- No `tb_stock_movement` row for this adjustment because all sources were `QR_GENERATED`.

Expected `Summary Check`:

| target | total |
|---|---:|
| `tb_repacking` | 1 |
| `tb_repacking_group` | 1 |
| `tb_repacking_source_bundle` | 3 |
| `tb_repacking_result_batch` | 0 |
| `generated_qr_batch` | 0 |
| `generated_qr_bundle` | 0 |
| `source_bundle_invalid` | 3 |
| `stock_movement_REPACKING` | 0 |
| `stock_movement_bundle_REPACKING` | 0 |

## TC-POST-002 Repacking Same Length

Purpose: create new QR bundles with the same length as source, classified as `REPACKING`.

Use B2 and B3. Total source pieces: `3 + 3 = 6`.

Request:

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b3-c6a7a662d4a8",
      "sourceLengthMm": 3000,
      "sourceBundleIds": [
        "019dbeac-4497-7709-9d2c-bd81b9973c31",
        "019dbeac-4497-7709-9d2c-c2c19da33392"
      ],
      "results": [
        {
          "lengthMm": 3000,
          "bundles": [
            { "qty": 2, "piecesCount": 3 }
          ]
        }
      ]
    }
  ]
}
```

Expected response:

```json
{
  "message": "Data created successfully",
  "data": {
    "id": "<created-adjustment-id>",
    "code": "RPK-2604-0002"
  }
}
```

Expected status: `200 OK`

Expected DB/state:

- `tb_repacking_group`:
  - `sourceTotalBundles = 2`
  - `sourceTotalPieces = 6`
  - `sourceTotalLengthMm = 18000`
  - `resultTotalBundles = 2`
  - `resultTotalPieces = 6`
  - `resultUsedLengthMm = 18000`
  - `offcutLengthMm = 0`
- `tb_repacking_result_batch` has one row:
  - `classification = REPACKING`
  - `snapLengthMm = 3000`
  - `snapTotalBundles = 2`
  - `snapTotalPieces = 6`
  - `snapItemCode = PS20064042003000N00`
- New `tb_qr_batch` is created.
- New `tb_qr_bundle` has 2 rows with `piecesCount = 3`.
- Source bundles B2 and B3 become `INVALID`.
- QR batch export job should be queued.

Expected `Summary Check`:

| target | total |
|---|---:|
| `tb_repacking` | 1 |
| `tb_repacking_group` | 1 |
| `tb_repacking_source_bundle` | 2 |
| `tb_repacking_result_batch` | 1 |
| `generated_qr_batch` | 1 |
| `generated_qr_bundle` | 2 |
| `source_bundle_invalid` | 2 |
| `stock_movement_REPACKING` | 0 |
| `stock_movement_bundle_REPACKING` | 0 |

## TC-POST-003 Repacking Same Length With Multiple Bundle Configs

Purpose: verify same output item/length can generate multiple bundle configs.

Use B4, B5, B6. Total source pieces: `3 + 3 + 10 = 16`.

Request:

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b3-c6a7a662d4a8",
      "sourceLengthMm": 3000,
      "sourceBundleIds": [
        "019dbeac-4497-7709-9d2c-c6dfeb5a1304",
        "019dbeac-4497-7709-9d2c-c96dca6bf442",
        "019dbeac-4497-7709-9d2c-cfa72faec670"
      ],
      "results": [
        {
          "lengthMm": 3000,
          "bundles": [
            { "qty": 2, "piecesCount": 3 },
            { "qty": 1, "piecesCount": 10 }
          ]
        }
      ]
    }
  ]
}
```

Expected status: `200 OK`

Expected DB/state:

- `classification = REPACKING`.
- `resultTotalBundles = 3`.
- `resultTotalPieces = 16`.
- `resultUsedLengthMm = 48000`.
- `offcutLengthMm = 0`.
- Generated bundle pieces should be `[3, 3, 10]`.
- In `GET /v1/adjustments/:id`, `resultConfigs` should contain:
  - config `qty = 2`, `piecesCount = 3`, `totalPieces = 6`
  - config `qty = 1`, `piecesCount = 10`, `totalPieces = 10`

Expected `Summary Check`:

| target | total |
|---|---:|
| `tb_repacking` | 1 |
| `tb_repacking_group` | 1 |
| `tb_repacking_source_bundle` | 3 |
| `tb_repacking_result_batch` | 1 |
| `generated_qr_batch` | 1 |
| `generated_qr_bundle` | 3 |
| `source_bundle_invalid` | 3 |
| `stock_movement_REPACKING` | 0 |
| `stock_movement_bundle_REPACKING` | 0 |

## TC-POST-004 Recutting

Purpose: create new output length from source length and classify as `RECUTTING`.

Use C1 and C2. Source length: `2000`, total source pieces: `2 + 3 = 5`, total source length: `10000`.

Request:

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b3-6732eb728d7d",
      "sourceLengthMm": 2000,
      "sourceBundleIds": [
        "019da962-458d-719c-98b1-ddb8d4216c31",
        "019da962-458d-719c-98b1-e1bc65c3d7c9"
      ],
      "results": [
        {
          "lengthMm": 1000,
          "bundles": [
            { "qty": 1, "piecesCount": 5 }
          ]
        }
      ]
    }
  ]
}
```

Expected status: `200 OK`

Expected DB/state:

- `tb_repacking_result_batch` has one row:
  - `classification = RECUTTING`
  - `snapLengthMm = 1000`
  - `snapTotalBundles = 1`
  - `snapTotalPieces = 5`
- Output item for ProductMaster `019d6be6-2f72-731b-96b3-6732eb728d7d` and length `1000` is used or created.
- `resultUsedLengthMm = 5000`.
- `offcutLengthMm = 5000`.
- Source bundles C1 and C2 become `INVALID`.

Expected `Summary Check`:

| target | total |
|---|---:|
| `tb_repacking` | 1 |
| `tb_repacking_group` | 1 |
| `tb_repacking_source_bundle` | 2 |
| `tb_repacking_result_batch` | 1 |
| `generated_qr_batch` | 1 |
| `generated_qr_bundle` | 1 |
| `source_bundle_invalid` | 2 |
| `stock_movement_REPACKING` | 0 |
| `stock_movement_bundle_REPACKING` | 0 |

## TC-POST-005 Partial Stock Deduction

Purpose: consume mixed source statuses and deduct stock only from `IN_STOCK` bundles.

Use D1, D2, D3, D4. Total source pieces: `5 + 4 + 4 + 4 = 17`.

Request:

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b3-6732eb728d7d",
      "sourceLengthMm": 1650,
      "sourceBundleIds": [
        "019da961-2ea1-751d-a3fd-86d7d1da2fb1",
        "019da961-2ea1-751d-a3fd-8855aa5d8f0a",
        "019da961-2ea1-751d-a3fd-8f52d6336140",
        "019da961-2ea1-751d-a3fd-9386c22ab381"
      ],
      "results": []
    }
  ]
}
```

Expected status: `200 OK`

Expected DB/state:

- `tb_repacking_source_bundle` has 4 rows.
- D1 and D2:
  - `previousStatus = IN_STOCK`
  - `isStockDeducted = true`
- D3 and D4:
  - `previousStatus = QR_GENERATED`
  - `isStockDeducted = false`
- One `tb_stock_movement` row:
  - `movementType = OUT`
  - `refType = REPACKING`
  - `refId = <created-adjustment-id>`
  - `qty = 9`
  - `qtyBefore` should be current item stock before adjustment
  - `qtyAfter = qtyBefore - 9`
- `tb_stock_movement_bundle` has 2 rows for D1 and D2.
- All source bundles D1, D2, D3, D4 become `INVALID`.

Expected `Summary Check`:

| target | total |
|---|---:|
| `tb_repacking` | 1 |
| `tb_repacking_group` | 1 |
| `tb_repacking_source_bundle` | 4 |
| `tb_repacking_result_batch` | 0 |
| `generated_qr_batch` | 0 |
| `generated_qr_bundle` | 0 |
| `source_bundle_invalid` | 4 |
| `stock_movement_REPACKING` | 1 |
| `stock_movement_bundle_REPACKING` | 2 |

## TC-POST-006 Duplicate Source Bundle Error

Purpose: reject duplicate source bundle in one request.

Request:

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b2-7c115483235d",
      "sourceLengthMm": 3000,
      "sourceBundleIds": [
        "019dcec0-6c04-724a-8fbe-9bc65c612729",
        "019dcec0-6c04-724a-8fbe-9bc65c612729"
      ],
      "results": []
    }
  ]
}
```

Expected status: `422 Unprocessable Entity`

Expected response:

```json
{
  "message": "Validation failed",
  "errors": [
    {
      "path": "groups.0.sourceBundleIds.1",
      "message": "Source bundle cannot be scanned more than once in one adjustment"
    }
  ]
}
```

## TC-POST-007 Product Master Guard Mismatch Error

Purpose: reject stale/manipulated UI payload where `ProductMasterId` does not match scanned bundle.

Request uses A1 but sends ProductMasterId from B group.

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b3-c6a7a662d4a8",
      "sourceLengthMm": 3000,
      "sourceBundleIds": [
        "019dcec0-6c04-724a-8fbe-9bc65c612729"
      ],
      "results": []
    }
  ]
}
```

Expected status: `400 Bad Request`

Expected response:

```json
{
  "message": "All source bundles in one adjustment group must use the same product master"
}
```

## TC-POST-008 Source Length Guard Mismatch Error

Purpose: reject stale/manipulated UI payload where `sourceLengthMm` does not match scanned bundle.

Request:

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b2-7c115483235d",
      "sourceLengthMm": 2900,
      "sourceBundleIds": [
        "019dcec0-6c04-724a-8fbe-9bc65c612729"
      ],
      "results": []
    }
  ]
}
```

Expected status: `400 Bad Request`

Expected response:

```json
{
  "message": "Source length does not match the scanned source bundle"
}
```

## TC-POST-009 Mixed Source Length In One Group Error

Purpose: reject source bundles with different source item/length in one group.

Request mixes C1 length `2000` and D3 length `1650`.

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b3-6732eb728d7d",
      "sourceLengthMm": 2000,
      "sourceBundleIds": [
        "019da962-458d-719c-98b1-ddb8d4216c31",
        "019da961-2ea1-751d-a3fd-8f52d6336140"
      ],
      "results": []
    }
  ]
}
```

Expected status: `400 Bad Request`

Expected response:

```json
{
  "message": "All source bundles in one adjustment group must use the same source item"
}
```

Note: if item ID matches but length differs, expected message is:

```json
{
  "message": "Source length does not match the scanned source bundle"
}
```

## TC-POST-010 Invalid Cutting Allocation Error

Purpose: reject output that cannot be cut from real source panels.

Use C1 only. Source length `2000`, source pieces `2`, total source length `4000`.

Request tries to produce 3 pieces of 2000 mm, total output length `6000`.

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b3-6732eb728d7d",
      "sourceLengthMm": 2000,
      "sourceBundleIds": [
        "019da962-458d-719c-98b1-ddb8d4216c31"
      ],
      "results": [
        {
          "lengthMm": 2000,
          "bundles": [
            { "qty": 3, "piecesCount": 1 }
          ]
        }
      ]
    }
  ]
}
```

Expected status: `400 Bad Request`

Expected response:

```json
{
  "message": "Result lengths cannot be allocated from the selected source panels"
}
```

## TC-POST-011 Result Length Exceeds Source Error

Purpose: reject output length larger than source length.

Use C1. Source length `2000`, result length `3000`.

Request:

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b3-6732eb728d7d",
      "sourceLengthMm": 2000,
      "sourceBundleIds": [
        "019da962-458d-719c-98b1-ddb8d4216c31"
      ],
      "results": [
        {
          "lengthMm": 3000,
          "bundles": [
            { "qty": 1, "piecesCount": 1 }
          ]
        }
      ]
    }
  ]
}
```

Expected status: `400 Bad Request`

Expected response:

```json
{
  "message": "Result length cannot be greater than source length"
}
```

## TC-POST-012 Reuse Already Consumed Bundle Error

Purpose: reject bundle that was already consumed by a previous successful adjustment.

Precondition:

- Run TC-POST-001 successfully first.
- A1, A2, A3 are now `INVALID`.

Request:

```http
POST /v1/adjustments
```

```json
{
  "groups": [
    {
      "ProductMasterId": "019d6be6-2f72-731b-96b2-7c115483235d",
      "sourceLengthMm": 3000,
      "sourceBundleIds": [
        "019dcec0-6c04-724a-8fbe-9bc65c612729"
      ],
      "results": []
    }
  ]
}
```

Expected status: `400 Bad Request`

Expected response:

```json
{
  "message": "Source bundle status must be QR_GENERATED or IN_STOCK"
}
```

## TC-GET-001 Detail Crushing Only

Precondition:

- Run TC-POST-001 and store `data.id` as `<adjustmentId>`.

Request:

```http
GET /v1/adjustments/<adjustmentId>
```

Expected status: `200 OK`

Expected response partial:

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "id": "<adjustmentId>",
    "code": "<created-code>",
    "summary": {
      "sourceBundleCount": 3,
      "resultBundleCount": 0
    },
    "groups": [
      {
        "groupNo": 1,
        "ProductMasterId": "019d6be6-2f72-731b-96b2-7c115483235d",
        "sourceItem": {
          "itemCode": "PS20064146003000W45",
          "lengthMm": 3000
        },
        "summary": {
          "sourceBundleCount": 3,
          "resultBundleCount": 0,
          "sourceTotalPieces": 5,
          "resultTotalPieces": 0,
          "sourceTotalLengthMm": 15000,
          "resultUsedLengthMm": 0,
          "offcutLengthMm": 15000
        },
        "sourceBundles": [
          {
            "bundleCode": "PS20064146003000W45-0001",
            "piecesCount": 1,
            "totalLengthMm": 3000,
            "previousStatus": "QR_GENERATED",
            "isStockDeducted": false
          }
        ],
        "resultConfigs": []
      }
    ],
    "generatedBundles": []
  }
}
```

## TC-GET-002 Detail Repacking With Multiple Configs

Precondition:

- Run TC-POST-003 and store `data.id` as `<adjustmentId>`.

Request:

```http
GET /v1/adjustments/<adjustmentId>
```

Expected status: `200 OK`

Expected response partial:

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "summary": {
      "sourceBundleCount": 3,
      "resultBundleCount": 3
    },
    "groups": [
      {
        "summary": {
          "sourceTotalPieces": 16,
          "resultTotalPieces": 16,
          "sourceTotalLengthMm": 48000,
          "resultUsedLengthMm": 48000,
          "offcutLengthMm": 0
        },
        "resultConfigs": [
          {
            "classification": "REPACKING",
            "itemCode": "PS20064042003000N00",
            "lengthMm": 3000,
            "qty": 2,
            "piecesCount": 3,
            "totalPieces": 6,
            "totalLengthMm": 18000
          },
          {
            "classification": "REPACKING",
            "itemCode": "PS20064042003000N00",
            "lengthMm": 3000,
            "qty": 1,
            "piecesCount": 10,
            "totalPieces": 10,
            "totalLengthMm": 30000
          }
        ]
      }
    ],
    "generatedBundles": [
      {
        "bundleCode": "<generated-bundle-code>",
        "batchCode": "<generated-batch-code>",
        "piecesCount": 3,
        "status": "QR_GENERATED",
        "createdAt": "2026-04-13T08:16:00.000Z",
        "File": null
      }
    ]
  }
}
```

## TC-GET-003 Detail Recutting

Precondition:

- Run TC-POST-004 and store `data.id` as `<adjustmentId>`.

Request:

```http
GET /v1/adjustments/<adjustmentId>
```

Expected status: `200 OK`

Expected response partial:

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "summary": {
      "sourceBundleCount": 2,
      "resultBundleCount": 1
    },
    "groups": [
      {
        "sourceItem": {
          "itemCode": "UC20064083002000N00",
          "lengthMm": 2000
        },
        "summary": {
          "sourceTotalPieces": 5,
          "resultTotalPieces": 5,
          "sourceTotalLengthMm": 10000,
          "resultUsedLengthMm": 5000,
          "offcutLengthMm": 5000
        },
        "resultConfigs": [
          {
            "classification": "RECUTTING",
            "lengthMm": 1000,
            "qty": 1,
            "piecesCount": 5,
            "totalPieces": 5,
            "totalLengthMm": 5000
          }
        ]
      }
    ]
  }
}
```

## TC-LIST-001 List Adjustments

Precondition:

- At least one POST success test has been run.

Request:

```http
GET /v1/adjustments?page=1&pageSize=10
```

Expected status: `200 OK`

Expected response partial:

```json
{
  "message": "Data retrieved successfully",
  "data": {
    "count": 1,
    "page": 1,
    "pageSize": 10,
    "pageNum": 1,
    "records": [
      {
        "id": "<adjustment-id>",
        "code": "<adjustment-code>",
        "createdAt": "<date-time>",
        "sourceItemCodes": ["<source-item-code>"],
        "newItemCodes": [],
        "newBatchCodes": []
      }
    ]
  }
}
```

For repacking/recutting records, `newItemCodes` and `newBatchCodes` should be non-empty.

## TC-LIST-002 Filter By Source Item Code

Request:

```http
GET /v1/adjustments?searchSourceItemCode=UC20064083&page=1&pageSize=10
```

Expected status: `200 OK`

Expected:

- All returned records contain at least one `sourceItemCodes` value starting with `UC20064083`.

## TC-LIST-003 Filter By New Item Code

Precondition:

- Run TC-POST-004 or another repacking/recutting test that generates output item code.
- Read the generated `newItemCodes[0]` from list/detail.

Request:

```http
GET /v1/adjustments?searchNewItemCode=<new-item-code-prefix>&page=1&pageSize=10
```

Expected status: `200 OK`

Expected:

- All returned records contain at least one `newItemCodes` value starting with `<new-item-code-prefix>`.
