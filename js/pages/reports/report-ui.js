import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { formatDate, todayInput } from "../../lib/format.js";
import { api } from "../../api.js";
import { bar, line, doughnut } from "../../components/charts.js";
import { dataTable } from "../../components/data-table.js";
import { searchSelect } from "../../components/search-select.js";

export const loading = () => html`<div class="skeleton h-40 w-full" role="status" aria-label="Loading report"></div>`;
export const tokens = () => ["--chart-4", "--chart-1", "--chart-3", "--chart-5", "--chart-6", "--muted-foreground"].map(token);
export const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export function reportState({ query, path, navigate }) {
  const today = new Date(), start = new Date(today); start.setDate(start.getDate() - 30);
  const range = (query.get("dateRange") ?? `${todayInput(start)},${todayInput(today)}`).split(",");
  const positive = (key, fallback, max = Number.MAX_SAFE_INTEGER) => { const n = Number(query.get(key)); return Number.isInteger(n) && n > 0 && n <= max ? n : fallback; };
  return { dateFrom: range[0], dateTo: range[1], customer: query.get("customer") ?? undefined, product: query.get("product") ?? undefined, status: query.get("status") ?? undefined, page: positive("page", 1), pageSize: positive("pageSize", 10, 100), granularity: ["weekly", "monthly"].includes(query.get("granularity")) ? query.get("granularity") : "daily", metric: query.get("metric") === "pieces" ? "pieces" : "m2",
    set(patch, { replace = false } = {}) { const q = new URLSearchParams(query); if (Object.keys(patch).some(k => !["page", "pageSize"].includes(k))) q.set("page", "1"); Object.entries(patch).forEach(([k,v]) => v ? q.set(k, String(v)) : q.delete(k)); navigate(`${path}?${q}`, { replace }); } };
}
export const segment = (name, items, selected) => html`<div class="button-group flex flex-wrap" role="group" aria-label="${name}">${items.map(([value, label]) => html`<button class="btn" data-size="sm" data-variant="${value === selected ? "primary" : "outline"}" aria-pressed="${value === selected}" data-${name === "Granularity" ? "granularity" : "metric"}="${value}">${label}</button>`)}</div>`;
export const granularities = [["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]];
export const metrics = [["m2", "M2"], ["pieces", "Pieces"]];
export const stats = items => html`<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-${items.length} gap-4">${items.map(([label, value, symbol = "chart"]) => html`<div class="card min-w-0"><section class="flex items-center gap-3"><span class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">${icon(symbol)}</span><div class="min-w-0"><p class="text-sm text-muted-foreground">${label}</p><p class="truncate text-xl font-bold" title="${value}">${value}</p></div></section></div>`)}</div>`;
export const card = (title, id, action = "") => html`<div class="card min-w-0"><header class="flex flex-wrap items-center justify-between gap-3"><h2>${title}</h2>${action}</header><section id="${id}" class="min-w-0">${loading()}</section></div>`;
export function periodLabel(period, granularity = "daily") {
  if (!period) return "-";
  const date = new Date(`${period}${period.length === 7 ? "-01" : ""}T00:00:00`);
  if (Number.isNaN(+date)) return period;
  const short = d => new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(d);
  if (granularity === "monthly") return new Intl.DateTimeFormat("en-GB", { month: "short", year: "2-digit" }).format(date);
  if (granularity === "weekly") { const end = new Date(date); end.setDate(end.getDate() + 6); return `${short(date)} - ${short(end)}`; }
  return short(date);
}
export const dateRangeLabel = (from, to) => !from && !to ? "-" : `${formatDate(from)} - ${formatDate(to)}`;
export async function filterMarkup(state, { product = false, status = false } = {}) {
  const [customers, products] = await Promise.all([api.reports.customerOptions(), product ? api.reports.productOptions({ category: "PANEL" }) : []]);
  const sourceInput = "select h-[79px] w-full min-w-0 px-[18px] pt-[43px] pb-3 text-base";
  const labelClass = "absolute left-[18px] top-3 z-1 text-lg font-bold";
  const customerSelect = (id = "customer-filter") => html`<select id="${id}" class="${id === "customer-filter" ? sourceInput : "select w-full min-w-0"}" aria-label="${id === "customer-filter" ? "Customer" : "Trend customer"}" data-report-filter="customer"><option value="">Select Customer</option>${customers.map(c => html`<option value="${c.id}" ${state.customer === String(c.id) ? "selected" : ""}>${c.name} - ${c.company}</option>`)}</select>`;
  return { customerSelect, markup: html`<div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 border-b bg-background p-4 py-6 lg:px-12"><div class="field relative"><label class="${labelClass}" for="customer-filter">Customer</label>${customerSelect()}</div>${product ? html`<div class="field relative"><label class="${labelClass}" for="product-filter">Product</label><select id="product-filter" class="${sourceInput}" data-report-filter="product"><option value="">Select Product</option>${products.map(p => html`<option value="${p.id}" ${state.product === String(p.id) ? "selected" : ""}>${p.code} - ${p.name}</option>`)}</select></div>` : ""}${status ? html`<div class="field relative"><label class="${labelClass}" for="status-filter">Order Status</label><select id="status-filter" class="${sourceInput}" data-report-filter="status"><option value="">Select Status</option>${["order_created", "order_rejected_by_customer", "order_sent", "order_rejected_by_admin", "order_confirmed", "order_cancelled", "on_delivery", "delivered"].map(s => html`<option value="${s}" ${state.status === s ? "selected" : ""}>${s.split("_").map(v => v[0].toUpperCase() + v.slice(1)).join(" ")}</option>`)}</select></div>` : ""}<fieldset class="relative min-w-0 rounded-lg border"><legend class="${labelClass}">Date Range</legend><div class="flex min-h-[79px] items-end gap-2 px-2 pt-[39px] pb-2"><input class="input h-8 min-w-0 w-full border-0 bg-transparent px-0 text-sm" id="report-from" type="date" aria-label="Start date" value="${state.dateFrom}" max="${state.dateTo}"><input class="input h-8 min-w-0 w-full border-0 bg-transparent px-0 text-sm" id="report-to" type="date" aria-label="End date" value="${state.dateTo}" min="${state.dateFrom}"></div></fieldset></div>` };
}
export function bindFilters(el, state) {
  const bindings = [];
  const bind = (target, type, listener) => { if (target) { target.addEventListener(type, listener); bindings.push(() => target.removeEventListener(type, listener)); } };
  el.querySelectorAll("[data-report-filter]").forEach(input => bind(input, "change", () => state.set({ [input.dataset.reportFilter]: input.value })));
  el.querySelectorAll('[data-report-filter="customer"], [data-report-filter="product"]').forEach(select => {
    bindings.push(searchSelect(select, { triggerClass: select.id === "trend-customer" ? "h-8" : "h-[79px] px-[18px] pt-[43px] pb-3 text-base", searchPlaceholder: select.dataset.reportFilter === "customer" ? "Search customer" : "Search product" }));
  });
  for (const id of ["report-from", "report-to"]) bind(el.querySelector(`#${id}`), "change", () => {
    const from = el.querySelector("#report-from"), to = el.querySelector("#report-to");
    if (from.value && to.value && from.value > to.value) { to.setCustomValidity("End date must be on or after start date."); to.reportValidity(); return; }
    to.setCustomValidity(""); state.set({ dateRange: from.value && to.value ? `${from.value},${to.value}` : "" });
  });
  bind(el, "click", e => { const b = e.target.closest("[data-page], [data-granularity], [data-metric]"); if (b && !b.disabled) state.set({ [b.dataset.page ? "page" : b.dataset.granularity ? "granularity" : "metric"]: b.dataset.page || b.dataset.granularity || b.dataset.metric }); });
  return () => bindings.forEach(unbind => unbind());
}
export function chartOptions(labels, values, { horizontal = false, dataLabels = true, height = 260, name = "Series", color = "--chart-1" } = {}) {
  const truncate = value => typeof value === "string" && value.length > 18 ? `${value.slice(0,18)}...` : value;
  return { chart: { height }, colors: [token(color)], series: [{ name, data: values }], xaxis: { categories: labels, labels: { rotate: 0, trim: true, formatter: truncate }, ...(horizontal ? { min: 0, max: Math.max(...values, 1) } : {}) }, yaxis: { min: 0, ...(horizontal ? { labels: { maxWidth: 150, formatter: truncate } } : { max: Math.max(...values, 1) }), decimalsInFloat: 0 }, dataLabels: { enabled: dataLabels }, legend: { show: false }, stroke: { curve: "straight", width: 2 }, markers: { size: 4 }, plotOptions: { bar: { horizontal, borderRadius: 4 } }, tooltip: { shared: true } };
}
export function renderReportTable(host, { columns, rows, meta, minWidth, onPageSizeChange, onPageChange }) {
  let sortIndex = null, direction = 1;
  function draw() {
    const sorted = [...rows];
    if (sortIndex != null) {
      const value = columns[sortIndex].sortValue;
      sorted.sort((a, b) => { const x = value(a), y = value(b); return direction * (typeof x === "number" && typeof y === "number" ? x - y : String(x ?? "").localeCompare(String(y ?? ""))); });
    }
    host.innerHTML = dataTable({ headerVariant: "plain", pagination: "simple", rows: sorted, meta, pageSizeOptions: onPageSizeChange ? [10, 20, 50, 100] : [], showQuickJumper: Boolean(onPageChange), columns: columns.map((column, i) => ({ ...column, title: column.sortValue ? html`<button type="button" class="inline-flex items-center gap-2 text-left" data-report-sort="${i}" aria-label="Sort by ${column.title}">${column.title}<span aria-hidden="true" class="text-xs text-muted-foreground">${sortIndex === i ? direction === 1 ? "▲" : "▼" : "▴▾"}</span></button>` : column.title })) });
    host.querySelector("table").classList.add(`min-w-[${minWidth}px]`);
    host.querySelectorAll("thead th").forEach((th, i) => { if (columns[i].sortValue) th.setAttribute("aria-sort", sortIndex === i ? direction === 1 ? "ascending" : "descending" : "none"); });
  }
  const onClick = e => {
    const button = e.target.closest("[data-report-sort]"); if (!button) return;
    const index = Number(button.dataset.reportSort);
    if (sortIndex !== index) { sortIndex = index; direction = 1; }
    else if (direction === 1) direction = -1;
    else { sortIndex = null; direction = 1; }
    draw();
  };
  const onChange = e => { if (e.target.closest("[data-table-page-size]")) { e.stopPropagation(); onPageSizeChange?.(Number(e.target.value)); } };
  const onKey = e => { if (e.key !== "Enter" || !e.target.closest("[data-table-go-page]")) return; const page = Number(e.target.value); if (Number.isInteger(page) && page > 0) { e.preventDefault(); onPageChange?.(Math.min(page, Math.max(1, Math.ceil(meta.total / meta.pageSize)))); } };
  host.addEventListener("click", onClick); host.addEventListener("change", onChange); host.addEventListener("keydown", onKey); draw();
  return () => { host.removeEventListener("click", onClick); host.removeEventListener("change", onChange); host.removeEventListener("keydown", onKey); };
}
export function chartManager() {
  let disposed = false;
  const mounted = new Map(), jobs = new Map(), pending = new Map();
  async function render(type, el, options) {
    if (disposed || !el) return;
    const key = el.id || el;
    const job = Symbol(); jobs.set(key, job);
    const task = (pending.get(key) ?? Promise.resolve()).then(async () => {
      if (disposed || jobs.get(key) !== job) return;
      mounted.get(key)?.(); mounted.delete(key);
      try { const destroy = await ({ bar, line, doughnut })[type](el, options); if (disposed || jobs.get(key) !== job) destroy(); else mounted.set(key, destroy); }
      catch (err) { if (!disposed && jobs.get(key) === job) { el.innerHTML = html`<p class="text-muted-foreground">Unable to load chart</p>`; toast("error", "Unable to Load Report", err.message); } }
    });
    pending.set(key, task);
    await task;
    if (pending.get(key) === task) pending.delete(key);
  }
  return { render, destroy() { disposed = true; mounted.forEach(d => d()); mounted.clear(); jobs.clear(); pending.clear(); } };
}
