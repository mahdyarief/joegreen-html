import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { dataTable } from "../../components/data-table.js";
import { emit } from "../../tour/events.js";

export default async function roleNotifications(el) {
  document.title = "Notification Settings | JOE Green";
  const editable = auth.has("master_data.role.update");
  const { roles, events } = await api.notifications.settings();
  const columns = [
    { title: "Role", render: role => html`<span class="font-medium">${role.name}</span>` },
    ...events.map(({ type, label }) => ({
      title: label, className: "text-center",
      render: role => role.settings[type] === null
        ? html`<span class="text-muted-foreground" title="Permission required">—</span>`
        : html`<input type="checkbox" class="size-4 align-middle accent-primary" aria-label="${role.name} · ${label}"
            data-role="${role.id}" data-event="${type}" data-tour="notify-${role.id}-${type}"
            ${role.settings[type] ? "checked" : ""} ${editable ? "" : "disabled"}>`,
    })),
  ];
  el.innerHTML = html`${pageTitle({
    title: "Notification Settings", backUrl: "/master-data/role-management",
    description: "Choose alerts for future orders and updates. Existing notifications stay in each inbox.",
    action: editable ? html`<button class="btn" data-variant="outline" id="defaults">Restore defaults</button>
      <button class="btn" data-tour="notification-save" disabled>Save changes</button>` : "",
  })}
  <div class="p-4 lg:px-6 space-y-3">
    <p class="text-sm">Customer approvers receive alerts for assigned projects. Only the order creator receives rejection alerts.</p>
    ${dataTable({ columns, rows: roles })}
    <p class="text-xs text-muted-foreground">A dash means the role lacks the required permission. Defaults enable every available alert.</p>
  </div>`;
  if (!editable) return;
  const boxes = [...el.querySelectorAll("[data-event]")];
  const save = el.querySelector('[data-tour="notification-save"]');
  const changed = () => boxes.filter(box => box.checked !== box.defaultChecked);
  const sync = () => { save.disabled = !changed().length; };
  boxes.forEach(box => box.onchange = sync);
  el.querySelector("#defaults").onclick = () => {
    boxes.forEach(box => box.checked = true);
    sync();
  };
  save.onclick = async () => {
    const edits = changed().map(({ dataset, checked }) => ({ id: dataset.role, type: dataset.event, checked }));
    const controls = el.querySelectorAll("button, input");
    controls.forEach(input => input.disabled = true);
    try {
      await api.notifications.saveSettings(edits);
      boxes.forEach(box => box.defaultChecked = box.checked);
      toast("success", "Notification settings saved");
      emit("notifications:saved");
    } catch (err) {
      toast("error", "Unable to save settings", err.message);
    } finally {
      controls.forEach(input => input.disabled = false);
      sync();
    }
  };
}
