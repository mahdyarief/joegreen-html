// Mock only: role opt-outs narrow the recipients in NotifyOrderEventUseCase.ts.
// Event names and copy follow NotificationTemplateHelper.ts and backend locales/en.json.
import { roles } from "../mock/roles.js";
import { accounts } from "../mock/accounts.js";
import { profileFor } from "../mock/users.js";
import { notifications } from "../mock/notifications.js";
import { auth } from "../auth.js";
import { delay, fail, nextId } from "./_util.js";

const customerApproval = "order.order.approve_customer";
const adminApproval = "order.order.approve_admin";
const ownOrder = ["order.order.create", "order.order.create_any"];
const events = [
  { type: "ORDER_CREATED", label: "New order", permission: customerApproval,
    title: "New order awaiting approval", message: code => `Order ${code} has been created and is awaiting approval.` },
  { type: "ORDER_REVISION_SUBMITTED", label: "Revision submitted", permission: customerApproval,
    title: "Order revision submitted", message: code => `Order ${code} revision has been submitted for confirmation.` },
  { type: "ORDER_SENT", label: "Admin approval", permission: adminApproval,
    title: "Order awaiting admin approval", message: code => `Order ${code} is awaiting admin approval.` },
  { type: "ORDER_REJECTED_BY_CUSTOMER", label: "Customer rejection",
    title: "Order rejected by customer", message: code => `Order ${code} was rejected by customer. Please revise.` },
  { type: "ORDER_REJECTED_BY_ADMIN", label: "Admin rejection",
    title: "Order rejected by admin", message: code => `Order ${code} was rejected by admin. Please revise.` },
];

const eligible = (role, event) => event.permission
  ? role.PermissionIds.includes(event.permission)
  : ownOrder.some(code => role.PermissionIds.includes(code));
// The initial configuration follows the backend, including on older saves and newly created roles.
const enabled = (role, event) => eligible(role, event) && !role.mutedNotifications?.includes(event.type);
const activeRoles = () => roles.filter(role => !role.deletedAt);

export function notificationSettings() {
  if (!auth.has("master_data.role.read")) return fail("Role access required");
  return delay({
    events: events.map(({ type, label }) => ({ type, label })),
    roles: activeRoles().map(role => ({
      id: role.id, name: role.name, roleType: role.roleType,
      settings: Object.fromEntries(events.map(event => [event.type, eligible(role, event) ? enabled(role, event) : null])),
    })),
  });
}

export function saveNotificationSettings(changes) {
  if (!auth.has("master_data.role.update")) return fail("Role update permission required");
  const edits = changes.map(({ id, type, checked }) => ({
    role: activeRoles().find(r => r.id === id), event: events.find(e => e.type === type), checked,
  }));
  if (edits.some(({ role, event, checked }) => !role || !event || !eligible(role, event) || typeof checked !== "boolean"))
    return fail("A role or permission changed. Reload Notification Settings and try again.");
  for (const { role, event, checked } of edits) {
    const muted = new Set(role.mutedNotifications);
    if (checked) muted.delete(event.type);
    else muted.add(event.type);
    role.mutedNotifications = [...muted];
  }
  return delay({ ok: true });
}

export function notifyOrder(order, type, note) {
  const event = events.find(e => e.type === type);
  const recipients = new Set();
  for (const role of activeRoles()) {
    if (!enabled(role, event)) continue;
    const candidates = accounts.filter(a => a.RoleId === role.id && a.status === "ACTIVE" && !a.deletedAt);
    // Mock only: also deliver to the isolated role preview when staging has no assigned login.
    const demo = profileFor(role);
    if (demo?.id.startsWith("preview-")) candidates.push({ id: demo.id, ProjectIds: demo.projectIds });
    for (const account of candidates) {
      if (!event.permission && account.id !== order.CreatedByAccountId) continue;
      if (event.permission === customerApproval && !account.ProjectIds?.some(id => String(id) === String(order.ProjectId))) continue;
      recipients.add(account.id);
    }
  }
  let id = nextId(notifications);
  for (const UserId of recipients) {
    const createdAt = new Date().toISOString();
    notifications.push({
      id: id++, UserId, ProjectId: order.ProjectId, ref: "order", RefId: String(order.id), type,
      title: event.title, message: (event.message(order.orderCode) + (note ? ` Reason: ${note}` : "")).slice(0, 400),
      createdAt, updatedAt: createdAt, isRead: false,
    });
  }
  if (typeof window !== "undefined" && recipients.has(auth.user?.id)) {
    window.dispatchEvent(new Event("notifications-changed"));
  }
}
