import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { reportState, filterMarkup, bindFilters, stats, card, segment, metrics, chartManager, chartOptions, loading, tokens, token, renderReportTable } from "./report-ui.js";

export function buildContributionSlices(items, others, limit = 5) {
  const visible = items.slice(0, limit), hidden = items.slice(limit);
  return others || hidden.length ? [...visible, { productName: others?.productName ?? "Others", value: others ? Number(others.value ?? 0) : hidden.reduce((s, r) => s + Number(r.value ?? 0), 0), percentage: others ? Number(others.percentage ?? 0) : hidden.reduce((s, r) => s + Number(r.percentage ?? 0), 0) }] : visible;
}
const percentage = n => `${Number.isInteger(n) ? n : n.toFixed(2)}%`;
export default async function ProductContribution(el, ctx) {
  document.title = "Product Contribution | JOE Green";
  const state = reportState(ctx), charts = chartManager();
  let disposed = false, top = { items: [], others: null }, unbindFilters, unbindTable;
  el.innerHTML = html`${pageTitle({ title: "Product Contribution", description: "Identify products that contribute most to order volume." })}<div id="filters">${loading()}</div><div class="flex min-w-0 flex-col gap-6 p-4 py-6 lg:px-12"><div id="stats">${loading()}</div>${segment("Metric", metrics, state.metric)}<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">${card("Product Contribution", "contribution")}${card("Top 10 Products", "top-products")}</div><h2 class="text-lg font-semibold">Product Contribution Details</h2><div id="details" class="min-w-0">${loading()}</div></div>`;
  function draw() {
    const slices = buildContributionSlices(top.items, top.others), colors = tokens();
    el.querySelector("#contribution").innerHTML = html`<div class="flex flex-col xl:flex-row items-center gap-4"><div id="pie" class="w-full max-w-64 min-w-0" aria-label="Product contribution"></div><ul class="flex flex-col gap-3 min-w-0 flex-1 w-full">${slices.map((r, i) => html`<li class="flex gap-2 items-center min-w-0"><span class="size-2.5 shrink-0 rounded-full" style="background:${colors[i]}"></span><span class="truncate flex-1" title="${r.productName}">${r.productName || "-"}</span><span>${percentage(Number(r.percentage ?? 0))}</span></li>`)}</ul></div>`;
    charts.render("doughnut", el.querySelector("#pie"), { chart: { height: 250 }, series: slices.map(r => Number(r.percentage ?? 0)), labels: slices.map(r => r.productName || "-"), colors, dataLabels: { enabled: false }, legend: { show: false }, stroke: { width: 6, colors: [token("--card")] }, plotOptions: { pie: { donut: { size: "65%", labels: { show: true, total: { show: true, showAlways: true, label: "", formatter: () => "100%" } } } } } });
    charts.render("bar", el.querySelector("#top-products"), chartOptions(top.items.map(r => r.productName || "-"), top.items.map(r => Number(r.value)), { horizontal: true, height: 220 }));
  }
  async function load() { try {
    const [filters, summary, topRows, list] = await Promise.all([filterMarkup(state), api.reports.productContributionSummary(state), api.reports.productContributionTop({ ...state, limit: 10 }), api.reports.productContributionList(state)]);
    if (disposed) return;
    el.querySelector("#filters").innerHTML = filters.markup; unbindFilters = bindFilters(el, state);
    el.querySelector("#stats").innerHTML = stats([["Total Products Ordered", summary.totalProductsOrdered, "box"], ["Top Product by M2", summary.topProductByM2?.productName ?? "-", "chart"], ["Top Product by Pieces", summary.topProductByPieces?.productName ?? "-", "box"]]);
    top = topRows; draw();
    unbindTable = renderReportTable(el.querySelector("#details"), { rows: list.data, meta: list.meta, minWidth: 1100, onPageChange: page => state.set({ page }), onPageSizeChange: pageSize => state.set({ pageSize, page: 1 }), columns: [
      { title: "ITEM CODE", sortValue: r => r.itemCode, render: r => html`<strong class="text-primary">${r.itemCode || "-"}</strong>` }, { title: "PRODUCT NAME", sortValue: r => r.productName, render: r => r.productName }, { title: "TOTAL ORDERS", sortValue: r => Number(r.totalOrders), className: "text-center", render: r => r.totalOrders }, { title: "TOTAL M2", sortValue: r => Number(r.totalM2), className: "text-center", render: r => r.totalM2 }, { title: "TOTAL PIECES", sortValue: r => Number(r.totalPieces), className: "text-center", render: r => r.totalPieces }, { title: "% CONTRIBUTION", sortValue: r => Number(r.contributionPercentage), className: "text-center", render: r => `${Number(r.contributionPercentage ?? 0).toFixed(2)}%` },
    ] });
  } catch (err) { if (disposed) return; toast("error", "Unable to Load Report", err.message); el.querySelector("#details").innerHTML = html`<p class="text-destructive">Unable to load report.</p>`; } }
  void load();
  addEventListener("basecoat:themechange", draw);
  return () => { disposed = true; unbindFilters?.(); unbindTable?.(); charts.destroy(); removeEventListener("basecoat:themechange", draw); };
}
