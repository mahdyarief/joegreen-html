// Master Data → Product Settings → Packing Options: the special packing choices Production Planning offers
// (every plan line takes one). Same layout and permissions as Wire Types.
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { confirm } from "../../components/confirm.js";
import { dataTable } from "../../components/data-table.js";
import { openModal } from "../../components/modal.js";
import { pageTitle } from "../../components/page-title.js";
import { statusBadge } from "../../components/status-badge.js";
import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { PRODUCT_SETTINGS_PATH } from "../../menu.js";
import { lockedBusy, skeleton } from "./md-ui.js";

export default async function PackingOptions(el) {
  document.title = "Packing Options | JOE Green";
  const manage = auth.has("settings.system_setting.manage");
  el.innerHTML = html`${pageTitle({ title: "Packing Options", backUrl: PRODUCT_SETTINGS_PATH, action: manage
    ? html`<button class="btn" type="button" data-add-packing>Add packing option</button>` : "" })}
    <div class="flex flex-col gap-4 p-4 lg:px-6">
      ${breadcrumb([{ label: "Master Data" }, { label: "Product Settings", href: PRODUCT_SETTINGS_PATH }, { label: "Packing Options" }])}
      <p class="text-sm text-muted-foreground">Active options appear in the Packing instruction list of Production Planning.
        Every plan line takes one; new lines start with the option that fits the product's max pcs per bundle.</p>
      <section data-packing-options>${skeleton()}</section>
    </div>`;
  const target = el.querySelector("[data-packing-options]");
  let rows, dialog;
  try { rows = await api.packingOptions.list(); }
  catch (error) {
    target.innerHTML = html`<p role="alert" class="text-destructive">${error.message}</p>`;
    return;
  }
  if (!target.isConnected) return;

  const columns = [
    { title: "PACKING OPTION", render: row => row.label },
    { title: "STATUS", render: row => statusBadge(row.active ? "ACTIVE" : "INACTIVE") },
    ...(manage ? [{ title: "ACTIONS", render: row => html`<div class="flex gap-2">
      <button class="btn h-6" data-variant="outline" data-size="sm" type="button" data-edit-packing="${row.id}" aria-label="Edit ${row.label}">Edit</button>
      <button class="btn size-6 p-0" data-variant="outline" data-size="icon-sm" type="button" data-delete-packing="${row.id}"
        aria-label="Delete ${row.label}" title="Delete ${row.label}">${icon("trash", 'class="size-3.5"')}</button>
    </div>` }] : []),
  ];
  const render = () => { target.innerHTML = dataTable({ rows, columns, empty: "No packing options configured." }); };
  render();

  const edit = row => {
    dialog = openPackingEditor(row, saved => {
      const index = rows.findIndex(item => item.id === saved.id);
      if (index === -1) rows.push(saved); else rows[index] = saved;
      render();
    });
  };
  async function remove(row) {
    if (!await confirm({ title: `Delete ${row.label}?`, description: "Saved plans keep their instruction; new plans can no longer pick it.",
      action: "Delete packing option" }) || !target.isConnected) return;
    try {
      await api.packingOptions.remove(row.id);
      if (!target.isConnected) return;
      rows = rows.filter(item => item.id !== row.id);
      render();
      toast("success", "Packing option deleted");
    } catch (failure) {
      if (target.isConnected) toast("error", "Unable to delete packing option", failure.message);
    }
  }
  el.querySelector("[data-add-packing]")?.addEventListener("click", () => edit());
  target.addEventListener("click", event => {
    const id = Number(event.target.closest("[data-edit-packing]")?.dataset.editPacking);
    if (id) edit(rows.find(row => row.id === id));
    const removing = Number(event.target.closest("[data-delete-packing]")?.dataset.deletePacking);
    if (removing) void remove(rows.find(row => row.id === removing));
  });
  return () => dialog?.close();
}

function openPackingEditor(row, onSave) {
  const dialog = openModal({
    title: row ? `Edit ${row.label}` : "Add packing option",
    size: "sm",
    dismissible: false,
    body: html`<form class="grid gap-4">
      <label class="field"><span class="label">Packing option</span>
        <input class="input h-9" name="label" required value="${row?.label}" placeholder="e.g. 3+3 per bundle" autofocus>
      </label>
      ${row ? html`<label class="field"><span class="label">Status</span>
        <select class="select h-9" name="status">
          <option value="ACTIVE" ${row.active ? "selected" : ""}>Active</option>
          <option value="INACTIVE" ${row.active ? "" : "selected"}>Inactive</option>
        </select>
        <span class="text-xs text-muted-foreground">Inactive options stay on saved plans and are hidden from new selections.</span>
      </label>` : ""}
      <p class="text-sm text-destructive" role="alert" data-error hidden></p>
      <div class="flex justify-end gap-2">
        <button class="btn" data-variant="outline" type="button" data-cancel>Cancel</button>
        <button class="btn" type="submit">Save packing option</button>
      </div>
    </form>`,
  });
  dialog.el.firstElementChild.style.setProperty("width", "inherit", "important");
  const form = dialog.body.querySelector("form");
  form.querySelector("[data-cancel]").onclick = () => dialog.close();
  form.onsubmit = async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const error = form.querySelector("[data-error]");
    error.hidden = true;
    await lockedBusy(form, async () => {
      try {
        const saved = row ? await api.packingOptions.update(row.id, { label: data.label, active: data.status === "ACTIVE" })
          : await api.packingOptions.create(data);
        if (!form.isConnected) return;
        dialog.close();
        toast("success", "Packing option saved");
        onSave(saved);
      } catch (failure) {
        error.textContent = failure.message;
        error.hidden = false;
      }
    });
  };
  return dialog;
}
