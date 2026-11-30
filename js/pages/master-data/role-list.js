// Mirrors _dashboard.master-data.role-management._index/{route,role-list,role-list-filter}.tsx
import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { dataTable } from "../../components/data-table.js";
import { confirm } from "../../components/confirm.js";
import { filterBar, mountFilterBar } from "../../components/filter-bar.js";
import { formatDateTime } from "../../lib/format.js";

export default async function RoleListPage(el, { query, navigate, path }) {
  document.title = "Role Management | JOE Green";
  const roleType = query.get("roleType") ?? "ALL";
  const search = query.get("search") ?? "";
  const page = Math.max(1, Number(query.get("page") ?? 1));
  const setQuery = (patch) => {
    const q = new URLSearchParams(query);
    Object.entries(patch).forEach(([k, v]) => (v ? q.set(k, v) : q.delete(k)));
    navigate(`${path}?${q}`, { replace: true });
  };

  el.innerHTML = html`
    ${pageTitle({
      title: "Role Management",
      description: "Manage user roles and permissions",
      action: auth.has("master_data.role.create")
        ? html`<a href="#/master-data/role-management/add" class="btn">${icon("plus")}Add New Role</a>`
        : "",
    })}
    ${filterBar({ statuses: ["ALL", "INTERNAL", "EXTERNAL"], status: roleType, search, searchPlaceholder: "Search Role" })}
    <div id="table" class="p-4 lg:px-12" aria-busy="true">
      ${[0, 1, 2, 3, 4].map(() => html`<div class="skeleton mb-2 h-12 w-full"></div>`)}
    </div>`;

  const stop = mountFilterBar(el, setQuery, { debounce: 500 });
  const tableEl = el.querySelector("#table");

  async function load() {
    try {
      const res = await api.roles.list({
        page,
        pageSize: 10,
        search: search || undefined,
        roleType: roleType === "ALL" ? undefined : roleType,
      });
      tableEl.innerHTML = dataTable({
        rows: res.data,
        meta: res.meta,
        columns: [
          { title: "#", className: "w-12", render: (r) => (page - 1) * 10 + res.data.indexOf(r) + 1 },
          { title: "NAME", render: (r) => r.name },
          { title: "ROLE TYPE", render: (r) => r.roleType },
          { title: "CREATED AT", render: (r) => (r.createdAt ? formatDateTime(r.createdAt) : "-") },
          {
            title: "ACTIONS",
            className: "text-center",
            render: (r) => html`<div class="flex justify-center gap-2">
              <a href="#/master-data/role-management/${r.id}" class="btn" data-variant="outline" data-size="icon-sm" title="Detail" aria-label="Detail">${icon("eye")}</a>
              ${auth.has("master_data.role.update") ? html`<a href="#/master-data/role-management/${r.id}/edit" class="btn" data-variant="outline" data-size="icon-sm" title="Edit" aria-label="Edit">${icon("pencil")}</a>` : ""}
              ${auth.has("master_data.role.delete") ? html`<button type="button" class="btn" data-variant="destructive" data-size="icon-sm" title="Delete" aria-label="Delete" data-delete="${r.id}">${icon("trash")}</button>` : ""}
            </div>`,
          },
        ],
      });
    } catch (err) {
      tableEl.innerHTML = html`<div class="empty p-10"><p>Unable to load roles.</p></div>`;
      toast("error", "Unable to Load Roles", err.message);
    }
  }

  tableEl.addEventListener("click", async (e) => {
    const pg = e.target.closest("[data-page]");
    if (pg) return setQuery({ page: pg.dataset.page });
    const del = e.target.closest("[data-delete]");
    if (!del) return;
    if (!(await confirm())) return;
    try {
      await api.roles.remove(del.dataset.delete);
      toast("success", "Role Deleted Successfully", "The role has been deleted.");
      load();
    } catch (err) {
      toast("error", "Unable to Delete Role", err.message || "Failed to delete role. Please try again.");
    }
  });

  await load();
  return stop;
}
