export function applyLaneValidation(plan, lane, salesOrders) {
  const returnedBySource = {};
  for (const source of lane.sources) {
    if (source.sourceType !== "SO") continue;
    const line = salesOrders.find(order => order.id === source.OrderId)?.lines.find(line => line.id === source.OrderItemId);
    const returned = line ? Math.min(source.unscannedPcs, line.qtyProductionPlanned) : 0;
    returnedBySource[source.id] = returned;
    if (line) {
      line.qtyRemainingToPlan += returned;
      line.qtyProductionPlanned -= returned;
    }
  }
  const lineIds = new Set(plan.poLines.filter(line => line.ProductionPlanningLaneId === lane.id).map(line => line.id));
  for (const bundle of plan.bundles) {
    if (!lineIds.has(bundle.ProductionPlanningPoLineId)) continue;
    bundle.validationLocked = true;
    if (!["IN_STOCK", "STOCK_OUT"].includes(bundle.status)) bundle.status = "INVALID";
  }
  return returnedBySource;
}
