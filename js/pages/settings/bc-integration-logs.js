import { bcMappingFixLink } from "../master-data/bc-import.js";
import { emit } from "../../tour/events.js";
import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { formatDateTime } from "../../lib/format.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { dataTable } from "../../components/data-table.js";
import { statusBadge } from "../../components/status-badge.js";
import { openModal } from "../../components/modal.js";
import { loading, queryState } from "./settings-ui.js";
import { mapApiLogToUi, mapDetailRows, groupDetailRows, parseDateRange, dateRangePatch } from "./bc-integration-logs-logic.js";

const options = {
  searchField: [["ALL", "All fields"], ["RUN_ID", "Run ID"], ["SOURCE_ID", "Source ID"], ["REFERENCE_ID", "Reference ID"], ["QUEUE_JOB_ID", "Queue Job ID"], ["ERROR", "Error"]],
  status: [["ALL", "All statuses"], ["PENDING", "Pending"], ["PROCESSING", "Processing"], ["SUCCESS", "Successful"], ["PARTIAL_SUCCESS", "Partially successful"], ["FAILED", "Failed"], ["RETRY_SCHEDULED", "Retry scheduled"], ["CANCELLED", "Cancelled"], ["SKIPPED", "Skipped"], ["STALE", "Stale"]],
  direction: [["ALL", "All directions"], ["BC_TO_EORDERING", "BC to E-Ordering"], ["EORDERING_TO_BC", "E-Ordering to BC"]],
  domain: [["ALL", "All data"], ["CUSTOMER", "Customer"], ["ITEM", "Products"], ["BLANKET_SALES_ORDER", "Blanket Sales Order"], ["PRODUCTION_ORDER", "Production Order"], ["RESOURCE", "Resource Sync"], ["SO_STAGING", "Sales Order"], ["PRODUCTION_ENTRY", "Production Output"]],
  action: [["ALL", "All actions"], ["PULL", "Pull"], ["IMPORT", "Import"], ["PUSH", "Push"]],
};
const placeholders = { ALL: "Search run, source, reference, queue job, or error", RUN_ID: "Enter exact run ID", SOURCE_ID: "Search source ID prefix", REFERENCE_ID: "Search reference ID prefix", QUEUE_JOB_ID: "Search queue job ID", ERROR: "Search error code or message" };
const help = {
  ACTIVITY: "The integration activity being processed, such as pulling master data or sending an order to BC.",
  DIRECTION: "Shows whether data moves from Business Central to E-Ordering or from E-Ordering to Business Central.",
  STATUS: "Current result of the integration activity.\nPending: Waiting for the worker to start processing.\nProcessing: Currently running.\nSuccessful: Completed without issues.\nPartially successful: Completed, but some records need review.\nFailed: Stopped because of an error.\nRetry scheduled: Retry has been scheduled.\nCancelled: Stopped before completion.\nSkipped: Skipped because a newer Resource Sync superseded this attempt.\nStale: Needs attention because the activity has not updated for a while.",
  SUMMARY: "Processing counts for the activity. Failed and skipped records may need admin review.",
  "TRIGGERED BY": "Shows whether the activity was started by schedule, system process, or an admin user.",
  ACTIONS: "Open details for investigation. Retry is only available for failed retryable activities.",
};
const statusLabels = Object.fromEntries(options.status);
const badge = r => statusBadge(r.status === "PENDING" ? "BC_PENDING" : r.status, { label: r.statusLabel ?? (r.status === "SKIPPED" ? "Skipped" : r.status) });
const title = label => html`<span title="${help[label]}">${label} ⓘ</span>`;
export default async function Logs(el, ctx) {
  document.title = "BC Integration Logs | JOE Green";
  const state = queryState(ctx), q = state.canonical;
  for (const [key, list] of Object.entries(options)) if (q.has(key) && !list.some(([v]) => v === q.get(key))) q.delete(key);
  if (q.has("dateRange") && !parseDateRange(q.get("dateRange")).createdFrom) q.delete("dateRange");
  if (state.normalize()) return;
  const filters = Object.fromEntries(q); Object.assign(filters, { page: state.page, pageSize: state.pageSize }, parseDateRange(q.get("dateRange") ?? ""));
  const select = (key, label) => html`<select class="select w-full min-w-0" aria-label="${label}" data-filter="${key}">${options[key].map(([value, text]) => html`<option value="${value}" ${(q.get(key) ?? "ALL") === value ? "selected" : ""}>${text}</option>`)}</select>`;
  const [from = "", to = ""] = (q.get("dateRange") ?? "").split(",");
  let timer, disposed = false, modal, activeId, retrying = false, rows = [];
  el.innerHTML = html`${pageTitle({ title: "BC Integration Logs", description: "Monitor sync, import, and push activity between E-Ordering and Business Central." })}<div class="flex min-w-0 flex-col gap-6 p-4 py-6 lg:px-6"><div id="summary" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">${loading()}</div><div class="flex flex-col gap-4"><div class="grid grid-cols-1 xl:grid-cols-2 gap-4"><div class="flex min-w-0 flex-wrap sm:flex-nowrap gap-2"><div class="w-full sm:w-44 shrink-0">${select("searchField", "Search field")}</div><input class="input min-w-0 flex-1" id="search" aria-label="Search logs" placeholder="${placeholders[q.get("searchField") ?? "ALL"]}" value="${q.get("search") ?? ""}"><button class="btn" data-variant="outline" id="clear-search" aria-label="Clear search">×</button></div><div class="grid grid-cols-1 sm:grid-cols-2 gap-2"><input class="input min-w-0" id="from" type="date" aria-label="Start date" value="${from}"><input class="input min-w-0" id="to" type="date" aria-label="End date" value="${to}"></div></div><div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">${select("status", "Status")}${select("direction", "Direction")}${select("domain", "Data")}${select("action", "Action")}</div></div><div id="logs" class="min-w-0">${loading()}</div></div>`;
  const target = el.querySelector("#logs");
  el.querySelectorAll("[data-filter]").forEach(input => input.onchange = () => { clearTimeout(timer); state.set({ [input.dataset.filter]: input.value, search: el.querySelector("#search").value.trim() }, { reset: true }); });
  el.querySelector("#search").oninput = e => { clearTimeout(timer); timer = setTimeout(() => state.set({ search: e.target.value.trim() }, { replace: true, reset: true }), 500); };
  el.querySelector("#clear-search").onclick = () => { clearTimeout(timer); state.set({ search: "" }, { reset: true }); };
  for (const id of ["from", "to"]) el.querySelector(`#${id}`).onchange = () => {
    const fromInput = el.querySelector("#from"), toInput = el.querySelector("#to"); toInput.min = fromInput.value;
    if (fromInput.value && toInput.value && fromInput.value > toInput.value) { toInput.setCustomValidity("End date must be on or after start date"); toInput.reportValidity(); return; }
    toInput.setCustomValidity("");
    // Keep the first picked date locally until the range is complete. Navigating
    // on that first change remounted the page and discarded the user's choice.
    const patch = dateRangePatch(fromInput.value, toInput.value, q.has("dateRange"));
    if (patch) state.set(patch, { reset: true });
  };
  async function load() {
    target.innerHTML = loading();
    try {
      const [list, summary] = await Promise.all([api.settings.bcLogs(filters), api.settings.bcLogSummary(filters)]); if (disposed) return;
      rows = list.data.map(mapApiLogToUi);
      el.querySelector("#summary").innerHTML = [
        ["Total Activities", "All sync activity records", summary.totalCount, "history", "border-l-chart-4"],
        ["In Progress", "Pending or currently running", summary.pendingCount + summary.processingCount, "clock", "border-l-chart-2"],
        ["Needs Review", "Completed with items to check", summary.partialSuccessCount, "alert", "border-l-chart-3"],
        ["Failed / Retry", "Failed or scheduled for retry", summary.failedCount + summary.retryScheduledCount, "alert", "border-l-destructive"],
      ].map(([label, text, count, symbol, color]) => html`<div class="card border-l-4 ${color}"><section class="flex items-start gap-3"><span class="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted">${icon(symbol)}</span><div><h2 class="font-semibold">${label}</h2><p class="text-3xl font-bold">${count}</p><p class="text-xs text-muted-foreground">${text}</p></div></section></div>`).join("");
      target.innerHTML = dataTable({ pagination: "simple", showQuickJumper: true, rows, meta: list.meta, pageSizeOptions: [10, 20, 50, 100], pageSizeId: "page-size", empty: "No BC integration activity yet", columns: [
        { title: "TIME", render: r => html`<strong>${formatDateTime(r.createdAt)}</strong>` },
        { title: title("ACTIVITY"), render: r => html`<strong>${r.activityLabel ?? "-"}</strong><p class="text-xs text-muted-foreground">${r.domain?.replaceAll("_", " ") ?? "-"} / ${r.action ?? "-"}</p>` },
        { title: title("DIRECTION"), render: r => r.directionLabel ?? "-" }, { title: title("STATUS"), render: badge },
        { title: title("SUMMARY"), render: r => html`<span>${r.summaryText}</span>${r.totalCount > 0 ? html`<p class="text-xs text-muted-foreground">Total ${r.totalCount} | Success ${r.successCount} | Failed ${r.failedCount} | Skipped ${r.skippedCount}</p>` : ""}` },
        { title: title("TRIGGERED BY"), render: r => r.triggeredByLabel },
        { title: title("ACTIONS"), render: r => html`<div class="flex gap-2"><button class="btn" data-variant="outline" data-size="icon-sm" title="View integration details" aria-label="Detail" data-tour="bc-log-details" data-detail="${r.id}">${icon("eye")}</button><button class="btn" data-variant="outline" data-size="icon-sm" aria-label="Retry" title="${r.retryable ? "Retry this failed activity" : r.retryDisabledReason || "Retry is not available for this activity"}" aria-disabled="${String(!r.retryable)}" data-retry="${r.id}">${icon("history")}</button></div>` },
      ] });
      target.querySelector("table").classList.add("min-w-[1300px]");
      target.querySelector("#page-size").onchange = e => { e.stopPropagation(); state.set({ pageSize: e.target.value }, { reset: true }); };
      target.querySelectorAll('[aria-disabled="true"]').forEach(b => b.classList.add("opacity-50", "cursor-not-allowed"));
    } catch (err) { if (!disposed) target.innerHTML = html`<div class="alert" data-variant="destructive">Unable to load integration logs. <button class="btn" data-variant="outline" data-reload>Try Again</button></div>`; toast("error", "Unable to load integration logs", err.message); }
  }
  function detailGroups(details, row) {
    const groups = groupDetailRows(mapDetailRows(details), row);
    if (!groups.length) return html`<p class="text-muted-foreground text-center">No details available for this activity</p>`;
    const columns = [{ title: "Item", render: r => html`<span data-tour="bc-log-item-${r.label}">${r.label}</span>` }, { title: "Message", render: r => html`${r.message} ${bcMappingFixLink(r.skipFix, r.label, `bc-log-add-mapping-${r.label}`)}` }, { title: "Reference", render: r => r.reference || "-" }];
    return html`<div class="flex flex-col gap-3">${groups.map(g => html`<details class="rounded-lg border" data-detail-group="${g.status}" ${g.open ? "open" : ""}>
      <summary class="flex cursor-pointer flex-wrap items-center gap-2 px-3 py-2">${badge({ status: g.status, statusLabel: statusLabels[g.status] })}
        <strong>${g.total.toLocaleString()} ${g.total === 1 ? "item" : "items"}</strong>${g.total > g.rows.length ? html`<span class="text-xs text-muted-foreground">${g.rows.length} sample rows shown</span>` : ""}
        <span class="flex flex-wrap gap-1">${g.reasons.filter(r => r.message !== "-").map(r => html`<span class="badge" data-variant="outline">${r.message} · ${r.count}</span>`)}</span></summary>
      <div class="border-t">${dataTable({ rows: g.rows, columns })}</div></details>`)}</div>`;
  }
  function renderDetail(current, row, details, error) {
    current.body.innerHTML = html`<dl class="grid grid-cols-1 sm:grid-cols-2 border rounded-lg text-sm">${[["Activity", row.activityLabel], ["Status", badge(row)], ["Direction", row.directionLabel], ["Triggered by", row.triggeredByLabel], ["Created", formatDateTime(row.createdAt)], ["Finished", formatDateTime(row.finishedAt)], ["Summary", row.summaryText], ["Last error", row.lastErrorMessage || "-"]].map(([label, value]) => html`<div class="border-b p-3 min-w-0 break-words ${["Summary", "Last error"].includes(label) ? "sm:col-span-2" : ""}"><dt class="text-muted-foreground">${label}</dt><dd>${value}</dd></div>`)}</dl><h3 class="mt-5 mb-3 font-semibold">Details</h3>${details === undefined ? html`<p class="text-muted-foreground text-center">${error || "Loading details..."}</p>` : detailGroups(details, row)}${row.technicalReference ? html`<p class="mt-4 break-all text-xs text-muted-foreground">Technical reference: ${row.technicalReference}</p>` : ""}`;
    current.footer.querySelector("[data-modal-retry]").disabled = !row.retryable || retrying;
  }
  async function detail(id) {
    modal?.close(); activeId = id;
    const row = rows.find(r => r.id === id);
    const current = modal = openModal({ title: "BC Activity Detail", size: "xl", body: "", footer: html`<button class="btn" data-variant="outline" data-tour="bc-log-close" data-close>Close</button><button class="btn" data-variant="destructive" data-modal-retry>Retry</button>` });
    current.footer.querySelector("[data-close]").onclick = () => { current.close(); emit("bc:log-closed"); };
    current.footer.querySelector("[data-modal-retry]").onclick = () => retry(id);
    renderDetail(current, row);
    try { const result = await api.settings.bcLogDetail(id); if (current.el.open && !disposed) { renderDetail(current, mapApiLogToUi(result.run), result); emit("bc:log-opened"); } }
    catch (err) { if (current.el.open) renderDetail(current, row, undefined, "Unable to load activity details"); toast("error", "Unable to load activity details", err.message); }
  }
  async function retry(id) {
    if (retrying || !rows.find(r => r.id === id)?.retryable) return;
    retrying = true;
    el.querySelectorAll("[data-retry]").forEach(b => b.disabled = true);
    modal?.footer.querySelector("[data-modal-retry]")?.setAttribute("disabled", "");
    try { await api.settings.retryBcLog(id); toast("success", "Retry queued", "The BC integration activity has been queued for retry."); await load(); if (modal?.el.open && activeId === id) { const result = await api.settings.bcLogDetail(id); renderDetail(modal, mapApiLogToUi(result.run), result); } }
    catch (err) { toast("error", "Retry failed", err.message || "The activity could not be queued for retry."); }
    finally { retrying = false; if (!disposed) { el.querySelectorAll("[data-retry]").forEach(b => b.disabled = false); if (modal?.el.open) modal.footer.querySelector("[data-modal-retry]").disabled = !rows.find(r => r.id === activeId)?.retryable; } }
  }
  target.onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.page) state.set({ page: b.dataset.page }); else if (b.dataset.detail) detail(b.dataset.detail); else if (b.dataset.retry) retry(b.dataset.retry); else if (b.hasAttribute("data-reload")) load(); };
  void load();
  return () => { disposed = true; clearTimeout(timer); modal?.close(); };
}
