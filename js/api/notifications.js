import { notifications as rows } from "../mock/notifications.js";
import { delay } from "./_util.js";

const newestFirst = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

export const notifications = {
  // Unpaged: used by the header popover (foundation layout).
  list: ({ status } = {}) =>
    delay(rows.filter((n) => !status || (status === "READ" ? n.isRead : n.isRead === false)).sort(newestFirst)),
  page({ page = 1, pageSize = 10 } = {}) {
    const sorted = [...rows].sort(newestFirst);
    const start = (page - 1) * pageSize;
    return delay({ data: sorted.slice(start, start + pageSize), meta: { page, pageSize, total: sorted.length } });
  },
  unreadCount: () => delay({ count: rows.filter((n) => !n.isRead).length }),
  markRead(id) {
    const n = rows.find((x) => x.id === Number(id));
    if (n) n.isRead = true;
    return delay({ ok: true });
  },
  markAllRead() {
    rows.forEach((n) => (n.isRead = true));
    return delay({ ok: true });
  },
};
