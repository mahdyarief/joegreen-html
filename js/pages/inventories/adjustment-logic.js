export const ADJUSTMENT_ALLOCATION_ERROR = "Result lengths cannot be allocated from the selected source panels";
// Owner decision 2026-12-30 (INV-04): an Adjustment starts only from a bundle that is in stock. One rule for the
// web scan, the mobile scan and the API; "" = accepted.
export const NOT_IN_STOCK_ERROR = "This bundle is not in stock yet. Stock In it first.";
export const adjustmentSourceError = status => status === "IN_STOCK" ? ""
  : status === "QR_GENERATED" ? NOT_IN_STOCK_ERROR : "This bundle cannot be processed. Expected status: IN STOCK";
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
// PM-INV-07, amended 2026-12-30: every result length, also a repack at the source's own length, follows the product's
// range and step. Steps count from the minimum. A product without valid length settings cannot produce a result
// bundle. Same checks as the backend (validatePanelLength) and the web form (panelLengthRules).
export const LENGTH_SETTINGS_ERROR = "Product length constraints unavailable";
export const MAX_PIECES_UNAVAILABLE_ERROR = "Product PCS maximum unavailable";
export function resultLengthError(product, lengthMm) {
  const { minLengthMm: min, maxLengthMm: max, lengthStepMm: step } = product ?? {};
  if (!(lengthMm > 0)) return "";
  if (![min, max, step].every(Number.isInteger) || min <= 0 || max < min || step <= 0) return LENGTH_SETTINGS_ERROR;
  return lengthMm < min || lengthMm > max || (lengthMm - min) % step
    ? `Length must be ${min} - ${max} mm, in steps of ${step} mm from ${min} mm` : "";
}
// PM-INV-08, amended 2026-12-30: null = no limit, only when every source bundle is Extra. undefined = the product
// maximum is not known, which blocks a result bundle.
export function groupMaxPieces(sourceBundles) {
  if (sourceBundles.every(bundle => bundle.isExtraOnly)) return null;
  const limits = sourceBundles.map(bundle => bundle.maxResultPieces).filter(Number.isFinite);
  return limits.length ? Math.max(...limits) : undefined;
}
export const bundlePiecesError = (maxPieces, piecesCount) => maxPieces === null ? ""
  : !Number.isFinite(maxPieces) ? MAX_PIECES_UNAVAILABLE_ERROR
  : piecesCount > maxPieces ? `A bundle of this product holds at most ${maxPieces} pieces` : "";
// Mobile rule (app/adjustment/create.tsx rowWarnings): red blocks Save.
export function adjustmentRowWarnings(group, result, index) {
  const messages = [];
  const lengthError = resultLengthError(group.ProductMaster, result.lengthMm);
  if (result.lengthMm > group.sourceLengthMm) messages.push({ tone: "error", text: `Result length cannot exceed source length (${group.sourceLengthMm} mm)` });
  else if (lengthError) messages.push({ tone: "error", text: lengthError });
  const maxPieces = groupMaxPieces(group.sourceBundles);
  const piecesError = (result.bundles ?? []).map(row => bundlePiecesError(maxPieces, row.piecesCount)).find(Boolean);
  if (piecesError) messages.push({ tone: "error", text: piecesError });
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
