import { bundleRange } from "./bundle-rules.js";

// Mock only: the identifier issued by the simulated BC confirmation.
export const mockBcSalesOrderNo = order => `SO-${order.orderCode}`;

export function releasedSalesOrder(order) {
  return {
    id: order.id, orderCode: order.bcSalesOrderNo, sourceOrderCode: order.orderCode,
    customerPoNumber: order.customerPoNumber, deliveryStartDate: order.deliveryStartDate,
    deliveryEndDate: order.deliveryEndDate, status: order.status, Project: order.Project,
    lines: order.Items.filter(row => row.category === "PANEL").map(row => {
      const { thicknessMm, diameterMm } = row.ProductMaster ?? {};
      const qtyProductionPlanned = row.qtyProductionPlanned ?? 0;
      return { ...row, orderId: order.id, qtyProductionPlanned, qtyRemainingToPlan: Math.max(0, row.quantity - qtyProductionPlanned),
        thicknessMm, diameterMm, ...bundleRange(thicknessMm) };
    }),
  };
}

// Mock only: keep SO references complete when loading older confirmed orders. Only panel lines enter planning.
export function reconcileConfirmedOrders({ orders, salesOrders }) {
  const byOrderId = new Map(salesOrders.map(row => [row.id, row]));
  for (const order of orders) {
    if (order.status !== "order_confirmed") continue;
    const release = byOrderId.get(order.id);
    order.bcSalesOrderNo = order.bcSalesOrderNo?.trim() || release?.orderCode?.trim() || mockBcSalesOrderNo(order);
    if (release) {
      release.orderCode = order.bcSalesOrderNo;
    } else if (order.Items.some(item => item.category === "PANEL")) {
      salesOrders.push(releasedSalesOrder(order));
    }
  }
}
