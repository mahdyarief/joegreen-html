import { buildPlanningDetail } from "../lib/production-plan-record.js";
import { availableSampleLanes, planningSampleAllocation, planningSampleSource, sampleIds, storePlanningSample } from "./staging-planning-sample.js";

// Mock only: add these released December order lines (project, line number, pieces) from the BSO-based samples.
const examples = [
  ["PP-20261202-002", "M1", [["F005/002", 1, 6], ["G016/02", 2, 6]]],
  ["PP-20261223-003", "M3", [["B018/01", 1, 12], ["H026/02", 2, 6], ["H033/01", 1, 8]]],
  ["PP-20261212-004", "M1", [["C004/04", 3, 6], ["C022/005", 1, 12], ["H041/01", 2, 6]]],
  ["PP-20261213-005", "M1", [["C042/02", 2, 6], ["E013/01", 1, 12], ["C046/01", 3, 6]]],
  ["PP-20261213-006", "M1", [["D012/07", 1, 12], ["E013/01", 2, 12]]],
  ["PP-20261203-007", "M2", [["C031/03", 3, 4], ["F005/002", 2, 6], ["G016/02", 1, 6]]],
];

export function groupSingleOrderPlans({ products }, orderData, production, yards) {
  const findProduct = id => products.find(product => product.id === id);
  const stockById = new Map(production.bundles.map(bundle => [bundle.id, bundle]));
  const moved = new Set(production.inventoryMovements.flatMap(movement => [movement.BundleId,
    ...(movement.BundleDetails ?? []).map(detail => detail.ProductionPlanningBundleId)]));
  for (const [code, yardCode, selections] of examples) {
    const plan = production.plannings.find(row => row.code === code && row.salesOrderCount === 1);
    const yard = yards.find(row => row.code === yardCode && row.status === "ACTIVE");
    if (!plan || !yard || !canReplaceSample(plan, stockById, moved)) continue;
    if (plan.sources.some(source => {
      const release = orderData.salesOrders.find(row => row.id === source.OrderId && row.status === "order_confirmed");
      const line = release?.lines.find(row => row.id === source.OrderItemId);
      return !line || findProduct(line.ProductMasterId)?.status !== "PUBLISHED"
        || (plan.status === "DRAFT" && line.qtyRemainingToPlan < source.plannedQty);
    })) continue;

    const additions = selections.flatMap(([projectCode, lineNumber, quantity]) => {
      const released = orderData.salesOrders.find(row => row.Project?.code === projectCode && row.status === "order_confirmed");
      const order = orderData.orders.find(row => row.id === released?.id && row.status === "order_confirmed");
      const line = released?.lines.find(row => row.displayOrder === lineNumber);
      const product = line && findProduct(line.ProductMasterId);
      if (!order || !line?.qtyRemainingToPlan || product?.status !== "PUBLISHED" || product.deletedAt) return [];
      return [{ order, source: planningSampleSource(released, line, Math.min(quantity, line.qtyRemainingToPlan)) }];
    });
    if (additions.length < 2) continue;

    const extraSources = additions.map(entry => entry.source);
    const sources = [...plan.sources, ...extraSources];
    const confirmedAt = additions.map(({ order }) => order.firstConfirmedAt).filter(Boolean);
    const productionDueDate = [plan.productionDueDate, ...additions.map(({ order }) => order.deliveryStartDate),
      ...confirmedAt.map(date => date.slice(0, 10))].sort().at(-1);
    const activityAt = [plan.updatedAt ?? plan.createdAt, ...confirmedAt].sort().at(-1);
    const options = availableSampleLanes(production.plannings, yard, productionDueDate, plan.shift, plan.id);
    const allocation = planningSampleAllocation(sources, options);
    if (!allocation) continue;

    // Keep the sample's order allocations and plan identity. Use a separate ID range for its replacement bundles and PO lines.
    const adjusted = buildPlanningDetail({
      id: plan.id, code, version: plan.version, status: plan.status, shift: plan.shift, productionDueDate,
      YardConfigurationId: yard.id, yardCode: yard.code, yardName: yard.name, createdAt: plan.createdAt, updatedAt: activityAt,
      ProcessedByAccount: plan.ProcessedByAccount, CreatedByAccount: plan.CreatedByAccount,
    }, { sources, ...allocation, items: production.items, findProduct,
      makeId: sampleIds(plan.sources[0].OrderId, plan.shift, 0x2000) });
    storePlanningSample(adjusted, orderData, production, { replacing: plan, additions: extraSources });
  }
}

function canReplaceSample(plan, stockById, moved) {
  const [source] = plan.sources;
  if (!source || plan.version !== 1 || plan.id !== sampleIds(source.OrderId, plan.shift)()) return false;
  // Preserve a saved sample as soon as its labels or stock have been used.
  return plan.bundles.every(bundle => {
    const live = stockById.get(bundle.id) ?? bundle;
    return !moved.has(bundle.id) && live.status === "QR_GENERATED" && !live.qrPrintedAt && !live.validationLocked && !live.hasBeenStockedIn;
  });
}
