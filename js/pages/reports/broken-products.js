import { html, toast } from "../../lib/dom.js";
import { formatDate } from "../../lib/format.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { dataTable } from "../../components/data-table.js";
import { statusBadge } from "../../components/status-badge.js";
import { replacementClaimReasonOptions } from "../orders/replacement-claim-reasons.js";
import { readFilters, writeFilters, isDateOnly, trendLabel, REASON_COLORS, STATUS_META, errorMessage } from "./broken-products-logic.js";
import { stats, loading, chartManager, token } from "./report-ui.js";

let previousDetails = null;
export default async function ComplaintReport(el, { query, path, navigate }) {
  document.title = "Customer Complaint / Panel Replacement Report | JOE Green";
  const f = readFilters(query), reasons = replacementClaimReasonOptions[f.category], panel = f.category === "PANEL", charts = chartManager();
  let disposed = false, summary, trend;
  const set = (changes, reset = true) => navigate(`${path}?${writeFilters(query, changes, reset)}`, { replace: true });
  const reasonButtons = html`<div class="flex flex-wrap gap-2 mb-4" role="group" aria-label="Complaint type">${[{ value: "", label: "All types" }, ...reasons].map(o => html`<button class="btn h-9 text-sm" data-variant="${(f.reasonCode ?? "") === o.value ? "primary" : "outline"}" aria-pressed="${(f.reasonCode ?? "") === o.value}" data-reason="${o.value}">${o.label}</button>`)}</div>`;
  el.innerHTML = html`${pageTitle({ title: "Customer Complaint / Panel Replacement Report", description: "Analyze complaint trends and replacement resolution metrics" })}<div class="flex flex-wrap items-end gap-3 p-4 border-b lg:px-6"><div class="field min-w-0 w-full sm:w-52 xl:w-56"><label class="label" for="complaint-category">Product</label><select class="select h-9 text-sm" id="complaint-category"><option value="PANEL" ${panel ? "selected" : ""}>Panel</option><option value="ACCESSORY" ${panel ? "" : "selected"}>Accessories</option></select></div><fieldset class="field min-w-0 w-full sm:w-72" ${f.validationError ? "data-invalid" : ""}><legend class="mb-2 font-medium text-sm">Date Range</legend><div class="grid grid-cols-2 gap-2"><input class="input h-9 min-w-0 w-full text-sm" type="date" id="complaint-date-range" aria-label="Start date" min="1001-01-01" max="9998-12-31" value="${isDateOnly(f.dateFrom) ? f.dateFrom : ""}"><input class="input h-9 min-w-0 w-full text-sm" type="date" id="complaint-date-to" aria-label="End date" min="1001-01-01" max="9998-12-31" value="${isDateOnly(f.dateTo) ? f.dateTo : ""}"></div>${f.validationError ? html`<p role="alert">${f.validationError}</p>` : ""}</fieldset></div><div id="report-body" class="min-w-0 p-4 py-6 lg:px-6"></div>`;
  el.querySelector("#complaint-category").onchange = e => set({ category: e.target.value, reasonCode: undefined });
  for (const id of ["complaint-date-range", "complaint-date-to"]) el.querySelector(`#${id}`).onchange = () => {
    const from = el.querySelector("#complaint-date-range").value, to = el.querySelector("#complaint-date-to").value;
    if (!from || !to) { const defaults = readFilters(new URLSearchParams()); set({ dateFrom: defaults.dateFrom, dateTo: defaults.dateTo }); }
    else set({ dateFrom: from, dateTo: to });
  };
  const body = el.querySelector("#report-body");
  if (f.validationError) { body.innerHTML = html`<div class="alert"><h2>Invalid date range</h2><p>${f.validationError}</p></div>`; return; }
  const detailKey = [f.dateFrom, f.dateTo, f.category, f.reasonCode, f.timezone].join("|");
  body.innerHTML = html`<div class="flex flex-col gap-6 min-w-0"><div id="complaint-summary">${loading()}</div><div class="grid grid-cols-1 xl:grid-cols-2 gap-6 min-w-0"><div class="card min-w-0"><header class="flex flex-wrap items-center justify-between gap-3"><h2>Complaint Trend</h2><div class="button-group flex flex-wrap" role="group" aria-label="Complaint trend grouping">${["daily", "weekly", "monthly"].map(v => html`<button class="btn h-9 text-sm" data-variant="${f.granularity === v ? "primary" : "outline"}" aria-pressed="${f.granularity === v}" data-group="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`)}</div></header><section id="complaint-trend">${loading()}</section></div><div class="card min-w-0"><header><h2>${panel ? "Causes to Revise" : "Distribution by Complaints"}</h2></header><section id="complaint-reasons">${loading()}</section></div><div class="card min-w-0"><header><h2>Distribution by Claim Status</h2></header><section id="complaint-status">${loading()}</section></div><div class="card min-w-0"><header><h2>Product Listing by Type of Complaint</h2></header><section>${reasonButtons}<div id="complaint-ranking">${loading()}</div></section></div></div><div class="flex flex-wrap items-center justify-between gap-3"><h2 class="text-lg font-semibold">Detailed Reports</h2><p class="text-sm text-muted-foreground">${reasons.find(o => o.value === f.reasonCode)?.label ?? "All complaint types"} - ${panel ? "Panel" : "Accessories"}</p></div><div id="complaint-details" class="min-w-0">${previousDetails?.key === detailKey ? html`<div class="relative">${previousDetails.markup}<div role="status" aria-label="Updating report" class="absolute inset-0 bg-background/60 flex items-center justify-center animate-pulse">Updating report...</div></div>` : loading()}</div></div>`;
  const zero = { totalComplaints: 0, statusCounts: { underReview: 0, approved: 0, rejected: 0, cancelled: 0 }, reasonDistribution: [] };
  // First load waits for all four sections. Page-only fetches keep the prior
  // details visible beneath their updating overlay.
  let firstLoading;
  const content = body.firstElementChild;
  if (previousDetails?.key !== detailKey) {
    content.hidden = true;
    firstLoading = document.createElement("div");
    firstLoading.className = "min-h-80 flex items-center justify-center text-muted-foreground animate-pulse";
    firstLoading.setAttribute("role", "status");
    firstLoading.setAttribute("aria-label", "Loading customer complaint report");
    firstLoading.textContent = "Loading customer complaint report...";
    body.prepend(firstLoading);
  }
  function summaryTiles(data) { return stats([["Total Complaints", data.totalComplaints.toLocaleString(), "alert"], ["Approved Claims", data.statusCounts.approved.toLocaleString(), "check"], ["Rejected Claims", data.statusCounts.rejected.toLocaleString(), "alert"], ["Under Review", data.statusCounts.underReview.toLocaleString(), "clock"], ["Cancelled Claims", data.statusCounts.cancelled.toLocaleString(), "alert"]]); }
  function drawSummary() {
    if (!summary || disposed) return;
    const colors = REASON_COLORS.map(token), total = summary.totalComplaints;
    el.querySelector("#complaint-reasons").innerHTML = html`<div class="flex flex-col sm:flex-row items-center gap-4"><div id="reason-pie" class="w-full max-w-56 min-w-0" aria-label="Complaint reasons: ${total} cases"></div><ul class="flex-1 flex flex-col gap-3 w-full">${summary.reasonDistribution.map((r, i) => html`<li class="flex items-center gap-2 text-sm"><span class="size-2.5 rounded-full shrink-0" style="background:${colors[i % colors.length]}"></span><span class="flex-1">${r.label}</span><span>${r.percentage.toLocaleString(undefined, { maximumFractionDigits: 2 })}%</span></li>`)}</ul></div>`;
    charts.render("doughnut", el.querySelector("#reason-pie"), { chart: { height: 220 }, series: total ? summary.reasonDistribution.map(r => r.count) : [1], labels: total ? summary.reasonDistribution.map(r => r.label) : ["No complaints"], colors: total ? colors : [token("--muted")], legend: { show: false }, tooltip: { enabled: total > 0 }, dataLabels: { enabled: false }, stroke: { width: 0 }, plotOptions: { pie: { donut: { size: "70%", labels: { show: true, total: { show: true, showAlways: true, label: "cases", formatter: () => String(total) } } } } } });
    const max = Math.max(1, ...Object.values(summary.statusCounts));
    el.querySelector("#complaint-status").innerHTML = html`<div class="flex flex-col gap-5">${STATUS_META.map(s => html`<div class="grid grid-cols-[105px_1fr_auto] items-center gap-3 text-sm"><span>${s.label}</span><div role="meter" aria-label="${s.label}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${summary.statusCounts[s.key]}" class="h-3 bg-muted rounded-full overflow-hidden"><div class="h-full rounded-full" style="width:${summary.statusCounts[s.key] / max * 100}%;background:${token(s.color)}"></div></div><span>${summary.statusCounts[s.key].toLocaleString()}</span></div>`)}</div>`;
  }
  function drawTrend() {
    if (!trend || disposed) return;
    const target = el.querySelector("#complaint-trend");
    if (!trend.some(r => r.complaintsReceived > 0)) { target.innerHTML = html`<div class="empty py-10 text-center text-muted-foreground">No complaints recorded for this period.</div>`; return; }
    target.innerHTML = html`<div id="complaint-line" class="min-w-0"></div><div class="flex flex-wrap justify-center gap-4 mt-3 text-xs"><span class="flex items-center gap-2"><i class="size-2 rounded-full bg-destructive"></i>Complaints received</span><span class="flex items-center gap-2"><i class="size-2 rounded-full bg-chart-1"></i>Approved replacement claims</span></div>`;
    charts.render("line", el.querySelector("#complaint-line"), { chart: { height: 250 }, series: [{ name: "Complaints received", data: trend.map(r => r.complaintsReceived) }, { name: "Approved replacement claims", data: trend.map(r => r.approvedReplacementClaims) }], colors: [token("--destructive"), token("--chart-1")], dataLabels: { enabled: false }, legend: { show: false }, stroke: { width: 2, curve: "straight" }, markers: { size: trend.length > 45 ? 0 : 3 }, xaxis: { categories: trend.map(r => trendLabel(r.period, f.granularity)), tickAmount: 7, labels: { rotate: 0 } }, yaxis: { min: 0, max: Math.max(1, ...trend.flatMap(r => [r.complaintsReceived, r.approvedReplacementClaims])), forceNiceScale: true, decimalsInFloat: 0 }, tooltip: { shared: true } });
  }
  const renderers = {
    summary(data) { summary = data; el.querySelector("#complaint-summary").innerHTML = summaryTiles(data); drawSummary(); },
    trend(data) { trend = data; drawTrend(); },
    ranking(data) {
      el.querySelector("#complaint-ranking").innerHTML = html`<div class="grid grid-cols-[1fr_auto] gap-3 text-xs font-semibold border-b pb-3"><span>PRODUCT</span><span>${panel ? "AFFECTED PIECES" : "AFFECTED QUANTITY"}</span></div><div class="max-h-[440px] overflow-y-auto">${data.length ? data.map(r => html`<div class="flex items-center gap-3 py-4 border-b"><span class="flex size-7 shrink-0 rounded-full items-center justify-center text-sm" style="background:${token(REASON_COLORS[(r.rank - 1) % REASON_COLORS.length])}">${r.rank}</span><div class="min-w-0 flex-1"><p class="font-medium break-words">${r.productName}</p><p class="text-xs text-muted-foreground">${r.productCode ?? "-"}</p></div><div class="text-right"><p class="font-bold">${r.totalQuantity.toLocaleString()}</p><p class="text-xs text-muted-foreground">${panel ? "pcs" : r.uom ?? "-"} - ${r.complaintCount} ${r.complaintCount === 1 ? "complaint" : "complaints"}</p></div></div>`) : html`<p class="py-10 text-center text-muted-foreground">No product recorded for this complaint type.</p>`}</div>`;
    },
    details(data) {
      const markup = dataTable({ headerVariant: "plain", pagination: "simple", showQuickJumper: true, rows: data.records, meta: { page: data.page, pageSize: 10, total: data.count }, empty: "No complaints recorded for these filters.", columns: [
        { title: "DATE", render: r => formatDate(r.createdAt) }, { title: "CUSTOMER / PROJECT", render: r => html`${r.customerCompany ?? "-"}<p class="text-xs text-muted-foreground">${r.projectName ?? "-"}</p>` },
        { title: "ORDER ID", render: r => html`<strong class="text-primary break-all">${r.orderCode}</strong>` }, { title: "REPLACEMENT ID", render: r => html`<span data-tour="complaint-${r.replacementClaimId}">${r.replacementCode ?? "-"}</span>` }, { title: "PRODUCT", render: r => html`${r.productName}<p class="text-xs text-muted-foreground">${r.productCode ?? "-"}</p>` },
        { title: panel ? "CAUSE" : "COMPLAINT", render: r => html`<span class="badge" data-variant="outline" style="border-color:${token(REASON_COLORS[Math.max(0, reasons.findIndex(o => o.value === r.reasonCode)) % REASON_COLORS.length])}">${r.reasonLabel}</span>` }, { title: panel ? "PCS" : "QTY / UOM", className: "text-right", render: r => panel ? r.quantity.toLocaleString() : `${r.quantity.toLocaleString()} ${r.uom ?? "-"}` }, { title: "STATUS", render: r => statusBadge(r.status) },
      ] });
      previousDetails = { key: detailKey, markup };
      el.querySelector("#complaint-details").innerHTML = markup; el.querySelector("#complaint-details table").classList.add("min-w-[1625px]", "table-fixed");
    },
  };
  const apis = { summary: () => api.reports.complaintSummary(f), trend: () => api.reports.complaintTrend(f), ranking: () => api.reports.complaintTopProducts(f), details: () => api.reports.complaintDetails(f) };
  const targets = { summary: "complaint-summary", trend: "complaint-trend", ranking: "complaint-ranking", details: "complaint-details" };
  async function load(section, retry = false) {
    if (retry) el.querySelector(`#${targets[section]}`).innerHTML = loading();
    try { const data = await apis[section](); if (!disposed) renderers[section](data); }
    catch (err) {
      if (disposed) return;
      const error = html`<div class="alert" data-variant="destructive"><p>${errorMessage(err)}</p>${section === "summary" ? html`<p>Summary data is unavailable. The zeros above are placeholders, not calculated totals.</p>` : ""}<button class="btn" data-variant="outline" data-size="sm" data-retry-section="${section}">Retry</button></div>`;
      el.querySelector(`#${targets[section]}`).innerHTML = section === "summary" ? html`${summaryTiles(zero)}${error}` : error;
      if (section === "summary") for (const id of ["complaint-reasons", "complaint-status"]) el.querySelector(`#${id}`).innerHTML = html`<p class="text-muted-foreground">Summary data is unavailable.</p>`;
      toast("error", "Unable to Load Report", errorMessage(err));
    }
  }
  el.addEventListener("click", e => {
    const b = e.target.closest("[data-reason], [data-group], [data-page], [data-retry-section]"); if (!b) return;
    if (b.hasAttribute("data-reason")) set({ reasonCode: b.dataset.reason || undefined });
    else if (b.dataset.group) set({ granularity: b.dataset.group }, false);
    else if (b.dataset.page) set({ page: b.dataset.page }, false);
    else load(b.dataset.retrySection, true);
  });
  const onTheme = () => { drawSummary(); drawTrend(); };
  const onPageKey = e => { if (e.key !== "Enter" || !e.target.closest?.("[data-table-go-page]")) return; const page = Number(e.target.value), max = Number(e.target.max); if (!Number.isInteger(page) || page < 1) return; e.preventDefault(); e.stopPropagation(); set({ page: String(Math.min(page, max || page)) }, false); };
  el.addEventListener("keydown", onPageKey, true);
  addEventListener("basecoat:themechange", onTheme);
  void Promise.all(Object.keys(apis).map(section => load(section))).finally(() => {
    if (!disposed) { firstLoading?.remove(); content.hidden = false; }
  });
  return () => { disposed = true; charts.destroy(); el.removeEventListener("keydown", onPageKey, true); removeEventListener("basecoat:themechange", onTheme); };
}
