import { html, toast } from "../../lib/dom.js";
import { formatDate } from "../../lib/format.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { reportState, filterMarkup, bindFilters, stats, card, segment, granularities, metrics, periodLabel, dateRangeLabel, chartManager, chartOptions, loading, renderReportTable } from "./report-ui.js";

export default async function OrderTrend(el, ctx) {
  document.title = "Order Volume & Trend | JOE Green";
  const state = reportState(ctx), charts = chartManager();
  let disposed = false, trend = [], volume = [], unbindFilters, unbindTable;
  el.innerHTML = html`${pageTitle({ title: "Order Volume & Trend", description: "Analyze order and quantity trends over time." })}<div id="filters">${loading()}</div><div class="flex min-w-0 flex-col gap-6 p-4 py-6 lg:px-12"><div id="stats">${loading()}</div><div class="grid grid-cols-1 lg:grid-cols-2 gap-6">${card("Order Trend", "order-chart", segment("Granularity", granularities, state.granularity))}${card("Volume Trend", "volume-chart", segment("Metric", metrics, state.metric))}</div><h2 class="text-lg font-semibold">Order History</h2><div id="history" class="min-w-0">${loading()}</div></div>`;
  function draw() {
    charts.render("line", el.querySelector("#order-chart"), chartOptions(trend.map(r => periodLabel(r.period, state.granularity)), trend.map(r => r.value)));
    charts.render("bar", el.querySelector("#volume-chart"), chartOptions(volume.map(r => periodLabel(r.period, state.granularity)), volume.map(r => r.value)));
  }
  async function load() { try {
    const [filters, summary, orderSeries, volumeSeries, history] = await Promise.all([filterMarkup(state, { product: true }), api.reports.orderTrendSummary(state), api.reports.orderTrendSeries(state), api.reports.volumeTrendSeries(state), api.reports.orderHistory(state)]);
    if (disposed) return;
    el.querySelector("#filters").innerHTML = filters.markup; unbindFilters = bindFilters(el, state);
    el.querySelector("#stats").innerHTML = stats([["Total Order", summary.totalOrders, "note"], ["Total M2", Number(summary.totalM2).toFixed(2), "box"], ["Total Pieces", summary.totalPieces, "box"], ["Avg Order/Day", Number(summary.avgOrdersPerDay).toFixed(2), "chart"]]);
    trend = orderSeries; volume = volumeSeries; draw();
    unbindTable = renderReportTable(el.querySelector("#history"), { rows: history.data, meta: history.meta, minWidth: 1300, onPageChange: page => state.set({ page }), onPageSizeChange: pageSize => state.set({ pageSize, page: 1 }), columns: [
      { title: "ORDER ID", sortValue: r => r.orderCode, render: r => html`<strong class="text-primary">${r.orderCode || "-"}</strong>` },
      { title: "ORDER DATE", sortValue: r => r.orderDate, render: r => formatDate(r.orderDate) }, { title: "CUSTOMER", sortValue: r => r.customer?.company ?? r.customer?.name, render: r => r.customer?.company ?? r.customer?.name ?? "-" }, { title: "PROJECT", sortValue: r => r.project?.code ?? r.project?.name, render: r => r.project?.code ?? r.project?.name ?? "-" }, { title: "PRODUCT", sortValue: r => r.products?.join(", "), render: r => r.products?.join(", ") || "-" },
      { title: "TOTAL M2", sortValue: r => Number(r.totalM2), className: "text-right", render: r => r.totalM2 }, { title: "TOTAL PIECES", sortValue: r => Number(r.totalPieces), className: "text-right", render: r => r.totalPieces }, { title: "DELIVERY DATE", sortValue: r => r.deliveryStartDate, render: r => dateRangeLabel(r.deliveryStartDate, r.deliveryEndDate) },
    ] });
  } catch (err) { if (disposed) return; toast("error", "Unable to Load Report", err.message); el.querySelector("#history").innerHTML = html`<p class="text-destructive">Unable to load report.</p>`; } }
  void load();
  addEventListener("basecoat:themechange", draw);
  return () => { disposed = true; unbindFilters?.(); unbindTable?.(); charts.destroy(); removeEventListener("basecoat:themechange", draw); };
}
