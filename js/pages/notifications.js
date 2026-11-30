// Mirrors fe-feat-166/app/routes/_dashboard.notifications._index/{route,notification-list}.tsx
import { html, toast } from "../lib/dom.js";
import { icon } from "../lib/icons.js";
import { api } from "../api.js";
import { pageTitle } from "../components/page-title.js";
import { paginationControls } from "../components/data-table.js";

const PAGE_SIZE = 10;

export default async function NotificationsPage(el, { query, navigate, path }) {
  document.title = "Notification | JOE Green";
  const positive = (key, fallback, max = Number.MAX_SAFE_INTEGER) => { const value = Number(query.get(key)); return Number.isInteger(value) && value > 0 && value <= max ? value : fallback; };
  const page = positive("page", 1), pageSize = positive("pageSize", PAGE_SIZE, 100);
  let disposed = false;

  el.innerHTML = html`
    ${pageTitle({ title: "Notification", description: "Track, manage, and process all orders in one place." })}
    <div class="flex flex-col gap-3 px-4 py-6 lg:px-12">
      <div id="list" class="flex flex-col gap-3" aria-busy="true">
        ${[0, 1, 2].map(() => html`<div class="skeleton h-14 w-full"></div>`)}
      </div>
      <div id="pager" class="flex justify-end"></div>
    </div>`;

  const listEl = el.querySelector("#list");
  const pagerEl = el.querySelector("#pager");

  const setPage = (p) => {
    const q = new URLSearchParams(query);
    if (p <= 1) q.delete("page");
    else q.set("page", String(p));
    navigate(`${path}${q.toString() ? `?${q}` : ""}`, { replace: true });
  };

  pagerEl.addEventListener("click", (e) => {
    if (e.target.closest("[data-notification-retry]")) return load();
    const b = e.target.closest("[data-page]");
    if (b && !b.disabled) setPage(Number(b.dataset.page));
  });
  pagerEl.addEventListener("change", e => {
    if (!e.target.closest("[data-table-page-size]")) return;
    e.stopPropagation();
    const q = new URLSearchParams(query); q.set("pageSize", e.target.value); q.delete("page");
    navigate(`${path}?${q}`);
  });

  async function load() { try {
    listEl.setAttribute("aria-busy", "true");
    const { data, meta } = await api.notifications.page({ page, pageSize });
    if (disposed) return;
    listEl.setAttribute("aria-busy", "false");
    listEl.className = "flex flex-col divide-y rounded-lg border";
    listEl.innerHTML = data.length
      ? html`${data.map(
          (n) => html`
            <div class="flex items-start gap-3 px-4 py-3 ${n.isRead ? "" : "bg-primary/10"}" data-notification="${n.id}">
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <p class="truncate text-sm font-semibold">${n.title}</p>
                  ${n.isRead ? "" : html`<span class="badge shrink-0 border-chart-4/50 bg-chart-4/10 *:text-chart-4" data-variant="outline">New</span>`}
                </div>
                <p class="mb-1 truncate text-xs text-muted-foreground">${n.message}</p>
                <p class="text-xs text-muted-foreground/80">${n.createdAt ? new Date(n.createdAt).toLocaleString() : "-"}</p>
              </div>
            </div>`,
        )}`
      : html`<p class="p-10 text-center text-muted-foreground">No notifications</p>`;

    pagerEl.innerHTML = paginationControls(meta, { showTotal: false, pageSizeOptions: [10, 20, 50, 100] });
  } catch (err) {
    if (disposed) return;
    listEl.setAttribute("aria-busy", "false");
    listEl.innerHTML = html`<div class="empty"><p>Unable to load notifications.</p></div>`;
    toast("error", "Unable to Load Notifications", err.message);
    pagerEl.innerHTML = html`<button type="button" class="btn" data-variant="outline" data-size="sm" data-notification-retry>${icon("history")}Retry</button>`;
  } }
  void load();
  return () => { disposed = true; };
}
