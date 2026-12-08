import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { searchSelect } from "../../components/search-select.js";
import { pageTitle } from "../../components/page-title.js";
import { html } from "../../lib/dom.js";
import { controls, filters, input, select, table, loading } from "./inventory-ui.js";
import { getStockReportPeriodError, getStockReportPaginationError, typeBadge } from "./stock-logic.js";

export default async function ScanHistory(el, ctx) {
  document.title = "Scan History | JOE Green";
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(new Date());
  const all = auth.has("inventory.scan_report.read_all");
  const dateFrom = ctx.query.get("dateFrom") || today, dateTo = ctx.query.get("dateTo") || today;
  const userId = all ? ctx.query.get("userId") : null;
  el.innerHTML = html`${pageTitle({ title: "Scan History", backUrl: "/inventories/inventory-management" })}
    <div data-scan-filters></div><div class="p-4 lg:px-6" data-scan-history>${loading()}</div>`;
  const target = el.querySelector("[data-scan-history]");
  const state = controls(el, ctx);
  let destroySelect;
  try {
    const users = all ? await api.stock.scanHistoryUsers() : [];
    if (!el.isConnected) return state.cleanup;
    const query = new URLSearchParams({ dateFrom, dateTo, userId: userId ?? "" });
    el.querySelector("[data-scan-filters]").innerHTML = filters(html`
      <label class="field"><span class="label">From</span>${input(query, "dateFrom", "From", "date")}</label>
      <label class="field"><span class="label">To</span>${input(query, "dateTo", "To", "date")}</label>
      ${all ? html`<label class="field"><span class="label">User</span>
        ${select(query, "userId", "All users", users.map(user => [String(user.id), user.fullName]))}</label>` : ""}`);
    if (all) destroySelect = searchSelect(el.querySelector("select[data-query=userId]"), { label: "User", triggerClass: "h-9", debounce: 0 });
    const error = getStockReportPeriodError(dateFrom, dateTo) || getStockReportPaginationError(state.page, state.pageSize) ||
      (userId && !users.some(user => String(user.id) === userId) ? "Select a valid user." : "");
    if (error) target.innerHTML = html`<p role="alert" class="text-destructive">${error}</p>`;
    else {
      const response = await api.stock.scanHistory({ dateFrom, dateTo, timezone, userId, page: state.page, pageSize: state.pageSize });
      if (!target.isConnected) return state.cleanup;
      const format = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, dateStyle: "short", timeStyle: "short" });
      target.innerHTML = table({ rows: response.data, meta: response.meta, empty: "No scan activities found for the selected filters.", columns: [
        { title: "TIME", render: row => format.format(new Date(row.createdAt)) },
        { title: "USER", render: row => row.CreatedByAccount?.fullName ?? "—" },
        { title: "BUNDLE QR", render: row => html`<span data-tour="scan-history-bundle-${row.bundleCode}">${row.bundleCode ?? "—"}</span><p class="text-xs text-muted-foreground">${row.itemName}</p>` },
        { title: "REFERENCE", render: row => row.refCode },
        { title: "QUANTITY", className: "text-right", render: row => `${row.qty} pcs` },
        { title: "ACTIVITY", render: row => typeBadge(row.movementType) },
      ] });
    }
  } catch (error) {
    if (target.isConnected) target.innerHTML = html`<p role="alert" class="text-destructive">${error.message}</p>`;
  }
  return () => { destroySelect?.(); state.cleanup(); };
}
