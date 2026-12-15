import { notifications as rows } from "../mock/notifications.js";
import { notificationSettings, saveNotificationSettings } from "./order-notifications.js";
import { auth } from "../auth.js";
import { delay, paginate } from "./_util.js";

// NotificationScopeHelper.ts also restricts customer inboxes to the active project.
const mine = () => {
  const user = auth.user, project = auth.activeProjectId;
  if (!user || (user.CustomerId && project == null)) return [];
  return rows.filter(row => row.UserId === user.id && (!user.CustomerId || String(row.ProjectId) === String(project)));
};
const newestFirst = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

function list(status) {
  const read = status?.toLowerCase() === "read";
  return mine().filter(n => !status || n.isRead === read).sort(newestFirst);
}

export const notifications = {
  settings: notificationSettings, saveSettings: saveNotificationSettings,
  list: ({ status } = {}) => delay(list(status)),
  page: ({ status, ...options } = {}) => delay(paginate(list(status), options)),
  unreadCount: () => delay({ count: mine().filter((n) => !n.isRead).length }),
  markRead(id) {
    const n = mine().find((x) => String(x.id) === String(id));
    if (n) n.isRead = true;
    return delay({ ok: true });
  },
  markAllRead() {
    mine().forEach((n) => (n.isRead = true));
    return delay({ ok: true });
  },
};
