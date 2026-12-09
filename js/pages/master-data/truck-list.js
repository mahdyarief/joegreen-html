// REFERENCE PAGE: list pattern. Mirrors fe-feat-166/app/routes/_dashboard.master-data.truck._index/*.
// Filters + pagination live in the URL query so reload/back keep them.
import { html, capitalize, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { statusBadge } from "../../components/status-badge.js";
import { confirm } from "../../components/confirm.js";
import { dataTable } from "../../components/data-table.js";
import { imageZoom, initImageZooms } from "../../components/image-zoom.js";

const STATUSES = ["ALL", "ACTIVE", "INACTIVE"];
const SIZES = ["STANDARD", "MEDIUM", "LARGE"];

export default async function TruckListPage(el, { query, navigate, path }) {
  document.title = "Truck | JOE Green";
  const status = query.get("status") ?? "ALL";
  const size = query.get("size") ?? "";
  const page = Math.max(1, Number(query.get("page") ?? 1));
  const pageSize = Math.max(1, Number(query.get("pageSize") ?? 10));
  const setQuery = (patch) => {
    const q = new URLSearchParams(query);
    Object.entries(patch).forEach(([k, v]) => (v ? q.set(k, v) : q.delete(k)));
    navigate(`${path}?${q}`, { replace: true });
  };

  el.innerHTML = html`
    ${pageTitle({
      title: "Truck",
      description: "Manage truck sizes, maximum load and load tolerance.",
      action: auth.has("master_data.truck.create")
        ? html`<a href="#/master-data/truck/add" class="btn">${icon("plus")}Add New Truck</a>`
        : "",
    })}
    <div class="flex flex-col gap-3 border-b px-4 py-4 lg:flex-row lg:items-center lg:px-6">
      <div class="button-group w-fit" role="group" aria-label="Status filter">
        ${STATUSES.map((s) => html`<button type="button" class="btn h-9 text-sm" data-variant="${s === status ? "primary" : "outline"}" aria-pressed="${s === status}" data-status="${s}">${capitalize(s)}</button>`)}
      </div>
      <select class="select h-9 text-sm w-full lg:w-52" id="size" aria-label="Size">
        <option value="">All Size</option>
        ${SIZES.map((s) => html`<option value="${s}" ${s === size ? "selected" : ""}>${capitalize(s)}</option>`)}
      </select>
    </div>
    <div id="table" class="p-4 lg:px-6" aria-busy="true">
      <div class="flex flex-col gap-2">
        ${[0, 1, 2, 3, 4].map(() => html`<div class="skeleton h-12 w-full"></div>`)}
      </div>
    </div>`;

  el.querySelector("[aria-label='Status filter']").addEventListener("click", (e) => {
    const b = e.target.closest("[data-status]");
    if (b) setQuery({ status: b.dataset.status === "ALL" ? "" : b.dataset.status, page: "" });
  });
  el.querySelector("#size").addEventListener("change", (e) => setQuery({ size: e.target.value, page: "" }));

  const tableEl = el.querySelector("#table");
  initImageZooms(tableEl);

  async function load() {
    tableEl.setAttribute("aria-busy", "true");
    try {
      const res = await api.trucks.list({ status: status === "ALL" ? undefined : status, size: size || undefined, page, pageSize });
      tableEl.innerHTML = dataTable({
        rows: res.data,
        meta: res.meta, pagination:"simple",pageSizeOptions:res.meta.total>50?[10,20,50,100]:[],showQuickJumper:true,
        columns: [
          {
            title: "SIZE",
            render: (r) => html`<div class="flex items-center gap-4">
              ${imageZoom({
                src: r.ImageUpload?.url ?? null,
                alt: "truck-image",
                className: "size-12 rounded-md border bg-muted object-contain",
              })}
              ${capitalize(r.size)}
            </div>`,
          },
          { title: "MAXIMUM LOAD (Ton)", render: (r) => r.maxLoadTon },
          { title: "BELOW TOLERANCE (Ton)", render: (r) => r.belowToleranceTon },
          { title: "ABOVE TOLERANCE (Ton)", render: (r) => r.aboveToleranceTon },
          { title: "STATUS", render: (r) => statusBadge(r.status) },
          {
            title: "ACTIONS",
            className: "text-center",
            render: (r) => html`<div class="flex justify-center gap-2">
              <a href="#/master-data/truck/${r.id}" class="btn" data-variant="outline" data-size="icon-sm" title="Detail" aria-label="Detail">${icon("eye")}</a>
              ${auth.has("master_data.truck.update") ? html`<a href="#/master-data/truck/${r.id}/edit" class="btn" data-variant="outline" data-size="icon-sm" title="Edit" aria-label="Edit">${icon("pencil")}</a>` : ""}
              ${auth.has("master_data.truck.delete") ? html`<button type="button" class="btn" data-variant="destructive" data-size="icon-sm" title="Delete" aria-label="Delete" data-delete="${r.id}">${icon("trash")}</button>` : ""}
            </div>`,
          },
        ],
      });
    } catch (err) {
      tableEl.innerHTML = html`<div class="empty p-10"><p>Unable to load trucks.</p></div>`;
      toast("error", "Unable to Load Trucks", err.message);
    } finally {
      tableEl.setAttribute("aria-busy", "false");
    }
  }

  tableEl.addEventListener("click", async (e) => {
    const pg = e.target.closest("[data-page]");
    if (pg) return setQuery({ page: pg.dataset.page });
    const del = e.target.closest("[data-delete]");
    if (!del) return;
    if (!(await confirm())) return;
    try {
      await api.trucks.remove(del.dataset.delete);
      toast("success", "Truck Deleted Successfully", "The truck has been deleted.");
      load();
    } catch (err) {
      toast("error", "Unable to Delete Truck", err.message || "Failed to delete truck. Please try again.");
    }
  });

  await load();
}
