import { orders, orderLogs } from "../mock/orders.js";
import { reconcileConfirmedOrders } from "../lib/sales-order-source.js";
import { salesOrders } from "../mock/production-plannings.js";

export const isOpenSalesOrder = order => order?.status === "order_confirmed";
export const salesOrderFor = id => salesOrders.find(row => String(row.id) === String(id));

// Mock only: a successful BC confirmation makes the SO available to Planning and Monitor.
export function registerReleasedSalesOrder(order) {
  reconcileConfirmedOrders({ orders: [order], salesOrders });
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
