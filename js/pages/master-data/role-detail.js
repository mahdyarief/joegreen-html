// Mirrors _dashboard.master-data.role-management.$id._index/route.tsx
import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { renderRoleForm, mountRoleForm } from "./role-form.js";

export default async function RoleDetailPage(el, { params }) {
  document.title = "Role Detail | JOE Green";
  el.innerHTML = html`
    ${pageTitle({ title: "Role Detail", backUrl: "/master-data/role-management", backLabel: "Back to Role Management" })}
    <div class="p-4 lg:px-12"><div class="skeleton h-96 w-full"></div></div>`;

  try {
    const role = await api.roles.get(params.id);
    const title = role.name || "Role";
    document.title = `${title} | JOE Green`;
    el.innerHTML = html`
      ${pageTitle({ title, backUrl: "/master-data/role-management", backLabel: "Back to Role Management" })}
      <div class="flex flex-col gap-4 px-4 py-5 lg:px-12">
        ${breadcrumb([
          { label: "Master Data", href: "/master-data/role-management" },
          { label: "Role Management", href: "/master-data/role-management" },
          { label: title },
        ])}
        <div class="card"><section>${renderRoleForm({ initial: role, disabled: true })}</section></div>
      </div>`;
    mountRoleForm(el, { initial: role, disabled: true });
  } catch (err) {
    el.innerHTML = html`
      ${pageTitle({ title: "Role Detail", backUrl: "/master-data/role-management", backLabel: "Back to Role Management" })}
      <div class="p-10"><div class="empty"><p>Role not found.</p></div></div>`;
    toast("error", "Unable to Load Role", err.message);
  }
}
