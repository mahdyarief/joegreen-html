import { searchSelect } from "../../components/search-select.js";
import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { validate, values } from "../../lib/form.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { filterBar, mountFilterBar } from "../../components/filter-bar.js";
import { dataTable } from "../../components/data-table.js";
import { statusBadge } from "../../components/status-badge.js";
import { confirm } from "../../components/confirm.js";
import { sourceControlClass, lockedBusy, field, statusOptions, linkButton, skeleton, queryTools } from "./md-ui.js";
const BASE = "/master-data/user-management";
export default async function Users(el, ctx) {
  if (ctx.path === BASE) return list(el, ctx);
  return userForm(el, ctx);
}
async function list(el, ctx) {
  const q = queryTools(ctx), can = action => auth.has(`master_data.account.${action}`);
  document.title = "User Management | JOE Green";
  el.innerHTML = skeleton();
  try {
    const roles = (await api.roles.list({ roleType: "INTERNAL", page: 1, pageSize: 100 })).data;
    el.innerHTML = html`${pageTitle({ title: "User Management", description: "Control access, roles, and permissions to keep your system secure.", action: can("create") ? html`<a class="btn" href="#${BASE}/add">${icon("plus")}Add New User</a>` : "" })}${filterBar({ statuses: ["ALL","ACTIVE","INACTIVE"], status: ctx.query.get("status") || "ALL", search: ctx.query.get("search") || "", searchPlaceholder: "Search User", selects: [{ id: "roleId", label: "Role", placeholder: "All Roles", value: ctx.query.get("roleId"), options: roles.map(r => ({ value: r.id, label: r.name })) }] })}<div class="p-4 lg:px-6 min-w-0" id="users-table">${skeleton()}</div>`;
    const cleanup = mountFilterBar(el, patch => q.set(patch, true), { debounce: 500 });
    const target = el.querySelector("#users-table");
    async function load() { try { const res = await api.accounts.list({ page: q.page, pageSize: q.pageSize, accountType: "INTERNAL", search: ctx.query.get("search"), status: ctx.query.get("status"), roleId: ctx.query.get("roleId") }); res.data.forEach((r,i) => r.number = (q.page-1)*q.pageSize+i+1); target.innerHTML = dataTable({ ...res, pagination:"simple",pageSizeOptions:res.meta.total>50?[10,20,50,100]:[],showQuickJumper:true, rows: res.data, columns: [
      { title: html`<input type="checkbox" disabled aria-label="Select all users">`, render: () => html`<input type="checkbox" disabled aria-label="Select user">` }, { title: "#", render: r => r.number }, { title: "NAME", render: r => r.fullName }, { title: "EMAIL", render: r => r.email }, { title: "ROLE", render: r => r.Role?.name ?? "-" }, { title: "STATUS", render: r => statusBadge(r.status, { inactive: "destructive" }) }, { title: "ACTIONS", render: r => html`<div class="flex gap-2">${linkButton(`${BASE}/${r.id}`, "Detail", "eye")}${can("update") ? linkButton(`${BASE}/${r.id}/edit`, "Edit", "pencil") : ""}${can("delete") ? html`<button class="btn" data-variant="destructive" data-size="icon-sm" data-delete="${r.id}" aria-label="Delete" title="Delete">${icon("trash")}</button>` : ""}</div>` },
    ] }); } catch (err) { target.innerHTML = html`<p class="text-destructive">Unable to load users.</p>`; toast("error", "Unable to Load Users", err.message); } }
    target.onclick = async e => { const pg = e.target.closest("[data-page]"); if (pg) return q.set({ page: pg.dataset.page }); const b = e.target.closest("[data-delete]"); if (!b || b.disabled || !can("delete")) return; b.disabled = true; if (await confirm()) try { await api.accounts.remove(b.dataset.delete); toast("success", "User Deleted Successfully", "The user has been deleted."); await load(); } catch (err) { toast("error", "Unable to Delete User", err.message || "Failed to delete user. Please try again."); } b.disabled = false; };
    await load(); return cleanup;
  } catch (err) { el.innerHTML = html`<p class="p-5 text-destructive">Unable to load users.</p>`; toast("error", "Unable to Load Users", err.message); }
}
export async function userForm(el, ctx, { customerId } = {}) {
  const isCustomer = customerId != null, isAdd = ctx.path.endsWith("/add"), edit = ctx.path.endsWith("/edit"), readonly = !isAdd && !edit, userId = isCustomer ? ctx.params.userId : ctx.params.id;
  const back = isCustomer ? `/master-data/customer-management/${customerId}?tab=Users` : BASE;
  el.innerHTML = skeleton();
  try {
    const [user, roles, customer] = await Promise.all([isAdd ? null : api.accounts.get(userId), api.roles.list({ roleType: isCustomer ? "EXTERNAL" : "INTERNAL", page: 1, pageSize: 100 }), isCustomer ? api.customers.get(customerId) : null]);
    if (user?.Role && !roles.data.some(role => role.id === user.RoleId)) roles.data.push({ id:user.RoleId,name:user.Role.name });
    const title = isAdd ? "Add New User" : readonly ? user.fullName : "Edit User";
    document.title = `${readonly ? "Detail User" : title} | JOE Green`;
    const fields = [
      { label: "Name", name: "fullName", required: true, message: "Please enter user name", placeholder: "Enter User's Name" },
      { label: "Email", name: "email", type: "email", required: true, message: "Please enter user email", placeholder: "Enter User's Email" },
      { label: "Role", name: "RoleId", options: roles.data.map(r => ({ value: r.id, label: r.name })), required: true, message: "Please select role", placeholder: "Select User's Role" },
      { label: "Status", name: "status", options: statusOptions, required: true, message: "Please select status", placeholder: "Select Status" },
      ...(isCustomer ? [{ label: "Project", name: "ProjectIds", multiple: true, options: customer.Projects.map(p => ({ value: p.id, label: p.name })), placeholder: "Select Project(s)" }] : []),
      { label: isAdd ? "Password" : "New Password", name: "password", type: "password", required: isAdd, message: "Please enter password", placeholder: "Enter User's Password", hint: isAdd ? "" : "Leave blank to keep current" },
      { label: "Confirm Password", name: "confirmPassword", type: "password", required: isAdd, message: "Please confirm password", placeholder: "Enter User's Confirm Password" },
    ];
    el.innerHTML = html`${pageTitle({ title, backUrl: back })}<div class="p-4 lg:px-6 flex flex-col gap-4">${breadcrumb([{ label: "Master Data" }, { label: isCustomer ? "Customer Management" : "User Management", href: back }, { label: title }])}<form class="flex flex-col gap-9" novalidate autocomplete="off"><div class="grid md:grid-cols-2 gap-x-9 gap-y-9">${fields.map(f => field({ ...f, value: user?.[f.name] ?? "", disabled: readonly }))}</div><div class="flex justify-end"><button type="submit" class="btn" ${readonly ? "disabled" : ""}>Save</button></div></form></div>`;
    const form = el.querySelector("form");
    const cleanupProjectPicker = isCustomer ? searchSelect(form.elements.ProjectIds, { placeholder: "Select Project(s)", searchLabel: "Search Projects", triggerClass: sourceControlClass() }) : null;
    function checkPasswords() {
      const p = form.elements.password, c = form.elements.confirmPassword;
      p.setCustomValidity(p.value && p.value.length < 8 ? "Password must be at least 8 characters" : p.value && !/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$/.test(p.value) ? "Password must include uppercase, lowercase, number, and special character" : "");
      c.setCustomValidity(c.value && c.value !== p.value ? "The two passwords do not match" : "");
    }
    form.elements.password.oninput = form.elements.confirmPassword.oninput = () => { checkPasswords(); if (form.querySelector("[aria-invalid=true]")) validate(form); };
    form.onsubmit = async e => {
      e.preventDefault(); if (readonly) return; checkPasswords(); if (!validate(form)) return;
      const body = values(form); if (!(body.password && body.confirmPassword)) { delete body.password; delete body.confirmPassword; }
      if (isCustomer) { body.CustomerId = Number(customerId); body.ProjectIds = [...form.elements.ProjectIds.selectedOptions].map(o => Number(o.value)); }
      await lockedBusy(form, async () => { try {
        await (isAdd ? api.accounts.create(body) : api.accounts.update(userId, body));
        toast("success", isAdd ? "User Created Successfully" : isCustomer ? "User Updated Successfully" : "User Update Successfully", isAdd ? isCustomer ? "The user has been successfully added to this customer." : "The new user has been added to the system." : isCustomer ? "The user’s information has been updated for this customer." : "User has been update to the system."); ctx.navigate(back);
      } catch (err) { toast("error", isAdd ? "Error Creating User" : "Error Updating User", err.message || `Failed to ${isAdd ? "create" : "update"} user.`); } });
    };
    return () => cleanupProjectPicker?.();
  } catch (err) { el.innerHTML = html`<p class="p-5 text-destructive">${err.message}</p>`; toast("error", "Unable to Load User", err.message); }
}
