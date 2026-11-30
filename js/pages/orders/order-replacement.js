import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { auth } from "../../auth.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { dataTable } from "../../components/data-table.js";
import { statusBadge, labelize } from "../../components/status-badge.js";
import { formatDate } from "../../lib/format.js";
import { loading, useQuery, typeLabel, date, sortHeader, textFilter, selectFilter, mountFilters, pageRoot } from "./order-ui.js";
import { replacementActions, mountReplacementActions } from "./replacement-actions.js";
export default async function ReplacementList(el, ctx) {
  el = pageRoot(el);
  document.title = "Order Replacement | JOE Green";
  const customer = ctx.path.startsWith("/projects"), state = useQuery(ctx), base = customer ? "/projects/order-history" : "/orders/order-list-and-tracking";
  const active = customer ? (await api.projects.listMine(auth.user)).find(p => Number(p.id) === Number(auth.activeProjectId)) : null;
  el.innerHTML = html`${pageTitle({ title: "Order Replacement", description: customer ? "Submit and manage replacement claims for damaged panels associated with confirmed orders." : "Manage replacement claims for damaged panels associated with confirmed orders.", action: customer && active?.bsoStatus === "IN_PROGRESS" && auth.has("order.replacement_claim.create") ? html`<a class="btn" href="#/projects/order-replacement/create">${icon("plus")}Create Replacement Claim</a>` : "" })}<div class="grid grid-cols-1 lg:grid-cols-2 ${customer ? "xl:grid-cols-5" : "xl:grid-cols-3"} gap-4 border-b p-4 lg:px-12">${textFilter(state, "search", "Search Order ID")}${textFilter(state, "poNumber", "Search Customer PO")}${!customer ? textFilter(state, "companyName", "Search Company Name") : ""}${textFilter(state, "projectName", "Search Project Name")}${selectFilter(state, "type", "All Type", [["PHYSICAL_REPLACEMENT", "Physical Replacement"], ["CREDIT", "Credit"]])}${selectFilter(state, "status", "All Status", ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "REJECTED", "CANCELLED"].map(s => [s, labelize(s)]))}</div><div id="replacement-table" class="p-4 lg:px-12 min-w-0">${loading()}</div>`;
  const target = el.querySelector("#replacement-table"), cleanFilters = mountFilters(el, state); let disposed = false, cleanActions;
  async function load() {
    cleanActions?.(); target.innerHTML = loading();
    try {
      const q = Object.fromEntries(state.query), res = await api.orders.listReplacementClaims({ ...q, projectId: customer ? auth.activeProjectId : undefined, page: state.page, pageSize: state.pageSize, sortBy: q.orderBy ?? "createdAt", sortOrder: q.order ?? "ASC" }); if (disposed) return;
      target.innerHTML = dataTable({ rows: res.data, meta: res.meta, pagination: "simple", pageSizeOptions: res.meta.total > 50 ? [10, 20, 50, 100] : [], columns: [
        { title: "ORDER ID", render: r => html`<a class="text-primary" href="#${base}/${r.OrderId}">${r.Order.orderCode}</a>` }, { title: "CUSTOMER PO", render: r => r.Order.customerPoNumber || "-" }, { title: "REPLACEMENT ORDER ID", render: r => r.code }, { title: "REPLACEMENT TYPE", render: r => labelize(r.type) }, { title: "REPLACEMENT STATUS", render: r => statusBadge(r.status) }, { title: "ORDER TYPE", render: r => typeLabel(r.Order) },
        { title: sortHeader("PROJECT NAME", "projectName"), render: r => r.Order.Project.name }, { title: "PROJECT CODE", render: r => r.Order.Project.code }, ...(!customer ? [{ title: sortHeader("COMPANY NAME", "companyName"), render: r => r.Order.Project.Customer.company }] : []),
        { title: sortHeader("ORDER DATE", "createdAt"), render: r => date(r.Order.createdAt) }, { title: "NUMBER OF TRUCKS", render: r => r.Order.fulfillmentMethod === "SELF_COLLECTION" ? "-" : r.Order.truckCount }, { title: "TRUCK CAPACITY", render: r => r.Order.fulfillmentMethod === "SELF_COLLECTION" ? "-" : `${labelize(r.Order.truckSize)} (${r.Order.truckMaxLoadTon} tons)` }, { title: "DELIVERY PERIOD", render: r => r.Order.deliveryStartDate && r.Order.deliveryEndDate ? `${formatDate(r.Order.deliveryStartDate)} - ${formatDate(r.Order.deliveryEndDate)}` : "-" },
        { title: "ACTIONS", render: r => html`<div class="flex gap-2">${!customer ? replacementActions(r) : ""}<a class="btn" data-variant="outline" data-size="sm" href="#${base}/${r.OrderId}" title="View replacement claim details">${icon("eye")}${customer ? "Detail" : ""}</a></div>` },
      ] }); target.querySelector("table").classList.add(customer ? "min-w-[2200px]" : "min-w-[2800px]"); if (!customer) cleanActions = mountReplacementActions(target, { onChanged: load });
    } catch (err) { toast("error", "Failed", err.message); target.innerHTML = html`<p>${err.message}</p>`; }
  }
  await load(); return () => { disposed = true; cleanFilters(); cleanActions?.(); };
}
