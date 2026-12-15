import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { formatDateTime } from "../../lib/format.js";
import { validate, values } from "../../lib/form.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { dataTable } from "../../components/data-table.js";
import { filterBar, mountFilterBar } from "../../components/filter-bar.js";
import { confirm } from "../../components/confirm.js";
import { lockedBusy, field, skeleton, queryTools, linkButton } from "./md-ui.js";
import { leafIds, nodeState, toggle } from "./role-permission-logic.js";
import { emit } from "../../tour/events.js";
const BASE = "/master-data/role-management";
export default async function Roles(el, ctx) {
  if (ctx.path === BASE) return list(el, ctx);
  const add = ctx.path.endsWith("/add"), edit = ctx.path.endsWith("/edit"), readonly = !add && !edit;
  el.innerHTML = skeleton();
  try {
    const role = add ? null : await api.roles.get(ctx.params.id), checked = new Set(role?.PermissionIds ?? []);
    const title = add ? "Add New Role" : role.name || "Edit Role";
    document.title = `${title} | JOE Green`;
    el.innerHTML = html`${pageTitle({ title, backUrl: BASE })}<div class="p-4 lg:px-6 flex flex-col gap-4">${breadcrumb([{ label: "Master Data" }, { label: "Role Management", href: BASE }, { label: edit ? "Edit Role" : title }])}<form class="flex flex-col gap-6" novalidate><div class="grid gap-4 md:grid-cols-2">${field({ label: "Name", name: "name", value: role?.name ?? "", placeholder: "Enter Role Name", required: true, message: "Please enter Name", disabled: readonly })}${field({ label: "Role Type", name: "roleType", value: role?.roleType ?? "", placeholder: "Select Role Type", required: true, message: "Please enter Role Type", disabled: !add, options: [{ value: "INTERNAL", label: "Internal" }, { value: "EXTERNAL", label: "External" }] })}</div><div class="card"><header><h2 class="flex items-center gap-2">${icon("shield", 'class="size-4 shrink-0"')}Permissions</h2></header><section id="permission-tree" class="max-h-[600px] overflow-y-auto"></section></div><div class="flex justify-end"><button class="btn" type="submit" data-tour="role-save" ${readonly ? "disabled" : ""}>Save</button></div></form></div>`;
    const form = el.querySelector("form"), target = el.querySelector("#permission-tree"); let tree = [], treeToken = 0;
    form.elements.name?.setAttribute("data-tour", "role-name");
    form.elements.roleType?.setAttribute("data-tour", "role-type");
    const nodes = new Map();
    function markup(node) {
      nodes.set(node.key, node);
      return html`<li><details open><summary class="flex items-center gap-2 py-2"><label class="flex items-center gap-2"><input type="checkbox" data-group="${node.key}" ${readonly ? "disabled" : ""}>${node.label}</label></summary><ul class="border-l pl-6 ml-2">${(node.children ?? []).map(markup)}${(node.permissions ?? []).map(p => html`<li class="py-2"><label class="flex items-center gap-2"><input type="checkbox" data-leaf="${p.id}" data-tour="role-perm-${p.id}" ${checked.has(p.id) ? "checked" : ""} ${readonly ? "disabled" : ""}>${p.label}<span title="${p.description ?? ""}" tabindex="0">ⓘ</span></label></li>`)}</ul></details></li>`;
    }
    function sync() { target.querySelectorAll("[data-group]").forEach(input => { const s = nodeState(nodes.get(input.dataset.group), checked); input.checked = s === "checked"; input.indeterminate = s === "indeterminate"; }); target.querySelectorAll("[data-leaf]").forEach(input => input.checked = checked.has(input.dataset.leaf)); }
    async function loadTree(type) { const token = ++treeToken; if (!type) { target.innerHTML = html`<div class="alert" data-variant="destructive">Please select role type to continue.</div>`; return; } target.innerHTML = html`<p class="animate-pulse">Please wait while we load permissions.</p>`; const result = await api.permissions.list({ roleType: type, view: "tree" }); if (token !== treeToken) return; tree = result.permissionsTree; nodes.clear(); target.innerHTML = html`<ul>${tree.map(markup)}</ul>`; sync(); emit("role:permissions-loaded", { roleType: type }); }
    await loadTree(role?.roleType);
    form.elements.roleType.onchange = () => { checked.clear(); loadTree(form.elements.roleType.value).catch(err => toast("error", "Unable to load permissions", err.message)); };
    target.onchange = e => { if (readonly) return; const input = e.target; if (input.dataset.group) toggle(nodes.get(input.dataset.group), checked, input.checked); else if (input.dataset.leaf) input.checked ? checked.add(input.dataset.leaf) : checked.delete(input.dataset.leaf); sync(); };
    form.onsubmit = async e => { e.preventDefault(); if (readonly) return; form.elements.name.setCustomValidity(form.elements.name.value && !form.elements.name.value.trim() ? "Role name cannot be empty" : ""); if (!validate(form)) return; const body = { ...values(form), PermissionIds: [...checked] }; if (!add) delete body.roleType; await lockedBusy(form, async () => { try { await (add ? api.roles.create(body) : api.roles.update(role.id, body)); toast("success", add ? "Role Created Successfully" : "Role Updated Successfully", add ? "The new role has been added to system." : "The role information has been updated."); ctx.navigate(BASE); } catch (err) { toast("error", add ? "Unable to Create Role" : "Unable to Update Role", err.message); } }); };
  } catch (err) { el.innerHTML = html`<p class="p-5 text-destructive">${err.message}</p>`; toast("error", "Unable to Load Role", err.message); }
}
async function list(el, ctx) {
  document.title = "Role Management | JOE Green"; const q = queryTools(ctx), can = action => auth.has(`master_data.role.${action}`);
  el.innerHTML = html`${pageTitle({ title: "Role Management", description: "Manage user roles and permissions", action: html`<a href="#${BASE}/notifications" class="btn" data-variant="outline" data-tour="role-notifications">${icon("bell")}Notification Settings</a>${can("create") ? html`<a href="#${BASE}/add" class="btn" data-tour="role-add">${icon("plus")}Add New Role</a>` : ""}` })}${filterBar({ statuses: ["ALL","INTERNAL","EXTERNAL"], status: ctx.query.get("roleType") || "ALL", search: ctx.query.get("search") || "", searchPlaceholder: "Search Role" })}<div id="roles-table" class="p-4 lg:px-6 min-w-0">${skeleton()}</div>`;
  const cleanup = mountFilterBar(el, patch => { if ("status" in patch) { patch.roleType = patch.status; delete patch.status; } q.set(patch, true); }, { debounce: 500 });
  const target = el.querySelector("#roles-table");
  async function load() { try { const res = await api.roles.list({ page: q.page, pageSize: q.pageSize, search: ctx.query.get("search"), roleType: ctx.query.get("roleType") }); res.data.forEach((r,i) => r.number = (q.page-1)*q.pageSize+i+1); target.innerHTML = dataTable({ rows: res.data, meta: res.meta, pagination:"simple",pageSizeOptions:res.meta.total>50?[10,20,50,100]:[],showQuickJumper:true, columns: [{ title: "#", render: r => r.number }, { title: "NAME", render: r => r.name }, { title: "ROLE TYPE", render: r => r.roleType }, { title: "CREATED AT", render: r => formatDateTime(r.createdAt) }, { title: "ACTIONS", render: r => html`<div class="flex gap-2">${linkButton(`${BASE}/${r.id}`,"Detail","eye")}${can("update") ? linkButton(`${BASE}/${r.id}/edit`,"Edit","pencil") : ""}${can("delete") ? html`<button class="btn" data-size="icon-sm" data-variant="destructive" data-delete="${r.id}" aria-label="Delete" title="Delete">${icon("trash")}</button>` : ""}</div>` }] }); } catch (err) { target.innerHTML = html`<p>Unable to load roles.</p>`; toast("error","Unable to Load Roles",err.message); } }
  target.onclick = async e => { const pg = e.target.closest("[data-page]"); if (pg) return q.set({ page: pg.dataset.page }); const b = e.target.closest("[data-delete]"); if (!b || b.disabled || !can("delete")) return; b.disabled = true; if (await confirm()) try { await api.roles.remove(b.dataset.delete); toast("success","Role Deleted Successfully","The role has been deleted."); await load(); } catch (err) { toast("error","Unable to Delete Role",err.message || "Failed to delete role. Please try again."); } b.disabled = false; };
  await load(); return cleanup;
}
