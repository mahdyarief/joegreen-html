import { api } from "../../api.js";
import { panelWeightDimensions, panelWeightWireOptions } from "../../api/panel-weights.js";
import { auth } from "../../auth.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { dataTable } from "../../components/data-table.js";
import { filterBar, mountFilterBar } from "../../components/filter-bar.js";
import { openModal } from "../../components/modal.js";
import { pageTitle } from "../../components/page-title.js";
import { html, toast } from "../../lib/dom.js";
import { formatNumber } from "../../lib/format.js";
import { validate, values } from "../../lib/form.js";
import { PRODUCT_SETTINGS_PATH } from "../../menu.js";
import { emit } from "../../tour/events.js";
import { field, lockedBusy, queryTools, skeleton } from "./md-ui.js";

export default async function PanelWeights(el, ctx) {
  document.title = "Panel Weight | JOE Green";
  const manage = auth.has("settings.system_setting.manage");
  const q = queryTools(ctx);
  const filters = { search: ctx.query.get("search") ?? "", panelType: ctx.query.get("panelType") ?? "",
    page: q.page, pageSize: q.pageSize };
  el.innerHTML = html`${pageTitle({ title: "Panel Weight", backUrl: PRODUCT_SETTINGS_PATH, action: manage
    ? html`<button type="button" class="btn" data-weight-add data-tour="panel-weight-add">Add profile</button>` : "" })}
    <div class="flex flex-col gap-4 p-4 lg:px-6">
      ${breadcrumb([{ label: "Master Data" }, { label: "Product Settings", href: PRODUCT_SETTINGS_PATH }, { label: "Panel Weight" }])}
      <p class="max-w-3xl text-sm text-muted-foreground">
        ${manage ? "Use Add profile or Edit to set the dry weight in kg/m² for a panel type, dimensions and wire category. " : ""}
        Locally managed products using a configured profile take its saved weight for new orders and planning without a Sales Order.
        Products linked to Business Central use their BC weight.
      </p>
      <section data-weights>${skeleton()}</section>
    </div>`;
  const target = el.querySelector("[data-weights]");
  let disposeFilter, dialog, disposed = false;
  try {
    const types = await api.panelTypes.list();
    if (!target.isConnected || disposed) return;
    const options = types.map(row => ({ value: row.code, label: row.active ? row.label : `${row.label} (Inactive)`, active: row.active }));
    const label = (options, value) => options.find(option => option.value === value)?.label ?? value;
    target.innerHTML = html`${filterBar({ search: filters.search, searchPlaceholder: "Search panel profiles",
      selects: [{ id: "panelType", label: "Panel type", placeholder: "All panel types", value: filters.panelType, options }] })}
      <div class="min-w-0" data-weight-table>${skeleton()}</div>`;
    target.querySelector('[data-select="panelType"]').dataset.tour = "panel-weight-filter";
    disposeFilter = mountFilterBar(target, patch => q.set(patch, true));
    const table = target.querySelector("[data-weight-table]");
    const columns = [
      { title: "Panel type", render: row => label(options, row.panelType) },
      ...panelWeightDimensions.map(({ name, label }) => ({ title: label, className: "text-right", render: row => row[name] })),
      { title: "Wire", render: row => label(panelWeightWireOptions, row.wireCategory) },
      { title: "Dry weight (kg/m²)", className: "text-right",
        render: row => formatNumber(row.dryWeightPerM2, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
      ...(manage ? [{ title: "Actions", render: row => html`<button type="button" class="btn h-7" data-variant="outline"
        data-weight-edit="${row.id}" data-tour="panel-weight-edit-${row.id}">Edit</button>` }] : []),
    ];
    let rows = [];
    async function load() {
      try {
        const result = await api.panelWeights.list(filters);
        if (!table.isConnected || disposed) return;
        rows = result.data;
        table.innerHTML = dataTable({ columns, rows, meta: result.meta, empty: "No matching panel weight profiles." });
      } catch (error) {
        if (table.isConnected && !disposed) table.innerHTML = html`<p role="alert" class="p-3 text-destructive">${error.message}</p>`;
      }
    }
    const edit = row => { dialog = openEditor(row, options, load); };
    el.querySelector("[data-weight-add]")?.addEventListener("click", () => edit());
    table.onclick = event => {
      const page = event.target.closest("[data-page]");
      if (page) q.set({ page: page.dataset.page });
      const button = event.target.closest("[data-weight-edit]");
      if (button && manage) edit(rows.find(row => row.id === button.dataset.weightEdit));
    };
    await load();
  } catch (error) {
    if (target.isConnected) target.innerHTML = html`<p role="alert" class="text-destructive">${error.message}</p>`;
  }
  return () => { disposed = true; disposeFilter?.(); dialog?.close(); };
}

function openEditor(row, options, onSave) {
  const fixed = Boolean(row?.linkedProductCount);
  const formField = props => field({ required: true, size: "compact", floating: false,
    value: row?.[props.name] ?? "", disabled: fixed, ...props });
  const dialog = openModal({
    title: row ? "Edit panel weight" : "Add panel weight profile",
    size: "md",
    dismissible: false,
    body: html`<form class="flex flex-col gap-4" novalidate>
      ${fixed ? html`<p class="text-sm text-muted-foreground">This profile is used by local products. Saving a weight updates those items for future use.</p>` : ""}
      <div class="grid gap-4 sm:grid-cols-2">
        ${formField({ label: "Panel type", name: "panelType", options: options.filter(option => option.active || option.value === row?.panelType) })}
        ${formField({ label: "Wire category", name: "wireCategory", options: panelWeightWireOptions })}
        ${panelWeightDimensions.map(dimension => formField({ ...dimension, type: "number", step: 1 }))}
        ${formField({ label: "Dry weight (kg/m²)", name: "dryWeightPerM2", type: "number",
          min: 0.01, max: 9999.99, step: 0.01, disabled: false })}
      </div>
      <p role="alert" class="text-sm text-destructive" data-weight-error hidden></p>
      <div class="flex justify-end gap-2">
        <button type="button" class="btn" data-variant="outline" data-weight-cancel>Cancel</button>
        <button type="submit" class="btn" data-tour="panel-weight-save">Save weight</button>
      </div>
    </form>`,
  });
  dialog.el.firstElementChild.style.setProperty("width", "inherit", "important");
  const form = dialog.body.querySelector("form");
  form.elements.dryWeightPerM2.dataset.tour = "panel-weight-value";
  form.querySelector("[data-weight-cancel]").onclick = () => dialog.close();
  form.onsubmit = async event => {
    event.preventDefault();
    if (!validate(form)) return;
    const input = { ...row, ...values(form) };
    for (const { name } of panelWeightDimensions) input[name] = Number(input[name]);
    input.dryWeightPerM2 = Number(input.dryWeightPerM2);
    const errorText = form.querySelector("[data-weight-error]");
    errorText.hidden = true;
    await lockedBusy(form, async () => {
      try {
        const saved = await (row ? api.panelWeights.update(row.id, input) : api.panelWeights.create(input));
        if (!form.isConnected) return;
        dialog.close();
        toast("success", "Panel weight saved");
        void onSave();
        emit("panel-weight:saved", { id: saved.id });
      } catch (error) {
        errorText.textContent = error.message;
        errorText.hidden = false;
      }
    });
  };
  emit("panel-weight:opened", { id: row?.id });
  return dialog;
}
