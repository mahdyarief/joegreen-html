import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { emit } from "../../tour/events.js";
import { html, toast } from "../../lib/dom.js";
import { PRODUCT_SETTINGS_PATH } from "../../menu.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { pageTitle } from "../../components/page-title.js";
import { skeleton } from "./md-ui.js";

export default async function ConcreteDensity(el) {
  document.title = "Concrete Density | JOE Green";
  el.innerHTML = html`${pageTitle({ title: "Concrete Density", backUrl: PRODUCT_SETTINGS_PATH })}
    <div class="flex min-w-0 flex-col gap-4 p-4 lg:px-6">
      ${breadcrumb([{ label: "Master Data" }, { label: "Product Settings", href: PRODUCT_SETTINGS_PATH }, { label: "Concrete Density" }])}
      <section id="concrete-density">${skeleton()}</section>
    </div>`;
  const target = el.querySelector("#concrete-density");
  let current, types;
  try {
    current = await api.settings.concreteDensity();
    types = await api.panelTypes.options({ include: Object.keys(current.byPanelType) });
  }
  catch (error) {
    target.innerHTML = html`<p role="alert" class="text-destructive">${error.message}</p>`;
    return;
  }
  if (!target.isConnected) return;
  const manage = auth.has("settings.system_setting.manage");
  const row = (type = "", value = "") => html`<tr><td><select class="select h-9" aria-label="Panel type" data-panel-type data-tour="density-type-${type || "new"}" required ${manage ? "" : "disabled"}>
    <option value="">Select panel type</option>${types.filter(t => t.active || t.value === type).map(t => html`<option value="${t.value}" ${t.value === type ? "selected" : ""}>${t.label}</option>`)}</select></td>
    <td><input class="input h-9 w-32" aria-label="Density in kilograms per cubic metre" data-density data-tour="density-value-${type || "new"}" type="number" step="any" value="${value}" required ${manage ? "" : "disabled"}></td>
    ${manage ? html`<td><button class="btn" data-variant="outline" type="button" data-remove-density>Remove</button></td>` : ""}</tr>`;
  target.innerHTML = html`<form class="flex flex-col gap-4">
    <div class="max-w-3xl space-y-1 text-sm text-muted-foreground">
      ${manage ? html`<p>Choose <strong>Add density</strong>, select a panel type and enter its density in kg/m³. Register new types in <strong>Panel Types</strong> first. Edit the fallback or shift limit above the table, then choose <strong>Save settings</strong>.</p>` : ""}
      <p>New and edited plans use the configured density. A type without a row uses the fallback for estimates and needs a confirmed density before processing. Processed plans keep their saved density.</p>
      <p>Cutting List flags overtime when the concrete volume for the selected yard and shift exceeds the shift limit.</p>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap gap-3">
        <label class="flex items-center gap-3">Fallback density (kg/m³)
          <input class="input h-9 w-28" name="fallback" data-tour="density-fallback" type="number" step="any" value="${current.fallback}" required ${manage ? "" : "disabled"}>
        </label>
        <label class="flex items-center gap-3">Concrete volume limit per shift (m³)
          <input class="input h-9 w-28" name="shiftVolumeLimitM3" data-tour="concrete-shift-limit" type="number" step="any" value="${current.shiftVolumeLimitM3}" required ${manage ? "" : "disabled"}>
        </label>
      </div>
      ${manage ? html`<div class="flex gap-2"><button class="btn" data-variant="outline" type="button" data-add-density data-tour="density-add">Add density</button>
        <button class="btn" type="submit" data-tour="density-save">Save settings</button></div>` : ""}
    </div>
    <div class="table-container"><table class="table [&_td]:py-0.5"><thead><tr><th>Panel type</th><th>Density (kg/m³)</th>${manage ? html`<th><span class="sr-only">Actions</span></th>` : ""}</tr></thead>
    <tbody>${Object.entries(current.byPanelType).map(([type, value]) => row(type, value))}</tbody></table></div>
  </form>`;
  if (!manage) return;
  const form = target.querySelector("form"), tbody = form.querySelector("tbody"), add = form.querySelector("[data-add-density]");
  // One row per panel type: a type chosen in one row is hidden from the other rows' options.
  const syncOptions = () => {
    const selects = [...tbody.querySelectorAll("[data-panel-type]")];
    const taken = new Set(selects.map(select => select.value).filter(Boolean));
    for (const select of selects) {
      for (const option of select.options) option.hidden = option.disabled = Boolean(option.value) && option.value !== select.value && taken.has(option.value);
    }
    add.disabled = types.filter(t => t.active).every(t => taken.has(t.value));
  };
  syncOptions();
  form.onchange = event => { if (event.target.matches("[data-panel-type]")) syncOptions(); };
  form.onclick = event => {
    if (event.target.closest("[data-add-density]")) {
      tbody.insertAdjacentHTML("beforeend", row());
      syncOptions();
      tbody.lastElementChild.querySelector("select").focus();
      emit("density:row-added");
    }
    const removed = event.target.closest("[data-remove-density]")?.closest("tr");
    if (removed) { removed.remove(); syncOptions(); }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      await api.settings.updateConcreteDensity({ fallback: Number(form.elements.fallback.value),
        shiftVolumeLimitM3: Number(form.elements.shiftVolumeLimitM3.value),
        rows: [...tbody.rows].map(tr => ({ panelType: tr.querySelector("[data-panel-type]").value, density: Number(tr.querySelector("[data-density]").value) })) });
      toast("success", "Concrete settings saved");
      emit("density:saved");
    } catch (error) { toast("error", "Unable to save concrete settings", error.message); }
    finally { submit.disabled = false; }
  };
}
