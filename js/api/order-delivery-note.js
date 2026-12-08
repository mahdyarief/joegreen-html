import { auth } from "../auth.js";
import { orders } from "../mock/orders.js";
import { plannings } from "../mock/production-plannings.js";
import { inventoryMovements } from "../mock/stock.js";
import { delay } from "./_util.js";

// Mock only: ORD-09 and INV-04 S8. Treat the selected plan's completed dispatch as one sample DO.
export async function recordSampleDelivery(orderId, planId) {
  if (auth.user?.permissionType !== "INTERNAL" || !auth.has("inventory.stock_movement.stock_out")) {
    throw new Error("Stock Out permission required.");
  }
  const order = orders.find(row => row.id === orderId && row.status === "order_confirmed" && row.bcSalesOrderNo);
  const plan = plannings.find(row => row.id === planId && row.status === "PROCESSED");
  if (!order || !plan) throw new Error("A confirmed order and a processed production plan are required.");
  if (order.sampleDelivery?.planId === planId) return delay(order.sampleDelivery);

  const sources = new Map(plan.sources.filter(source => source.sourceType === "SO" && source.OrderId === order.id)
    .map(source => [source.id, source]));
  const lines = new Map(plan.poLines.filter(line => sources.has(line.ProductionPlanningSourceId))
    .map(line => [line.id, sources.get(line.ProductionPlanningSourceId).OrderItemId]));
  const dispatched = new Map();
  for (const bundle of plan.bundles) {
    const itemId = lines.get(bundle.ProductionPlanningPoLineId);
    if (!itemId || bundle.status !== "STOCK_OUT") continue;
    const movement = inventoryMovements.find(row => row.BundleId === bundle.id && row.movementType === "OUT"
      && !row.undoOf && !row.undoneBy && !row.adjustmentDeduction);
    if (movement) dispatched.set(itemId, (dispatched.get(itemId) ?? 0) + movement.qty);
  }
  const panels = order.Items.filter(item => item.category === "PANEL");
  const completePlan = panels.every(item => [...sources.values()].filter(source => source.OrderItemId === item.id)
    .reduce((total, source) => total + source.plannedQty, 0) === item.quantity);
  if (!dispatched.size || !completePlan) throw new Error("Stock out at least one bundle from a plan covering the order's panel lines.");

  order.sampleDelivery = {
    planId, planCode: plan.code, salesOrderNo: order.bcSalesOrderNo,
    lines: panels.map(item => {
      const shippedPcs = dispatched.get(item.id) ?? 0;
      return { OrderItemId: item.id, itemCode: item.itemCode, orderedPcs: item.quantity, shippedPcs,
        shortPcs: Math.max(0, item.quantity - shippedPcs) };
    }),
  };
  return delay(order.sampleDelivery);
}
