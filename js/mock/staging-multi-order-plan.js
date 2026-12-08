import { buildPlanningDetail, mockPlanningCode } from "../lib/production-plan-record.js";
import { availableSampleLanes, planningSampleAllocation, planningSampleSource, sampleIds, storePlanningSample } from "./staging-planning-sample.js";

// Mock only: use the five December SOs built from bsoDeliveredLines. Each tuple is [order line, pieces to plan].
const selections = [
  ["C031/03", [[2, 24], [3, 12]]],
  ["C004/04", [[1, 30], [2, 12]]],
  ["C006/07", [[2, 16]]],
  ["C042/02", [[1, 21], [2, 12]]],
  ["C046/01", [[1, 24], [2, 5]]],
];

export function addMultiOrderPlan({ products }, orderData, production, yards) {
  const yard = yards.find(row => row.code === "M3" && row.status === "ACTIVE");
  const makeId = sampleIds(0, "DAY");
  const id = makeId();
  if (!yard || production.plannings.some(plan => plan.id === id)) return;

  const findProduct = productId => products.find(row => row.id === productId);
  const sources = [];
  const orders = [];
  for (const [projectCode, lines] of selections) {
    const salesOrder = orderData.salesOrders.find(order => order.Project?.code === projectCode && order.status === "order_confirmed");
    const order = orderData.orders.find(row => row.id === salesOrder?.id && row.status === "order_confirmed");
    if (!order) return;
    const available = lines.flatMap(([lineNumber, quantity]) => {
      const line = salesOrder.lines.find(row => row.displayOrder === lineNumber);
      const product = line && findProduct(line.ProductMasterId);
      if (!line?.qtyRemainingToPlan || product?.status !== "PUBLISHED" || product.deletedAt) return [];
      return [planningSampleSource(salesOrder, line, Math.min(quantity, line.qtyRemainingToPlan))];
    });
    if (!available.length) return;
    sources.push(...available);
    orders.push(order);
  }

  const productionDueDate = orders.map(order => order.deliveryStartDate).sort().at(-1);
  const createdAt = orders.map(order => order.firstConfirmedAt).sort().at(-1);
  const shift = "DAY";
  const options = availableSampleLanes(production.plannings, yard, productionDueDate, shift);
  const allocation = planningSampleAllocation(sources, options);
  if (!allocation) return;

  const actor = production.plannings[0]?.ProcessedByAccount ?? production.plannings[0]?.CreatedByAccount;
  const plan = buildPlanningDetail({ id, code: mockPlanningCode(createdAt, 8), version: 1, status: "PROCESSED", shift,
    productionDueDate, YardConfigurationId: yard.id, yardCode: yard.code, yardName: yard.name, createdAt,
    ProcessedByAccount: actor, CreatedByAccount: actor,
  }, { sources, ...allocation, items: production.items, findProduct, makeId });
  storePlanningSample(plan, orderData, production);
}
