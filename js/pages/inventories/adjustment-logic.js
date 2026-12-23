export const ADJUSTMENT_ALLOCATION_ERROR = "Result lengths cannot be allocated from the selected source panels";
export function normalizeResultRows(results = []) {
  const rows = new Map();
  results.forEach(result => {
    if (!(result.lengthMm > 0)) return;
    const bundles = (result.bundles ?? []).filter(b => b.qty > 0 && b.piecesCount > 0).map(b => ({ qty: b.qty, piecesCount: b.piecesCount }));
    if (!bundles.length) return;
    if (!rows.has(result.lengthMm)) rows.set(result.lengthMm, { lengthMm: result.lengthMm, bundles: [] });
    rows.get(result.lengthMm).bundles.push(...bundles);
  });
  return [...rows.values()];
}
export function calculateAdjustmentGroupPreview(sourceLengthMm, sourceBundles, results = []) {
  const sourceTotalPieces = sourceBundles.reduce((sum, b) => sum + (b.piecesCount ?? 0), 0);
  const sourceTotalLengthMm = sourceLengthMm * sourceTotalPieces;
  const resultTotalPieces = results.reduce((sum, r) => sum + (r.bundles ?? []).reduce((a, b) => a + (b.qty ?? 0) * (b.piecesCount ?? 0), 0), 0);
  const resultUsedLengthMm = results.reduce((sum, r) => sum + r.lengthMm * (r.bundles ?? []).reduce((a, b) => a + (b.qty ?? 0) * (b.piecesCount ?? 0), 0), 0);
  return { sourceTotalPieces, sourceTotalLengthMm, resultTotalPieces, resultUsedLengthMm, offcutLengthMm: sourceTotalLengthMm - resultUsedLengthMm };
}
export function canAllocateResultLengthsToSourcePanels(sourceLengthMm, sourcePiecesCount, results = []) {
  const resultPieceLengths = results.flatMap(result => result.lengthMm > 0 ? (result.bundles ?? []).flatMap(b => Array.from({ length: Math.max(0, (b.qty ?? 0) * (b.piecesCount ?? 0)) }, () => result.lengthMm)) : []).sort((a, b) => b - a);
  if (resultPieceLengths.length === 0) return true;
  if (sourceLengthMm <= 0 || sourcePiecesCount <= 0) return false;
  if (resultPieceLengths.some(lengthMm => lengthMm > sourceLengthMm)) return false;
  if (resultPieceLengths.reduce((sum, lengthMm) => sum + lengthMm, 0) > sourceLengthMm * sourcePiecesCount) return false;
  const remainingSourceLengths = Array.from({ length: sourcePiecesCount }, () => sourceLengthMm);
  const placeResultPiece = pieceIndex => {
    if (pieceIndex >= resultPieceLengths.length) return true;
    const resultLengthMm = resultPieceLengths[pieceIndex], attemptedRemainingLengths = new Set();
    for (let sourceIndex = 0; sourceIndex < remainingSourceLengths.length; sourceIndex += 1) {
      const remainingLength = remainingSourceLengths[sourceIndex];
      if (remainingLength < resultLengthMm || attemptedRemainingLengths.has(remainingLength)) continue;
      attemptedRemainingLengths.add(remainingLength); remainingSourceLengths[sourceIndex] -= resultLengthMm;
      if (placeResultPiece(pieceIndex + 1)) return true;
      remainingSourceLengths[sourceIndex] += resultLengthMm;
      if (remainingLength === sourceLengthMm) break;
    }
    return false;
  };
  return placeResultPiece(0);
}
// Mobile rule (app/adjustment/create.tsx rowWarnings): red blocks Save, amber is a product-length warning only.
export function adjustmentRowWarnings(group, result, index) {
  const product = group.ProductMaster ?? {};
  const messages = [];
  if (result.lengthMm > group.sourceLengthMm) messages.push({ tone: "error", text: `Result length cannot exceed source length (${group.sourceLengthMm} mm)` });
  else if (result.lengthMm > 0 && product.minLengthMm && (result.lengthMm < product.minLengthMm || (product.lengthStepMm && result.lengthMm % product.lengthStepMm))) {
    messages.push({ tone: "warning", text: `Invalid length for this product, ${product.minLengthMm} - ${product.maxLengthMm ?? "?"} mm, multiples of ${product.lengthStepMm}` });
  }
  const bundle = result.bundles?.[0];
  if (bundle && group.results.some((other, i) => i !== index && other.lengthMm === result.lengthMm && other.bundles?.[0]?.piecesCount === bundle.piecesCount)) {
    messages.push({ tone: "error", text: "Same length & pcs, merge into one row" });
  }
  return messages;
}
export function adjustmentGroupErrors(group) {
  if (group.results.some(r => !Number.isInteger(r.lengthMm) || r.lengthMm < 1 || r.bundles.some(b => !Number.isInteger(b.qty) || b.qty < 1 || !Number.isInteger(b.piecesCount) || b.piecesCount < 1))) {
    return ["Required"];
  }
  const errors = group.results.flatMap((r, i) => adjustmentRowWarnings(group, r, i).filter(w => w.tone === "error").map(w => w.text));
  const summary = calculateAdjustmentGroupPreview(group.sourceLengthMm, group.sourceBundles, group.results);
  if (summary.offcutLengthMm < 0) errors.push("Result length exceeds source total length");
  else if (!canAllocateResultLengthsToSourcePanels(group.sourceLengthMm, summary.sourceTotalPieces, group.results)) errors.push(ADJUSTMENT_ALLOCATION_ERROR);
  return errors;
}
export const getBundleGroupKey = b => `${b.ProductMaster.id}__${b.Item.id}__${b.Item.lengthMm}`;
export function getScannedBundleGroups(bundles) {
  const groups = new Map();
  bundles.forEach(b => { const key = getBundleGroupKey(b); if (!groups.has(key)) groups.set(key, { key, ProductMasterId: b.ProductMaster.id, sourceItemId: b.Item.id, sourceItemCode: b.Item.itemCode, sourceLengthMm: b.Item.lengthMm, productName: b.ProductMaster.name, displaySpecification: b.ProductMaster.displaySpecification, ProductMaster: b.ProductMaster, sourceBundles: [], results: [] }); groups.get(key).sourceBundles.push(b); });
  return [...groups.values()];
}
