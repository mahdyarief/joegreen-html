export function recordStockMovement(movements, bundle, item, direction, actor, extra = {}) {
  const qtyBefore = item.stockPcs;
  item.stockPcs += (direction === "IN" ? 1 : -1) * bundle.piecesCount;
  if (item.ProductMaster.category === "PANEL") {
    item.totalAreaM2 = Number((item.stockPcs * item.lengthMm / 1000 * item.ProductMaster.widthMm / 1000).toFixed(4));
  }
  const id = Math.max(0, ...movements.map(row => row.id)) + 1;
  const row = {
    id, movementCode: `MV-${Date.now()}-${id}`, BundleId: bundle.id, ItemId: item.id,
    movementType: direction, qty: bundle.piecesCount, qtyBefore, qtyAfter: item.stockPcs,
    refType: bundle.ProductionPlanning ? "PRODUCTION_PLANNING" : "QR_BATCH",
    refId: bundle.ProductionPlanning?.id ?? bundle.Batch?.id,
    refCode: bundle.ProductionPlanning?.code ?? bundle.Batch?.batchCode ?? bundle.bundleCode,
    createdAt: new Date().toISOString(), CreatedByAccount: actor ? { id: actor.id, fullName: actor.fullName } : null,
    ...extra,
  };
  movements.unshift(row);
  return row;
}
