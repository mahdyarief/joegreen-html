import { orders, orderLogs } from "../mock/orders.js";
import { salesOrders } from "../mock/production-plannings.js";

export const isOpenSalesOrder = order => order?.status === "order_confirmed";

// Mock only: a successful BC confirmation makes the SO available to Planning and Monitor.
export function registerReleasedSalesOrder(order) {
  if (salesOrders.some(row => row.id === order.id)) return;
  salesOrders.push({
    id: order.id, orderCode: order.bcSalesOrderNo, customerPoNumber: order.customerPoNumber,
    deliveryStartDate: order.deliveryStartDate, deliveryEndDate: order.deliveryEndDate,
    status: order.status, Project: order.Project,
    lines: order.Items.filter(row => row.category === "PANEL").map((row, index) => ({
      ...row, orderId: order.id, displayOrder: index + 1, qtyProductionPlanned: 0, qtyRemainingToPlan: row.quantity,
      thicknessMm: row.ProductMaster.thicknessMm, diameterMm: row.ProductMaster.diameterMm,
      minPcsPerBundle: row.ProductMaster.minPcsPerBundle, maxPcsPerBundle: row.ProductMaster.maxPcsPerBundle,
    })),
  });
}

// Mock only: apply closed Sales Orders received from BC while retaining order history.
export function syncClosedSalesOrders(documentNumbers) {
  const closed = new Set(documentNumbers.filter(Boolean));
  for (const order of salesOrders) {
    if (closed.has(order.orderCode)) order.status = "order_closed";
  }
  for (const order of orders) {
    if (!closed.has(order.bcSalesOrderNo) || order.status === "order_closed") continue;
    const createdAt = new Date().toISOString();
    orderLogs.push({
      id: crypto.randomUUID(), OrderId: order.id, fromStatus: order.status, toStatus: "order_closed",
      note: "Closed in Business Central", eventType: "ORDER_STATUS_CHANGED", createdAt,
    });
    order.status = "order_closed";
    order.updatedAt = createdAt;
  }
}
