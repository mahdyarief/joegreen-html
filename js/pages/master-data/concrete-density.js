import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { emit } from "../../tour/events.js";
import { html, toast } from "../../lib/dom.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { pageTitle } from "../../components/page-title.js";
import { skeleton } from "./md-ui.js";
import { PANEL_PREFIX, formatPanelTypeLabel } from "./product-logic.js";

const PRODUCT = "/master-data/product";

export default async function ConcreteDensity(el) {
  document.title = "Concrete Density | JOE Green";
  el.innerHTML = html`${pageTitle({ title: "Concrete Density", backUrl: PRODUCT })}
    <div class="flex min-w-0 flex-col gap-4 p-4 lg:px-6">
      ${breadcrumb([{ label: "Master Data" }, { label: "Product", href: PRODUCT }, { label: "Concrete Density" }])}
      <section id="concrete-density">${skeleton()}</section>
    </div>`;
  const target = el.querySelector("#concrete-density");
  let current;
  try { current = await api.settings.concreteDensity(); }
  catch (error) {
    target.innerHTML = html`<p role="alert" class="text-destructive">${error.message}</p>`;
    return;
  }
  if (!target.isConnected) return;
  const manage = auth.has("settings.system_setting.manage");
  const types = Object.keys(PANEL_PREFIX);
  const row = (type = "", value = "") => html`<tr><td><select class="select h-9" aria-label="Panel type" data-panel-type data-tour="density-type-${type || "new"}" required ${manage ? "" : "disabled"}>
    <option value="">Select panel type</option>${types.map(t => html`<option value="${t}" ${t === type ? "selected" : ""}>${formatPanelTypeLabel(t)}</option>`)}</select></td>
    <td><input class="input h-9 w-32" aria-label="Density in kilograms per cubic metre" data-density data-tour="density-value-${type || "new"}" type="number" step="any" value="${value}" required ${manage ? "" : "disabled"}></td>
    ${manage ? html`<td><button class="btn" data-variant="outline" type="button" data-remove-density>Remove</button></td>` : ""}</tr>`;
  target.innerHTML = html`<form class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <label class="flex items-center gap-3">Fallback density (kg/m³)
        <input class="input h-9 w-32" name="fallback" data-tour="density-fallback" type="number" step="any" value="${current.fallback}" required ${manage ? "" : "disabled"}>
      </label>
      ${manage ? html`<div class="flex gap-2"><button class="btn" data-variant="outline" type="button" data-add-density data-tour="density-add">Add panel type</button>
        <button class="btn" type="submit" data-tour="density-save">Save density</button></div>` : ""}
    </div>
    <div class="table-container"><table class="table [&_td]:py-0.5"><thead><tr><th>Panel type</th><th>Density (kg/m³)</th>${manage ? html`<th><span class="sr-only">Actions</span></th>` : ""}</tr></thead>
    <tbody>${Object.entries(current.byPanelType).map(([type, value]) => row(type, value))}</tbody></table></div>
  </form>`;
  if (!manage) return;
  const form = target.querySelector("form"), tbody = form.querySelector("tbody");
  form.onclick = event => {
    if (event.target.closest("[data-add-density]")) {
      tbody.insertAdjacentHTML("beforeend", row());
      tbody.lastElementChild.querySelector("select").focus();
      emit("density:row-added");
    }
    event.target.closest("[data-remove-density]")?.closest("tr").remove();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      await api.settings.updateConcreteDensity({ fallback: Number(form.elements.fallback.value),
        rows: [...tbody.rows].map(tr => ({ panelType: tr.querySelector("[data-panel-type]").value, density: Number(tr.querySelector("[data-density]").value) })) });
      toast("success", "Concrete density saved");
      emit("density:saved");
    } catch (error) { toast("error", "Unable to save concrete density", error.message); }
    finally { submit.disabled = false; }
  };
}
