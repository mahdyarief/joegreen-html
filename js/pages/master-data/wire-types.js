// Master Data → Product Settings → Wire Types (MD-11): the wire type catalog read by Product Master and BC import.
// Same layout and permissions as Panel Types.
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
import { emit } from "../../tour/events.js";
import { lockedBusy, skeleton } from "./md-ui.js";
import { wireTypesGuide } from "./wire-types-guide.js";

export default async function WireTypes(el) {
  document.title = "Wire Types | JOE Green";
  const manage = auth.has("settings.system_setting.manage");
  el.innerHTML = html`${pageTitle({ title: "Wire Types", backUrl: PRODUCT_SETTINGS_PATH, action: manage
    ? html`<button class="btn" type="button" data-tour="wire-type-add">Add wire type</button>` : "" })}
    <div class="flex flex-col gap-4 p-4 lg:px-6">
      ${breadcrumb([{ label: "Master Data" }, { label: "Product Settings", href: PRODUCT_SETTINGS_PATH }, { label: "Wire Types" }])}
      ${manage ? wireTypesGuide() : ""}
      <section data-wire-types>${skeleton()}</section>
    </div>`;
  const target = el.querySelector("[data-wire-types]");
  let rows, dialog;
  try { rows = await api.wireTypes.list(); }
  catch (error) {
    target.innerHTML = html`<p role="alert" class="text-destructive">${error.message}</p>`;
    return;
  }
  if (!target.isConnected) return;

  const columns = [
    { title: "TYPE CODE", render: row => row.code },
    { title: "WIRE TYPE", render: row => row.label },
    { title: "PRODUCT TAIL", render: row => html`<span class="font-mono">${row.usesWireCode ? `${row.tail} + wire code (${row.tail}30)` : row.tail}</span>` },
    { title: "STATUS", render: row => statusBadge(row.active ? "ACTIVE" : "INACTIVE") },
    ...(manage ? [{ title: "ACTIONS", render: row => html`<div class="flex gap-2">
      <button class="btn h-6" data-variant="outline" data-size="sm" type="button"
        data-edit-wire-type="${row.code}" data-tour="wire-type-edit-${row.code}" aria-label="Edit ${row.label}">Edit</button>
      ${row.seeded ? "" : html`<button class="btn size-6 p-0" data-variant="outline" data-size="icon-sm" type="button"
        data-delete-wire-type="${row.code}" aria-label="Delete ${row.label}" title="Delete ${row.label}">${icon("trash", 'class="size-3.5"')}</button>`}
    </div>` }] : []),
  ];
  const render = () => { target.innerHTML = dataTable({ rows, columns, empty: "No wire types configured." }); };
  render();

  const edit = row => {
    dialog = openWireTypeEditor(row, saved => {
      const index = rows.findIndex(item => item.code === saved.code);
      if (index === -1) rows.push(saved);
      else rows[index] = saved;
      render();
      target.querySelector(`[data-edit-wire-type="${CSS.escape(saved.code)}"]`)?.focus({ preventScroll: true });
      emit("wire-type:saved", { code: saved.code, active: saved.active });
    });
  };
  async function remove(row) {
    const confirmed = await confirm({
      title: `Delete ${row.label}?`,
      description: `Delete the ${row.tail} tail from the Wire Types catalog.`,
      action: "Delete wire type",
    });
    if (!confirmed || !target.isConnected) return;
    try {
      await api.wireTypes.remove(row.code);
      if (!target.isConnected) return;
      rows = rows.filter(item => item.code !== row.code);
      render();
      el.querySelector('[data-tour="wire-type-add"]')?.focus();
      toast("success", "Wire type deleted");
    } catch (failure) {
      if (target.isConnected) toast("error", "Unable to delete wire type", failure.message);
    }
  }
  el.querySelector('[data-tour="wire-type-add"]')?.addEventListener("click", () => edit());
  target.addEventListener("click", event => {
    const code = event.target.closest("[data-edit-wire-type]")?.dataset.editWireType;
    if (code) edit(rows.find(row => row.code === code));
    const removing = event.target.closest("[data-delete-wire-type]")?.dataset.deleteWireType;
    if (removing) void remove(rows.find(row => row.code === removing));
  });
  return () => dialog?.close();
}

function openWireTypeEditor(row, onSave) {
  const fixed = row ? "disabled" : "";
  const dialog = openModal({
    title: row ? `Edit ${row.label}` : "Add wire type",
    size: "sm",
    dismissible: false,
    body: html`<form class="grid gap-4">
      <div class="grid gap-4 sm:grid-cols-2">
        <label class="field"><span class="label">Type code</span>
          <input class="input h-9 uppercase placeholder:normal-case" name="code" data-tour="wire-type-code" required value="${row?.code}" autocapitalize="characters" spellcheck="false"
            pattern="[A-Za-z][A-Za-z0-9]*(_[A-Za-z0-9]+)*" placeholder="e.g. REAR" ${row ? "readonly" : "autofocus"}>
        </label>
        <label class="field"><span class="label">Wire type name</span>
          <input class="input h-9" name="label" data-tour="wire-type-label" required value="${row?.label}" placeholder="e.g. Rear" ${row ? "autofocus" : ""}>
        </label>
      </div>
      <label class="field"><span class="label">Product tail</span>
        <select class="select h-9" name="usesWireCode" data-tour="wire-type-usesWireCode" ${fixed}>
          <option value="true" ${row?.usesWireCode !== false ? "selected" : ""}>Wired, Wire Code (e.g. F30, F45)</option>
          <option value="false" ${row?.usesWireCode === false ? "selected" : ""}>Non Wire, Fixed Tail (e.g. N00, N0V)</option>
        </select>
      </label>
      <label class="field"><span class="label">Letter or fixed tail</span>
        <input class="input h-9 uppercase placeholder:normal-case" name="tail" data-tour="wire-type-tail" required value="${row?.tail}" maxlength="4" pattern="[A-Za-z][A-Za-z0-9]{0,3}"
          placeholder="e.g. F" spellcheck="false" ${row ? "readonly" : ""}>
        ${row ? "" : html`<span class="text-xs text-muted-foreground">For Wired, enter the letter (F for F30 and F45). For Non Wire, enter the full tail (N00 or N0V).</span>`}
      </label>
      ${row ? html`<p class="text-xs text-muted-foreground">The type code and tail are fixed after creation.</p>
        <label class="field"><span class="label">Status</span>
          <select class="select h-9" name="status" data-tour="wire-type-status">
            <option value="ACTIVE" ${row.active ? "selected" : ""}>Active</option>
            <option value="INACTIVE" ${row.active ? "" : "selected"}>Inactive</option>
          </select>
          <span class="text-xs text-muted-foreground">Inactive types stay on existing products and are hidden from new selections.</span>
        </label>` : ""}
      <p class="text-sm text-destructive" role="alert" data-error data-tour="wire-type-error" hidden></p>
      <div class="flex justify-end gap-2">
        <button class="btn" data-variant="outline" type="button" data-cancel data-tour="wire-type-cancel">Cancel</button>
        <button class="btn" type="submit" data-tour="wire-type-save">Save wire type</button>
      </div>
    </form>`,
  });
  dialog.el.firstElementChild.style.setProperty("width", "inherit", "important");
  const form = dialog.body.querySelector("form");
  form.querySelector("[data-cancel]").onclick = () => {
    dialog.close();
    emit("wire-type:closed");
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const error = form.querySelector("[data-error]");
    error.hidden = true;
    await lockedBusy(form, async () => {
      try {
        const saved = row ? await api.wireTypes.update(row.code, { label: data.label, active: data.status === "ACTIVE" })
          : await api.wireTypes.create(data);
        if (!form.isConnected) return;
        dialog.close();
        toast("success", "Wire type saved");
        onSave(saved);
      } catch (failure) {
        error.textContent = failure.message;
        error.hidden = false;
        emit("wire-type:error", { message: failure.message });
      }
    });
  };
  emit("wire-type:opened", { code: row?.code });
  return dialog;
}
