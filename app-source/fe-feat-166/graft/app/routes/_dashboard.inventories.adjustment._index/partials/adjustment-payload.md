# app/routes/_dashboard.inventories.adjustment._index/partials/adjustment-payload.ts

- ResultBundleField · type · L1-L4 — type ResultBundleField = { qty?: number; piecesCount?: number; };
- ResultRowField · type · L6-L9 — type ResultRowField = { lengthMm?: number; bundles?: ResultBundleField[]; };
- AdjustmentGroupField · type · L11-L13 — type AdjustmentGroupField = { results?: ResultRowField[]; };
- AddAdjustmentFormFields · type · L15-L18 — type AddAdjustmentFormFields = { scanInput?: string; groups?: AdjustmentGroupField[]; };
- SourceBundleWithPieces · type · L20-L22 — type SourceBundleWithPieces = { piecesCount?: number | null; };
- NormalizedResultRow · type · L24-L27 — type NormalizedResultRow = { lengthMm: number; bundles: { qty: number; piecesCount: number }[]; };
- getResultPieces · function · L29-L34 — getResultPieces = (result?: ResultRowField)
- normalizeResultRows · function · L36-L72 — function normalizeResultRows( results?: ResultRowField[], ): NormalizedResultRow[]
- calculateAdjustmentGroupPreview · function · L74-L95 — function calculateAdjustmentGroupPreview( sourceLengthMm: number, sourceBundles: SourceBundleWithPieces[], results?: ResultRowField[], )
