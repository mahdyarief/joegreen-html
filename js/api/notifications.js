import { notifications as rows } from "../mock/notifications.js";
import { auth } from "../auth.js";
import { delay } from "./_util.js";

const mine = () => rows.filter(row => row.UserId === auth.user?.id);
const newestFirst = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);

export const notifications = {
  // Unpaged: used by the header popover (foundation layout).
  list: ({ status } = {}) =>
    delay(mine().filter((n) => !status || (status === "READ" ? n.isRead : n.isRead === false)).sort(newestFirst)),
  page({ page = 1, pageSize = 10 } = {}) {
    const sorted = mine().sort(newestFirst);
    const start = (page - 1) * pageSize;
    return delay({ data: sorted.slice(start, start + pageSize), meta: { page, pageSize, total: sorted.length } });
  },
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
