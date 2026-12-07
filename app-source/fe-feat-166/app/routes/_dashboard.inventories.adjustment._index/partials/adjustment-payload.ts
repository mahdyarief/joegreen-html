export type ResultBundleField = {
  qty?: number;
  piecesCount?: number;
};

export type ResultRowField = {
  lengthMm?: number;
  bundles?: ResultBundleField[];
};

export type AdjustmentGroupField = {
  results?: ResultRowField[];
};

export type AddAdjustmentFormFields = {
  scanInput?: string;
  groups?: AdjustmentGroupField[];
};

type SourceBundleWithPieces = {
  piecesCount?: number | null;
};

type NormalizedResultRow = {
  lengthMm: number;
  bundles: { qty: number; piecesCount: number }[];
};

const getResultPieces = (result?: ResultRowField) => {
  return (result?.bundles ?? []).reduce(
    (sum, bundle) => sum + (bundle.qty ?? 0) * (bundle.piecesCount ?? 0),
    0,
  );
};

export function normalizeResultRows(
  results?: ResultRowField[],
): NormalizedResultRow[] {
  const rows: NormalizedResultRow[] = [];
  const rowsByLengthMm = new Map<number, NormalizedResultRow>();

  (results ?? []).forEach((result) => {
    if (result.lengthMm == null || result.lengthMm <= 0) return;

    const bundles = (result.bundles ?? [])
      .filter(
        (bundle) =>
          bundle.qty != null &&
          bundle.piecesCount != null &&
          bundle.qty > 0 &&
          bundle.piecesCount > 0,
      )
      .map((bundle) => ({
        qty: bundle.qty as number,
        piecesCount: bundle.piecesCount as number,
      }));

    if (bundles.length === 0) return;

    const existingRow = rowsByLengthMm.get(result.lengthMm);
    if (existingRow) {
      existingRow.bundles.push(...bundles);
      return;
    }

    const row = { lengthMm: result.lengthMm, bundles };
    rowsByLengthMm.set(result.lengthMm, row);
    rows.push(row);
  });

  return rows;
}

export function calculateAdjustmentGroupPreview(
  sourceLengthMm: number,
  sourceBundles: SourceBundleWithPieces[],
  results?: ResultRowField[],
) {
  const sourceTotalPieces = sourceBundles.reduce(
    (sum, bundle) => sum + (bundle.piecesCount ?? 0),
    0,
  );
  const sourceTotalLengthMm = sourceLengthMm * sourceTotalPieces;
  const resultUsedLengthMm = (results ?? []).reduce((sum, result) => {
    const lengthMm = result.lengthMm ?? 0;
    return sum + lengthMm * getResultPieces(result);
  }, 0);

  return {
    sourceTotalPieces,
    sourceTotalLengthMm,
    resultUsedLengthMm,
    offcutLengthMm: sourceTotalLengthMm - resultUsedLengthMm,
  };
}
