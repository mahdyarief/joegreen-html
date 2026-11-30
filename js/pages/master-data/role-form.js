// Mirrors fe-feat-166/app/routes/_dashboard.master-data.role-management.add/role-form.tsx
import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { validate, values, busy } from "../../lib/form.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { leafIds, nodeState, toggle } from "./role-permission-logic.js";

const ROLE_TYPES = ["INTERNAL", "EXTERNAL"];
const cap = (s) => (s ? s[0] + s.slice(1).toLowerCase() : "");

export function renderRoleForm({ initial = null, disabled = false } = {}) {
  const lockType = Boolean(initial);
  return html`
    <form class="flex flex-col gap-8" novalidate autocomplete="off">
      <div class="grid gap-x-9 gap-y-6 md:grid-cols-2">
        <div class="field">
          <label for="name">Name</label>
          <input id="name" name="name" type="text" class="input" placeholder="Enter Role Name" value="${initial?.name ?? ""}"
            required pattern=".*\\S.*" data-required="Please enter Name" data-invalid="Role name cannot be empty" ${disabled ? "disabled" : ""}>
        </div>
        <div class="field">
          <label for="roleType">Role Type</label>
          <select id="roleType" name="roleType" class="select" required data-required="Please enter Role Type"
            ${disabled || lockType ? "disabled" : ""}>
            <option value="">Select Role Type</option>
            ${ROLE_TYPES.map((t) => html`<option value="${t}" ${initial?.roleType === t ? "selected" : ""}>${cap(t)}</option>`)}
          </select>
        </div>
      </div>
      <div class="card p-0">
        <header class="flex items-center gap-2 border-b px-5 py-4">
          ${icon("shield")}
          <h2 class="text-base font-semibold">Permissions</h2>
        </header>
        <section class="scrollbar scrollbar-thin max-h-[600px] overflow-y-auto p-5">
          <div id="perm-area">
            <div class="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm" role="alert">
              <span class="shrink-0 text-destructive [&_svg]:size-5">${icon("alert")}</span>
              <p>Please select role type to continue.</p>
            </div>
          </div>
        </section>
      </div>
      <div class="flex justify-end">
        <button type="submit" class="btn w-[138px]" ${disabled ? "disabled" : ""}>Save</button>
      </div>
    </form>`;
}

const treeHtml = (nodes, disabled) => html`
  <ul class="flex flex-col gap-1">
    ${nodes.map(
      (n) => html`
        <li>
          ${n.children?.length
            ? html`<details open>
                <summary class="flex cursor-pointer list-none items-center gap-2 rounded-md px-1 py-1 text-sm font-semibold hover:bg-accent">
                  ${icon("chevronDown", 'class="size-4 shrink-0"')}
                  <label class="flex items-center gap-2">
                    <input type="checkbox" class="input" data-group="${n.key}" ${disabled ? "disabled" : ""}>${n.label}
                  </label>
                </summary>
                <div class="ml-3 border-l pl-4">${treeHtml(n.children, disabled)}</div>
              </details>`
            : ""}
          ${n.permissions?.length
            ? html`<ul class="flex flex-col gap-1 ${n.children?.length ? "ml-3 mt-1 border-l pl-4" : ""}">
                ${n.permissions.map(
                  (p) => html`<li>
                    <label class="flex items-center gap-2 rounded-md px-1 py-1 text-sm hover:bg-accent">
                      <input type="checkbox" class="input" data-leaf="${p.id}" data-group-owner="${n.key}" ${disabled ? "disabled" : ""}>
                      <span>${p.label}</span>
                      ${p.description ? html`<span class="text-muted-foreground [&_svg]:size-3.5" title="${p.description}">${icon("info")}</span>` : ""}
                    </label>
                  </li>`,
                )}
              </ul>`
            : ""}
        </li>`,
    )}
  </ul>`;

export function mountRoleForm(el, { initial = null, disabled = false, onSubmit } = {}) {
  const form = el.querySelector("form");
  const area = el.querySelector("#perm-area");
  const typeSelect = form.elements.roleType;
  const checked = new Set(initial?.PermissionIds ?? []);
  const nodes = new Map();
  let tree = [];
  let allNodes = [];

  const indexNodes = (list) => {
    for (const n of list) {
      nodes.set(n.key, n);
      allNodes.push(n);
      if (n.children) indexNodes(n.children);
    }
  };

  const refreshStates = () => {
    for (const group of area.querySelectorAll("[data-group]")) {
      const node = nodes.get(group.dataset.group);
      if (!node) continue;
      const state = nodeState(node, checked);
      group.checked = state === "checked";
      group.indeterminate = state === "indeterminate";
    }
    for (const leaf of area.querySelectorAll("[data-leaf]")) leaf.checked = checked.has(leaf.dataset.leaf);
  };

  const loadTree = async (roleType) => {
    if (!roleType) {
      area.innerHTML = html`<div class="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm" role="alert">
        <span class="shrink-0 text-destructive [&_svg]:size-5">${icon("alert")}</span><p>Please select role type to continue.</p></div>`;
      return;
    }
    area.innerHTML = html`<div class="flex items-center gap-3 py-6 text-sm text-muted-foreground">
      <span class="size-5 animate-spin rounded-full border-2 border-primary border-t-transparent"></span>Please wait while we load permissions.</div>`;
    try {
      const res = await api.permissions.list({ roleType, view: "tree" });
      nodes.clear();
      allNodes = [];
      tree = res.permissionsTree ?? [];
      indexNodes(tree);
      area.innerHTML = tree.length ? treeHtml(tree, disabled) : html`<p class="text-sm text-muted-foreground">No permissions.</p>`;
      refreshStates();
    } catch (err) {
      area.innerHTML = html`<div class="empty"><p>Unable to load permissions.</p></div>`;
      toast("error", "Unable to Load Permissions", err.message);
    }
  };

  area.addEventListener("change", (e) => {
    const group = e.target.closest("[data-group]");
    if (group) {
      const node = nodes.get(group.dataset.group);
      toggle(node, checked, group.checked);
      refreshStates();
      return;
    }
    const leaf = e.target.closest("[data-leaf]");
    if (leaf) {
      if (leaf.checked) checked.add(leaf.dataset.leaf);
      else checked.delete(leaf.dataset.leaf);
      refreshStates();
    }
  });

  typeSelect?.addEventListener("change", () => {
    checked.clear(); // deliberate fix: stale ids from the previous audience are dropped
    loadTree(typeSelect.value);
  });

  const startType = initial?.roleType ?? "";
  if (startType) loadTree(startType);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (disabled) return;
    if (!validate(form)) return;
    const data = values(form);
    const roleType = initial?.roleType ?? data.roleType;
    await busy(form, async () => {
      try {
        await onSubmit({ name: data.name, roleType, PermissionIds: [...checked] });
      } catch (err) {
        toast("error", initial ? "Unable to Update Role" : "Unable to Create Role", err.message);
      }
    });
  });
}

export const roleShell = ({ title, crumb, body }) => html`
  ${pageTitle({ title, backUrl: "/master-data/role-management", backLabel: "Back to Role Management" })}
  <div class="flex flex-col gap-4 px-4 py-5 lg:px-12">
    ${breadcrumb([
      { label: "Master Data", href: "/master-data/role-management" },
      { label: "Role Management", href: "/master-data/role-management" },
      { label: crumb },
    ])}
    <div class="card"><section>${body}</section></div>
  </div>`;

export default async function RoleAddPage(el) {
  document.title = "Add New Role | JOE Green";
  el.innerHTML = roleShell({ title: "Add New Role", crumb: "Add New Role", body: renderRoleForm() });
  mountRoleForm(el, {
    onSubmit: async (payload) => {
      await api.roles.create(payload);
      toast("success", "Role Created Successfully", "The new role has been added to system.");
      const { navigate } = await import("../../router.js");
      navigate("/master-data/role-management");
    },
  });
}
