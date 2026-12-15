import { activity, orderData } from "./staging-data.js";

// Mock only: keep tb_notification first, since compact saves reference the staging rows by index.
export const notifications = [...activity.notifications];

// Source: staging-order-volume.js orderLogs, NotifyOrderEventUseCase.ts recipients and locales/en.json.
export function addNotificationSamples() {
  addOrderHistory();
  // Mock only: staging tb_role Marketing Admin has approve_admin but no login.
  // Reuse five distinct order_sent examples for its isolated role preview.
  const UserId = "preview-019d4240-f995-71c9-8efe-62576944e76a";
  if (notifications.some(row => row.UserId === UserId)) return;
  const samples = new Map(notifications.filter(n => n.type === "ORDER_SENT").map(n => [n.RefId, n]));
  let id = Math.max(0, ...notifications.map(n => n.id));
  for (const sample of [...samples.values()].slice(-5)) {
    notifications.push({ ...sample, id: ++id, UserId, isRead: false });
  }
}

function addOrderHistory() {
  if (notifications.length !== activity.notifications.length) return;
  const orders = new Map(orderData.orders.map(order => [order.id, order]));
  const sent = activity.notifications.filter(n => n.type === "ORDER_SENT");
  const approvers = [...new Set(sent.map(n => n.UserId))];
  const staged = new Set(sent.map(n => n.RefId));
  const events = orderData.orderLogs.filter(log => log.toStatus === "order_sent" && !staged.has(String(log.OrderId)))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 24);
  let id = Math.max(0, ...notifications.map(n => n.id));
  // Mock only: first 16 examples have been read. The remaining eight exercise the five-item preview.
  events.forEach(({ OrderId, createdAt }, index) => {
    const order = orders.get(OrderId);
    if (!order) return;
    for (const UserId of approvers) {
      notifications.push({
        id: ++id, UserId, ProjectId: order.ProjectId, ref: "order", RefId: String(OrderId), type: "ORDER_SENT",
        title: "Order awaiting admin approval", message: `Order ${order.orderCode} was approved by customer and is awaiting admin approval.`,
        createdAt, updatedAt: createdAt, isRead: index < 16,
      });
    }
  });
  // NotifyOrderEventUseCase.ts sends rejections only to the creator, including the rejection note.
  const sampled = new Set(events.map(event => event.OrderId));
  for (const log of orderData.orderLogs) {
    if (log.toStatus !== "order_rejected_by_admin" || !sampled.has(log.OrderId)) continue;
    const order = orders.get(log.OrderId);
    if (!order?.CreatedByAccountId) continue;
    notifications.push({
      id: ++id, UserId: order.CreatedByAccountId, ProjectId: order.ProjectId, ref: "order", RefId: String(order.id),
      type: "ORDER_REJECTED_BY_ADMIN", title: "Order rejected by admin",
      message: `Order ${order.orderCode} was rejected by admin. Please revise.${log.note ? " Reason: " + log.note : ""}`,
      createdAt: log.createdAt, updatedAt: log.createdAt, isRead: false,
    });
  }
}
addNotificationSamples();
