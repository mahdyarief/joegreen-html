import { notifications as rows } from "../mock/notifications.js";
import { delay } from "./_util.js";

export const notifications = {
  list: () => delay(rows),
  unreadCount: () => delay({ count: rows.filter((n) => !n.isRead).length }),
  markAllRead() {
    rows.forEach((n) => (n.isRead = true));
    return delay({ ok: true });
  },
};
