import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { dataTable } from "../../components/data-table.js";
import { openModal } from "../../components/modal.js";
import { pageTitle } from "../../components/page-title.js";
import { statusBadge } from "../../components/status-badge.js";
import { html, toast } from "../../lib/dom.js";
import { PRODUCT_SETTINGS_PATH } from "../../menu.js";
import { emit } from "../../tour/events.js";
import { lockedBusy, skeleton } from "./md-ui.js";
import { panelTypesGuide } from "./panel-types-guide.js";

export default async function PanelTypes(el) {
  document.title = "Panel Types | JOE Green";
  const manage = auth.has("settings.system_setting.manage");
  el.innerHTML = html`${pageTitle({ title: "Panel Types", backUrl: PRODUCT_SETTINGS_PATH, action: manage
    ? html`<button class="btn" type="button" data-tour="panel-type-add">Add panel type</button>` : "" })}
    <div class="flex flex-col gap-4 p-4 lg:px-6">
      ${breadcrumb([{ label: "Master Data" }, { label: "Product Settings", href: PRODUCT_SETTINGS_PATH }, { label: "Panel Types" }])}
      ${manage ? html`<p class="max-w-3xl text-sm text-muted-foreground">Choose <strong>Add panel type</strong>, enter a unique type code and the prefixes for new product and item codes, then save. Use <strong>Edit</strong> to rename, deactivate or reactivate a type. Set the incoming BC prefix in <strong>BC Mapping</strong> and the density in <strong>Concrete Density</strong>.</p>${panelTypesGuide()}` : ""}
      <section data-panel-types>${skeleton()}</section>
    </div>`;
  const target = el.querySelector("[data-panel-types]");
  let rows, dialog;
  try { rows = await api.panelTypes.list(); }
  catch (error) {
    target.innerHTML = html`<p role="alert" class="text-destructive">${error.message}</p>`;
    return;
  }
  if (!target.isConnected) return;

  const columns = [
    { title: "TYPE CODE", render: row => row.code },
    { title: "PANEL TYPE", render: row => row.label },
    { title: "PRODUCT PREFIX", render: row => row.productPrefix },
    { title: "STANDARD ITEM PREFIX", render: row => row.standardPrefix || row.productPrefix },
    { title: "CUSTOM ITEM PREFIX", render: row => row.customPrefix || row.productPrefix },
    { title: "STATUS", render: row => statusBadge(row.active ? "ACTIVE" : "INACTIVE") },
    ...(manage ? [{ title: "ACTIONS", render: row => html`<button class="btn h-6" data-variant="outline" data-size="sm"
      type="button" data-edit-panel-type="${row.code}" data-tour="panel-type-edit-${row.code}" aria-label="Edit ${row.label}">Edit</button>` }] : []),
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
  el.querySelector('[data-tour="panel-type-add"]')?.addEventListener("click", () => edit());
  target.addEventListener("click", event => {
    const code = event.target.closest("[data-edit-panel-type]")?.dataset.editPanelType;
    if (code) edit(rows.find(row => row.code === code));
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
            pattern="[A-Za-z][A-Za-z0-9]*(_[A-Za-z0-9]+)*" placeholder="e.g. G8T10" ${row ? "readonly" : "autofocus"}>
          ${row ? "" : html`<span class="text-xs text-muted-foreground">BC panel code if BC sends one</span>`}
        </label>
        <label class="field"><span class="label">Panel type name</span>
          <input class="input h-9" name="label" data-tour="panel-type-label" required value="${row?.label}" placeholder="e.g. G8T10 Lintel & Stiffener" ${row ? "autofocus" : ""}>
        </label>
      </div>
      ${prefixField("productPrefix", "Product prefix", row?.productPrefix, true, "e.g. PX", "Starts the Product Master code, e.g. PX1004004600XXXXN00")}
      <div class="grid gap-4 sm:grid-cols-2">
        ${prefixField("standardPrefix", "Standard item prefix", row?.standardPrefix, false, "e.g. PS", "BC prefix at 3000/3300/5200/6000 mm")}
        ${prefixField("customPrefix", "Custom item prefix", row?.customPrefix, false, "e.g. PC", "BC prefix at other lengths")}
      </div>
      ${row ? html`<p class="text-xs text-muted-foreground">The type code and prefixes are fixed after creation.</p>
        <label class="field"><span class="label">Status</span>
          <select class="select h-9" name="status" data-tour="panel-type-status">
            <option value="ACTIVE" ${row.active ? "selected" : ""}>Active</option>
            <option value="INACTIVE" ${row.active ? "" : "selected"}>Inactive</option>
          </select>
          <span class="text-xs text-muted-foreground">Inactive types stay on existing records and are hidden from new selections.</span>
        </label>` : html`<p class="text-xs text-muted-foreground">Enter both item prefixes or leave both blank to use the product prefix for all lengths. Example: XS = PX / PS / PC; G8T10 = PG / blank / blank (BC uses PG at every length).</p>`}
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
    const error = form.querySelector("[data-error]");
    error.hidden = true;
    await lockedBusy(form, async () => {
      try {
        const saved = row ? await api.panelTypes.update(row.code, { label: data.label, active: data.status === "ACTIVE" })
          : await api.panelTypes.create(data);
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
