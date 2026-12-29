export function applyLaneValidation(plan, lane, salesOrders, stockBundles = []) {
  const returnedBySource = {};
  const releases = new Map();
  for (const source of lane.sources) {
    if (source.sourceType !== "SO" || !source.unscannedPcs) continue;
    const line = salesOrders.find(order => order.id === source.OrderId)?.lines.find(line => line.id === source.OrderItemId);
    const total = (releases.get(line) ?? 0) + source.unscannedPcs;
    if (!line || line.qtyProductionPlanned < total) {
      throw Object.assign(new Error("Sales Order quantities changed. Refresh the report."), { status: 409 });
    }
    releases.set(line, total);
    returnedBySource[source.id] = source.unscannedPcs;
  }
  // PM-INV-04: an unscanned original-length result QR is unused like any other. Its SO pieces go back once.
  const resultReturns = (lane.resultReturns ?? []).map(row => ({ ...row, origin: stockBundles.find(bundle => bundle.id === row.originId),
    line: salesOrders.find(order => order.id === row.OrderId)?.lines.find(line => line.id === row.OrderItemId) }));
  for (const { origin, line, pcs } of resultReturns) {
    const total = (releases.get(line) ?? 0) + pcs;
    if (!origin || !line || line.qtyProductionPlanned < total) {
      throw Object.assign(new Error("Sales Order quantities changed. Refresh the report."), { status: 409 });
    }
    releases.set(line, total);
  }
  for (const [line, returned] of releases) {
    line.qtyRemainingToPlan += returned;
    line.qtyProductionPlanned -= returned;
  }
  // Recorded on the original bundle, so the lane that planned the pieces shows them as returned.
  for (const { origin, pcs } of resultReturns) origin.adjustmentReturnedPcs = (origin.adjustmentReturnedPcs ?? 0) + pcs;
  const originIds = new Set();
  const lineIds = new Set(plan.poLines.filter(line => line.ProductionPlanningLaneId === lane.id).map(line => line.id));
  for (const bundle of plan.bundles) {
    if (!lineIds.has(bundle.ProductionPlanningPoLineId)) continue;
    originIds.add(bundle.id);
    bundle.validationLocked = true;
    if (!["IN_STOCK", "STOCK_OUT"].includes(bundle.status)) bundle.status = "INVALID";
  }
  // Results that replace this lane's bundles follow the lane: unscanned ones are void, received ones cannot be re-received.
  for (const bundle of stockBundles) {
    if (!bundle.adjustmentAllocations?.some(allocation => originIds.has(allocation.bundleId))) continue;
    bundle.validationLocked = true;
    if (bundle.status === "QR_GENERATED") bundle.status = "INVALID";
  }
  return returnedBySource;
}
