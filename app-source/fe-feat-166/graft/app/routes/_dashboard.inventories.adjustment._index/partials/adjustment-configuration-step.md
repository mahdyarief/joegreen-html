# app/routes/_dashboard.inventories.adjustment._index/partials/adjustment-configuration-step.tsx

- AdjustmentSourceBundleGroup · type · L20-L29 — type AdjustmentSourceBundleGroup = { key: string; ProductMasterId: string; sourceItemId: string; sourceItemCode: string; sourceLengthMm: number; productName?: string; displaySpecification?: string | null; sourceBundles: V1QrBundleCodeGet200ResponseData[]; };
- ResultBundleField · type · L31-L34 — type ResultBundleField = { qty?: number; piecesCount?: number; };
- ResultRowField · type · L36-L39 — type ResultRowField = { lengthMm?: number; bundles?: ResultBundleField[]; };
- Props · type · L41-L43 — type Props = { groups: AdjustmentSourceBundleGroup[]; };
- getResultPieces · function · L48-L53 — getResultPieces = (result?: ResultRowField)
- getResultPieceLengths · function · L55-L67 — getResultPieceLengths = (results?: ResultRowField[])
- canAllocateResultLengthsToSourcePanels · function · L69-L128 — canAllocateResultLengthsToSourcePanels = ( sourceLengthMm: number, sourcePiecesCount: number, results?: ResultRowField[], )
- placeResultPiece · function · L95-L125 — placeResultPiece = (pieceIndex: number): boolean
- getResultItemCode · function · L130-L145 — getResultItemCode = ( sourceItemCode: string, _sourceLengthMm: number, resultLengthMm?: number, )
- AdjustmentConfigurationStep · function · L147-L580 — AdjustmentConfigurationStep = ({ groups }: Props)
