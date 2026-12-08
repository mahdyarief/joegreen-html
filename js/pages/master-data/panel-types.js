import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { confirm } from "../../components/confirm.js";
import { dataTable } from "../../components/data-table.js";
import { openModal } from "../../components/modal.js";
import { pageTitle } from "../../components/page-title.js";
import { statusBadge } from "../../components/status-badge.js";
import { html, toast } from "../../lib/dom.js";
import { formatNumber } from "../../lib/format.js";
import { icon } from "../../lib/icons.js";
import { panelItemPrefix } from "../../lib/panel-types.js";
import { PRODUCT_SETTINGS_PATH } from "../../menu.js";
import { emit } from "../../tour/events.js";
import { lockedBusy, skeleton } from "./md-ui.js";
import { renderPanelPlanningSettings, renderStandardLengths } from "./panel-planning-settings.js";

export default async function PanelTypes(el, { path, navigate } = {}) {
  if (path === "/master-data/product/concrete-density" || path === "/master-data/product/bc-mapping") {
    return navigate("/master-data/product/panel-types", { replace: true });
  }
  document.title = "Panel Types | JOE Green";
  const manage = auth.has("settings.system_setting.manage");
  el.innerHTML = html`${pageTitle({ title: "Panel Types", backUrl: PRODUCT_SETTINGS_PATH, action: manage
    ? html`<button class="btn" type="button" data-tour="panel-type-add">Add panel type</button>` : "" })}
    <div class="flex flex-col gap-4 p-4 lg:px-6">
      ${breadcrumb([{ label: "Master Data" }, { label: "Product Settings", href: PRODUCT_SETTINGS_PATH }, { label: "Panel Types" }])}
      <div class="grid items-start gap-3 xl:grid-cols-2">
        <section class="min-w-0" data-standard-length-settings></section>
        <section class="min-w-0" data-panel-planning-settings></section>
      </div>
      <section data-panel-types>${skeleton()}</section>
    </div>`;
  const target = el.querySelector("[data-panel-types]");
  let rows, settings, lengths, dialog;
  try { [rows, settings, lengths] = await Promise.all([api.panelTypes.list(), api.settings.concreteDensity(), api.settings.itemLengths()]); }
  catch (error) {
    target.innerHTML = html`<p role="alert" class="text-destructive">${error.message}</p>`;
    return;
  }
  if (!target.isConnected) return;
  renderStandardLengths(el.querySelector("[data-standard-length-settings]"), lengths, manage);
  renderPanelPlanningSettings(el.querySelector("[data-panel-planning-settings]"), settings, manage);

  const weight = value => value == null ? "—" : formatNumber(value, { maximumFractionDigits: 3 });
  const columns = [
    { title: "PANEL TYPE", render: row => html`<div>${row.label}</div>${row.label === row.code ? "" : html`<div class="text-xs text-muted-foreground">${row.code}</div>`}` },
    { title: "DESCRIPTION", render: row => row.description
      ? html`<div class="max-w-56 truncate xl:max-w-96" title="${row.description}">${row.description}</div>`
      : html`<span class="text-muted-foreground">—</span>` },
    { title: "PRODUCT PREFIX", className: "w-22 whitespace-normal", render: row => row.productPrefix },
    { title: "STANDARD PREFIX", className: "w-22 whitespace-normal", render: row => panelItemPrefix(row, "standardPrefix") },
    { title: "CUSTOM PREFIX", className: "w-22 whitespace-normal", render: row => panelItemPrefix(row, "customPrefix") },
    { title: "DRY WEIGHT (kg/m²)", className: "w-24 text-right whitespace-normal", render: row => weight(row.dryWeightPerM2) },
    { title: "DENSITY (kg/m³)", className: "w-24 text-right whitespace-normal", render: row => weight(row.densityKgPerM3) },
    { title: "STATUS", render: row => statusBadge(row.active ? "ACTIVE" : "INACTIVE") },
    ...(manage ? [{ title: "ACTIONS", render: row => html`<div class="flex gap-2">
      <button class="btn h-6" data-variant="outline" data-size="sm" type="button"
        data-edit-panel-type="${row.code}" data-tour="panel-type-edit-${row.code}" aria-label="Edit ${row.label}">Edit</button>
      ${row.seeded ? "" : html`<button class="btn size-6 p-0" data-variant="outline" data-size="icon-sm" type="button"
        data-delete-panel-type="${row.code}" aria-label="Delete ${row.label}" title="Delete ${row.label}">${icon("trash", 'class="size-3.5"')}</button>`}
    </div>` }] : []),
  ];
  const render = () => { target.innerHTML = dataTable({ rows, columns, empty: "No panel types configured." }); };
  render();

  const edit = row => {
    dialog = openPanelTypeEditor(row, saved => {
      const index = rows.findIndex(item => item.code === saved.code);
      if (index === -1) rows.push(saved);
      else rows[index] = saved;
      render();
      target.querySelector(`[data-edit-panel-type="${CSS.escape(saved.code)}"]`)?.focus({ preventScroll: true });
      emit("panel-type:saved", { code: saved.code, active: saved.active });
    });
  };
  async function remove(row) {
    const confirmed = await confirm({
      title: `Delete ${row.label}?`,
      description: "Deleting also removes this type's dry weight and density. A type used by a product or production plan must be kept in the catalog.",
      action: "Delete panel type",
    });
    if (!confirmed || !target.isConnected) return;
    try {
      await api.panelTypes.remove(row.code);
      if (!target.isConnected) return;
      rows = rows.filter(item => item.code !== row.code);
      render();
      el.querySelector('[data-tour="panel-type-add"]')?.focus();
      toast("success", "Panel type deleted");
    } catch (failure) {
      if (target.isConnected) toast("error", "Unable to delete panel type", failure.message);
    }
  }
  el.querySelector('[data-tour="panel-type-add"]')?.addEventListener("click", () => edit());
  target.addEventListener("click", event => {
    const code = event.target.closest("[data-edit-panel-type]")?.dataset.editPanelType;
    if (code) edit(rows.find(row => row.code === code));
    const removing = event.target.closest("[data-delete-panel-type]")?.dataset.deletePanelType;
    if (removing) void remove(rows.find(row => row.code === removing));
  });
  return () => dialog?.close();
}

function openPanelTypeEditor(row, onSave) {
  const prefixField = (name, label, value = "", required = false, example = "", hint = "") => html`<label class="field">
    <span class="label">${label}</span>
    <input class="input h-9 uppercase placeholder:normal-case" name="${name}" value="${value}" placeholder="${example}" pattern="[A-Za-z]{2}" maxlength="2"
      data-tour="panel-type-${name}" autocapitalize="characters" spellcheck="false" ${required ? "required" : ""} ${row ? "readonly" : ""}>
    ${!row && hint ? html`<span class="text-xs text-muted-foreground">${hint}</span>` : ""}
  </label>`;
  const dialog = openModal({
    title: row ? `Edit ${row.label}` : "Add panel type",
    size: "sm",
    dismissible: false,
    body: html`<form class="grid gap-4">
      <div class="grid gap-4 sm:grid-cols-2">
        <label class="field"><span class="label">Type code</span>
          <input class="input h-9 uppercase placeholder:normal-case" name="code" data-tour="panel-type-code" required value="${row?.code}" autocapitalize="characters" spellcheck="false"
            pattern="[A-Za-z][A-Za-z0-9]*(_[A-Za-z0-9]+)*" placeholder="e.g. G2R1" ${row ? "readonly" : "autofocus"}>
          ${row ? "" : html`<span class="text-xs text-muted-foreground">BC panel code if BC sends one</span>`}
        </label>
        <label class="field"><span class="label">Panel type name</span>
          <input class="input h-9" name="label" data-tour="panel-type-label" required value="${row?.label}" placeholder="e.g. G2R1 Lintel & Stiffener" ${row ? "autofocus" : ""}>
        </label>
      </div>
      <label class="field"><span class="label">Description</span>
        <textarea class="textarea w-full" name="description" rows="2" data-tour="panel-type-description">${row?.description}</textarea>
        <span class="text-xs text-muted-foreground">Used as the Product Master name for this panel type. Leave blank to use the name from BC.</span>
      </label>
      ${prefixField("productPrefix", "Product prefix", row?.productPrefix, true, "e.g. PX", "Starts the Product Master code, e.g. PX1004004600XXXXN00")}
      <div class="grid gap-4 sm:grid-cols-2">
        ${prefixField("standardPrefix", "Standard Prefix", row ? panelItemPrefix(row, "standardPrefix") : "", false, "e.g. PS", "BC prefix for lengths listed in Standard lengths")}
        ${prefixField("customPrefix", "Custom Prefix", row ? panelItemPrefix(row, "customPrefix") : "", false, "e.g. PC", "BC prefix at other lengths")}
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <label class="field"><span class="label">Dry Weight (kg/m²)</span>
          <input class="input h-9" name="dryWeightPerM2" data-tour="panel-type-dry-weight" type="number" min="0" step="any" value="${row?.dryWeightPerM2}">
          <span class="text-xs text-muted-foreground">Optional panel type reference. Product weights come from BC.</span>
        </label>
        <label class="field"><span class="label">Density (kg/m³)</span>
          <input class="input h-9" name="densityKgPerM3" data-tour="panel-type-density" type="number" min="0" step="any" value="${row?.densityKgPerM3}">
          <span class="text-xs text-muted-foreground">Leave blank to estimate with the fallback density.</span>
        </label>
      </div>
      ${row ? html`<p class="text-xs text-muted-foreground">The type code and prefixes are fixed after creation.</p>
        <label class="field"><span class="label">Status</span>
          <select class="select h-9" name="status" data-tour="panel-type-status">
            <option value="ACTIVE" ${row.active ? "selected" : ""}>Active</option>
            <option value="INACTIVE" ${row.active ? "" : "selected"}>Inactive</option>
          </select>
          <span class="text-xs text-muted-foreground">Inactive types stay on existing records and are hidden from new selections.</span>
        </label>` : html`<p class="text-xs text-muted-foreground">Each configured prefix is reserved across active and inactive types. Leave both fields blank to use the Product Prefix for standard and custom lengths.</p>`}
      <p class="text-sm text-destructive" role="alert" data-error data-tour="panel-type-error" hidden></p>
      <div class="flex justify-end gap-2">
        <button class="btn" data-variant="outline" type="button" data-tour="panel-type-cancel">Cancel</button>
        <button class="btn" type="submit" data-tour="panel-type-save">Save panel type</button>
      </div>
    </form>`,
  });
  // Basecoat positions the panel against the viewport. Inherit the dialog's compact width.
  dialog.el.firstElementChild.style.setProperty("width", "inherit", "important");
  const form = dialog.body.querySelector("form");
  form.querySelector('[data-tour="panel-type-cancel"]').onclick = () => {
    dialog.close();
    emit("panel-type:closed");
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const weights = {
      dryWeightPerM2: data.dryWeightPerM2 ? Number(data.dryWeightPerM2) : null,
      densityKgPerM3: data.densityKgPerM3 ? Number(data.densityKgPerM3) : null,
    };
    const error = form.querySelector("[data-error]");
    error.hidden = true;
    await lockedBusy(form, async () => {
      try {
        const saved = row ? await api.panelTypes.update(row.code, {
          label: data.label, description: data.description, active: data.status === "ACTIVE", ...weights,
        })
          : await api.panelTypes.create({ ...data, ...weights });
        if (!form.isConnected) return;
        dialog.close();
        toast("success", "Panel type saved");
        onSave(saved);
      } catch (failure) {
        error.textContent = failure.message;
        error.hidden = false;
        emit("panel-type:error", { message: failure.message });
      }
    });
  };
  emit("panel-type:opened", { code: row?.code });
  return dialog;
}
