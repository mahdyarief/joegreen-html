import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { validate, values, busy } from "../../lib/form.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { dataTable } from "../../components/data-table.js";
import { openModal } from "../../components/modal.js";
import { ask, loading, queryState } from "./settings-ui.js";

const date = v => new Date(`${v}T00:00:00`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
export default async function Calendar(el, ctx) {
  document.title = "Delivery Calendar | JOE Green";
  const state = queryState(ctx);
  if (state.normalize()) return;
  let modal, rows = [], disposed = false, statusSaving = false;
  const can = action => auth.has(`settings.delivery_blackout.${action}`);
  el.innerHTML = html`${pageTitle({ title: "Delivery Calendar", description: "Manage lead time and blackout dates for order deliveries." })}<div class="flex min-w-0 flex-col gap-8 p-4 lg:px-12 py-6"><div class="card"><header><h2>Lead Time Settings</h2></header><section id="lead-times">${loading()}</section></div>${can("read") ? html`<div class="card min-w-0"><header class="flex flex-wrap items-center justify-between gap-3"><div><h2>Blackout Dates</h2><p>Dates when delivery is not available</p></div>${can("create") ? html`<button class="btn" id="add-blackout">${icon("plus")}Add Blackout Date</button>` : ""}</header><section id="blackouts" class="min-w-0">${loading()}</section></div>` : ""}</div>`;
  const table = el.querySelector("#blackouts");
  function renderRows() {
    if (disposed || !table) return;
    const page = Math.min(state.page, Math.max(1, Math.ceil(rows.length / state.pageSize)));
    if (page !== state.page) return state.set({ page }, { replace: true });
    table.innerHTML = dataTable({ pagination: "simple", showQuickJumper: true, pageSizeOptions: rows.length > 50 ? [10, 20, 50, 100] : [], rows: rows.slice((page - 1) * state.pageSize, page * state.pageSize), meta: { page, pageSize: state.pageSize, total: rows.length }, columns: [
      { title: "Type", render: r => r.type === "HOLIDAY" ? "Holiday" : "Operational" },
      { title: "Start Date", render: r => date(r.startDate) }, { title: "End Date", render: r => date(r.endDate) },
      { title: "Reason", render: r => r.reason || "-" },
      { title: "Status", render: r => html`<label class="flex items-center gap-2"><input type="checkbox" role="switch" aria-label="Blackout status" data-toggle="${r.id}" ${r.status === "ACTIVE" ? "checked" : ""} ${can("update") ? "" : "disabled"}>${r.status === "ACTIVE" ? "Active" : "Inactive"}</label>` },
      { title: "Actions", render: r => html`<div class="flex gap-2">${can("update") ? html`<button class="btn" data-variant="outline" data-size="icon-sm" title="Edit" aria-label="Edit" data-edit="${r.id}">${icon("pencil")}</button>` : ""}${can("delete") ? html`<button class="btn" data-variant="destructive" data-size="icon-sm" title="Delete" aria-label="Delete" data-delete="${r.id}">${icon("trash")}</button>` : ""}</div>` },
    ] });
  }
  async function loadBlackouts() {
    if (!table) return;
    table.innerHTML = loading();
    try { rows = (await api.settings.blackouts({ page: 1, pageSize: 100 })).data; renderRows(); }
    catch (err) { if (!disposed) table.innerHTML = html`<p class="text-destructive">Failed to load blackout dates</p>`; toast("error", "Failed to load blackout dates", err.message); }
  }
  function edit(row) {
    modal = openModal({ title: row ? "Edit Blackout Date" : "Add Blackout Date", dismissible: false,
      body: html`<form id="blackout-form" class="flex flex-col gap-4" novalidate><div class="field"><label for="blackout-type">Type</label><select class="select" id="blackout-type" name="type" required data-required="Type is required"><option value="">Select type</option>${[["HOLIDAY", "Holiday"], ["OPERATIONAL", "Operational"]].map(([v, label]) => html`<option value="${v}" ${row?.type === v ? "selected" : ""}>${label}</option>`)}</select></div><fieldset class="grid grid-cols-1 sm:grid-cols-2 gap-3"><legend class="mb-2 text-sm font-medium">Start Date - End Date</legend>${["startDate", "endDate"].map((key, i) => html`<div class="field"><label class="sr-only" for="blackout-${key}">${i ? "End Date" : "Start Date"}</label><input id="blackout-${key}" name="${key}" type="date" value="${row?.[key] ?? ""}" required data-required="Start Date - End Date is required"></div>`)}</fieldset><div class="field"><label for="blackout-reason">Reason</label><textarea id="blackout-reason" name="reason" rows="3">${row?.reason ?? ""}</textarea></div><label class="flex gap-2 items-center"><input name="active" type="checkbox" role="switch" ${!row || row.status === "ACTIVE" ? "checked" : ""}><span id="active-label">${!row || row.status === "ACTIVE" ? "Active" : "Inactive"}</span></label><div class="flex justify-end gap-2"><button type="button" class="btn" data-variant="outline" data-cancel>Cancel</button><button class="btn" type="submit">${row ? "Update" : "Save"}</button></div></form>` });
    const current = modal, form = current.body.querySelector("form");
    let saving = false;
    current.el.addEventListener("cancel", e => { e.preventDefault(); if (!saving) current.close(); });
    form.querySelector("[data-cancel]").onclick = () => { if (!saving) current.close(); };
    form.elements.active.onchange = e => { form.querySelector("#active-label").textContent = e.target.checked ? "Active" : "Inactive"; };
    form.addEventListener("submit", async e => {
      e.preventDefault(); if (saving) return;
      form.elements.endDate.setCustomValidity(form.elements.endDate.value && form.elements.startDate.value && form.elements.endDate.value < form.elements.startDate.value ? "End date must be on or after start date" : "");
      if (!validate(form)) return;
      const body = values(form); body.status = form.elements.active.checked ? "ACTIVE" : "INACTIVE"; delete body.active;
      saving = true;
      await busy(form, async () => { try { await (row ? api.settings.updateBlackout(row.id, body) : api.settings.createBlackout(body)); toast("success", row ? "Blackout updated successfully" : "Blackout created successfully"); current.close(); await loadBlackouts(); } catch (err) { toast("error", row ? "Failed to update blackout" : "Failed to create blackout", err.message); } });
      saving = false;
    });
  }
  el.querySelector("#add-blackout")?.addEventListener("click", () => edit());
  table?.addEventListener("change", async e => {
    const input = e.target.closest("[data-toggle]"); if (!input || !can("update") || statusSaving) return;
    statusSaving = true;
    table.querySelectorAll("[data-toggle]").forEach(control => control.disabled = true);
    try { await api.settings.patchBlackoutStatus(input.dataset.toggle, input.checked ? "ACTIVE" : "INACTIVE"); toast("success", "Status updated"); }
    catch (err) { toast("error", "Failed to update status", err.message); }
    statusSaving = false;
    await loadBlackouts();
  });
  table?.addEventListener("click", async e => {
    const pg = e.target.closest("[data-page]"); if (pg) return state.set({ page: pg.dataset.page });
    const b = e.target.closest("[data-edit], [data-delete]"); if (!b) return;
    if (b.dataset.edit && can("update")) return edit(rows.find(r => String(r.id) === b.dataset.edit));
    if (!can("delete") || b.disabled) return;
    b.disabled = true;
    if (await ask({ title: "Delete blackout date", description: "Are you sure you want to delete this blackout date?", action: "Yes", cancel: "No" })) {
      try { await api.settings.removeBlackout(b.dataset.delete); toast("success", "Blackout deleted successfully"); await loadBlackouts(); } catch (err) { toast("error", "Failed to delete blackout", err.message); }
    }
    b.disabled = false;
  });
  async function loadLeadTimes() {
    const target = el.querySelector("#lead-times");
    try {
      const settings = await api.settings.leadTimes(); if (disposed) return;
      const manage = auth.has("settings.system_setting.manage");
      target.innerHTML = html`<div class="grid grid-cols-1 lg:grid-cols-2 gap-6">${[["delivery", "Delivery", "delivery"], ["collection", "Self Collection", "collection"]].map(([key, label, noun]) => html`<form data-key="${key}" class="flex flex-col gap-3" novalidate><label class="font-semibold" for="${key}-lead">${label}</label><div class="flex items-start gap-3"><div class="field flex-1 min-w-0"><input id="${key}-lead" aria-label="${label}" name="leadTime" type="number" min="0" step="1" required data-required="Required" value="${settings.find(r => r.key === `${key}.leadTimeDays`)?.value ?? ""}" ${manage ? "" : "disabled"}></div>${manage ? html`<button class="btn" type="submit">SAVE</button>` : ""}</div><p class="text-xs text-muted-foreground">Minimum number of days required between order date and ${noun} date</p></form>`)}</div>`;
      target.querySelectorAll("form").forEach(form => form.addEventListener("submit", async e => {
        e.preventDefault(); if (!manage || !validate(form)) return;
        const setting = settings.find(r => r.key === `${form.dataset.key}.leadTimeDays`);
        if (!setting) return toast("error", form.dataset.key === "delivery" ? "Leadtime not found" : "Collection leadtime not found");
        const body = { key: setting.key, value: String(values(form).leadTime), valueType: setting.valueType ?? "STRING", status: setting.status ?? "ACTIVE" };
        await busy(form, async () => { try { await api.settings.updateSystemSetting(setting.id, body); toast("success", "Leadtime updated successfully"); } catch (err) { toast("error", "Failed to update leadtime", err.message); } });
      }));
    } catch (err) { target.innerHTML = html`<p class="text-destructive">Failed to load lead times</p>`; toast("error", "Failed to load lead times", err.message); }
  }
  void Promise.all([loadLeadTimes(), loadBlackouts()]);
  return () => { disposed = true; modal?.close(); };
}
