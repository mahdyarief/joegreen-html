import { applyLaneValidation } from "../lib/production-lane-validation.js";
import { recordStockMovement } from "../lib/stock-movement-record.js";

// Mock only: tb_production_planning_lane and tb_inventory_movement_bundle illustrate printing, receiving and validating a lane.
const outcomes = [
  { code: "PP-20261202-002", scanAll: true },
  { code: "PP-20261218-008", lanes: [
    { code: "M3-01", scanAll: true },
    { code: "M3-02", scanCount: 3, validate: true },
    { code: "M3-03", scanCount: 1 },
  ] },
  { code: "PP-20261223-003" },
];

export function addProductionProgress({ plannings, items, inventoryMovements }, { orders, salesOrders }, validations) {
  const itemById = new Map(items.map(item => [item.id, item]));
  for (const outcome of outcomes) {
    const plan = plannings.find(plan => plan.code === outcome.code && plan.status === "PROCESSED");
    // Old browser saves can already contain real mock-user actions on these sample plans.
    if (!plan?.bundles.length || plan.bundles.some(bundle => bundle.status !== "QR_GENERATED" || bundle.qrPrintedAt
      || bundle.hasBeenStockedIn || bundle.validationLocked || !itemById.has(bundle.Item?.id))
      || plan.lanes.some(lane => validations.has(`${plan.id}:${lane.id}`))) continue;
    const lanes = plan.lanes.map(lane => {
      const targets = outcome.lanes?.find(row => row.code === lane.laneCode);
      const bundles = plan.bundles.filter(bundle => bundle.Lane?.id === lane.id);
      const scanned = outcome.scanAll || targets?.scanAll ? bundles : bundles.slice(0, targets?.scanCount ?? 0);
      return { ...lane, scanned, missing: bundles.slice(scanned.length), validate: targets?.validate };
    });
    const scannedItems = new Set(lanes.flatMap(lane => lane.scanned.map(bundle => bundle.Item.id)));
    if (inventoryMovements.some(row => row.refId === plan.id || (scannedItems.has(row.ItemId) && row.createdAt >= plan.productionDueDate))) continue;

    const { productionDueDate: date, ProcessedByAccount: actor } = plan;
    for (const bundle of plan.bundles) bundle.qrPrintedAt = plan.createdAt;
    for (const lane of lanes) {
      for (const bundle of lane.scanned) {
        recordStockMovement(inventoryMovements, bundle, itemById.get(bundle.Item.id), "IN", actor, {
          createdAt: `${date}T07:00:00Z`, movementCode: `MV-${bundle.bundleCode}`,
          previousBundleStatus: bundle.status, previouslyStockedIn: false,
        });
        Object.assign(bundle, { status: "IN_STOCK", hasBeenStockedIn: true });
      }
      if (!lane.validate || !lane.scanned.length || !lane.missing.length) continue;
      const lines = plan.poLines.filter(line => line.ProductionPlanningLaneId === lane.id);
      const sources = lines.map(line => ({
        ...plan.sources.find(source => source.id === line.ProductionPlanningSourceId),
        unscannedPcs: lane.missing.filter(bundle => bundle.ProductionPlanningPoLineId === line.id)
          .reduce((sum, bundle) => sum + bundle.piecesCount, 0),
      }));
      const returnedBySource = applyLaneValidation(plan, { id: lane.id, sources }, salesOrders);
      for (const source of sources.filter(source => returnedBySource[source.id] > 0)) {
        const item = orders.find(order => order.id === source.OrderId)?.Items.find(item => item.id === source.OrderItemId);
        const line = salesOrders.find(order => order.id === source.OrderId).lines.find(line => line.id === source.OrderItemId);
        if (item) item.qtyProductionPlanned = line.qtyProductionPlanned;
      }
      validations.set(`${plan.id}:${lane.id}`, {
        // PRD-09 / INV-03: unused QR from panels not produced; missing pieces go back to the Sales Order.
        note: "One planned bundle was not produced. Return the unscanned pieces to the Sales Order.",
        validatedAt: `${date}T07:15:00Z`, validatedBy: actor, returnedBySource,
      });
    }
  }
}
