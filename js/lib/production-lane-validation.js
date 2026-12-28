export function applyLaneValidation(plan, lane, salesOrders) {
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
  for (const [line, returned] of releases) {
    line.qtyRemainingToPlan += returned;
    line.qtyProductionPlanned -= returned;
  }
  const lineIds = new Set(plan.poLines.filter(line => line.ProductionPlanningLaneId === lane.id).map(line => line.id));
  for (const bundle of plan.bundles) {
    if (!lineIds.has(bundle.ProductionPlanningPoLineId)) continue;
    bundle.validationLocked = true;
    if (!["IN_STOCK", "STOCK_OUT"].includes(bundle.status)) bundle.status = "INVALID";
  }
  return returnedBySource;
}
