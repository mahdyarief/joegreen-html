import { html, toast } from "../../lib/dom.js";
import { formatDate } from "../../lib/format.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { statusBadge } from "../../components/status-badge.js";
import { reportState, filterMarkup, bindFilters, stats, card, segment, metrics, chartManager, chartOptions, loading, periodLabel, renderReportTable } from "./report-ui.js";

export default async function CustomerActivity(el, ctx) {
  document.title = "Customer Activity | JOE Green";
  const state = reportState(ctx), charts = chartManager();
  let disposed = false, metric = "m2", top = [], trend = [], unbindFilters, unbindTable, metricRequest = 0;
  el.innerHTML = html`${pageTitle({ title: "Customer Activity", description: "Analyze customer activity and identify active vs at-risk customers." })}<div id="filters">${loading()}</div><div class="flex min-w-0 flex-col gap-6 p-4 py-6 lg:px-12"><div id="stats">${loading()}</div><div class="grid grid-cols-1 lg:grid-cols-2 gap-6">${card("Top 10 Customer", "top-customers", html`<div id="top-metric">${segment("Metric", metrics, metric)}</div>`)}${card("Monthly Order Trend", "monthly-trend", html`<div id="trend-filter" class="w-56 max-w-full"></div>`)}</div><h2 class="text-lg font-semibold">Customer Activity</h2><div id="activity" class="min-w-0">${loading()}</div></div>`;
  function draw() {
    charts.render("bar", el.querySelector("#top-customers"), chartOptions(top.map(r => r.company ?? r.name ?? "-"), top.map(r => r.value), { horizontal: true, height: 220 }));
    if (state.customer) charts.render("line", el.querySelector("#monthly-trend"), chartOptions(trend.map(r => periodLabel(`${r.year}-${String(r.month).padStart(2,"0")}`, "monthly")), trend.map(r => r.value), { height: 220 }));
    else el.querySelector("#monthly-trend").innerHTML = html`<div class="empty py-10 text-center text-muted-foreground">Select customer to see trend</div>`;
  }
  // The top-chart metric belongs to this page instance, not URL state.
  const metricGroup = el.querySelector("#top-metric");
  metricGroup.addEventListener("click", async e => {
    const b = e.target.closest("[data-metric]"); if (!b) return;
    e.stopPropagation(); metric = b.dataset.metric;
    metricGroup.innerHTML = segment("Metric", metrics, metric);
    const request = ++metricRequest;
    try { const next = await api.reports.customerActivityTop({ ...state, metric, limit: 10 }); if (!disposed && request === metricRequest) { top = next; draw(); } }
    catch (err) { toast("error", "Unable to Load Report", err.message); }
  });
  async function load() { try {
    const [filters, summary, topRows, trendRows, list] = await Promise.all([filterMarkup(state, { product: true, status: true }), api.reports.customerActivitySummary(state), api.reports.customerActivityTop({ ...state, metric, limit: 10 }), state.customer ? api.reports.customerActivityTrend(state) : [], api.reports.customerActivityList(state)]);
    if (disposed) return;
    el.querySelector("#filters").innerHTML = filters.markup; el.querySelector("#trend-filter").innerHTML = filters.customerSelect("trend-customer"); unbindFilters = bindFilters(el, state);
    el.querySelector("#stats").innerHTML = stats([["Total Active Customers", summary.totalActiveCustomers, "users"], ["Top Customer by M2", summary.topCustomerByM2?.company ?? summary.topCustomerByM2?.name ?? "-", "chart"], ["Avg Orders/Customer", Number(summary.avgOrdersPerCustomer ?? 0).toFixed(2), "chart"]]);
    top = topRows; trend = trendRows; draw();
    unbindTable = renderReportTable(el.querySelector("#activity"), { rows: list.data, meta: list.meta, minWidth: 1100, onPageChange: page => state.set({ page }), onPageSizeChange: pageSize => state.set({ pageSize, page: 1 }), columns: [
      { title: "CUSTOMER NAME", sortValue: r => r.name, render: r => r.name }, { title: "COMPANY", sortValue: r => r.company, render: r => r.company }, { title: "TOTAL ORDERS", sortValue: r => Number(r.totalOrders), className: "text-right", render: r => r.totalOrders }, { title: "TOTAL M2", sortValue: r => Number(r.totalM2), className: "text-right", render: r => r.totalM2 }, { title: "TOTAL PIECES", sortValue: r => Number(r.totalPieces), className: "text-right", render: r => r.totalPieces }, { title: "LAST ORDER DATE", sortValue: r => r.lastOrderDate, render: r => formatDate(r.lastOrderDate) }, { title: "ACTIVITY STATUS", sortValue: r => r.activityStatus, render: r => r.activityStatus ? statusBadge(r.activityStatus) : "-" },
    ] });
  } catch (err) { if (disposed) return; toast("error", "Unable to Load Report", err.message); el.querySelector("#activity").innerHTML = html`<p class="text-destructive">Unable to load report.</p>`; } }
  void load();
  addEventListener("basecoat:themechange", draw);
  return () => { disposed = true; metricRequest++; unbindFilters?.(); unbindTable?.(); charts.destroy(); removeEventListener("basecoat:themechange", draw); };
}
