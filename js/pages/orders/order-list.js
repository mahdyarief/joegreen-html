import { html, toast, capitalize } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { api } from "../../api.js";
import { auth } from "../../auth.js";
import { pageTitle } from "../../components/page-title.js";
import { statusBadge, labelize } from "../../components/status-badge.js";
import { dataTable } from "../../components/data-table.js";
import { loading, useQuery, date, typeLabel, deliveryPeriod, sortHeader, mountFilters, textFilter, selectFilter, pageRoot } from "./order-ui.js";
import { mountOrderActions, cancelOrderButton, allowCustomerEditButton } from "./order-actions.js";
import { api as projectApi } from "../../api.js";
export default async function OrderList(el, ctx) {
  el = pageRoot(el);
  const customer = ctx.path.startsWith("/projects"), title = customer ? "Order History" : "Order List & Tracking", base = customer ? "/projects/order-history" : "/orders/order-list-and-tracking";
  document.title = `${title} | JOE Green`;
  const state = useQuery(ctx), active = customer ? (await projectApi.projects.listMine(auth.user)).find(p => Number(p.id) === Number(auth.activeProjectId)) : null;
  const create = customer ? active?.bsoStatus === "IN_PROGRESS" && auth.has("order.order.create") : auth.has("order.order.create_any");
  el.innerHTML = html`${pageTitle({ title, description: customer ? "View past purchases, track delivery progress, and manage your order records easily." : "Track, manage, and process all orders in one place.", action: create ? html`<a class="btn" href="#${customer ? "/projects/create-order" : "/orders/create-order"}">${icon("plus")}Create Order</a>` : "" })}<div class="grid grid-cols-1 ${customer ? "lg:grid-cols-2 xl:grid-cols-3" : "lg:grid-cols-3 xl:grid-cols-5"} gap-4 border-b p-4 lg:px-6">${textFilter(state, "search", "Search Order ID or PO Number")}${!customer ? html`${textFilter(state, "companyName", "Search Company Name")}${textFilter(state, "projectName", "Search Project Name")}` : ""}${selectFilter(state, "orderType", "All Order Type", [["DELIVERY", "Delivery"], ["SELF_COLLECTION", "Self Collection"]])}${selectFilter(state, "status", customer ? "All Order Status" : "Order Status", ["order_created", "order_rejected_by_customer", "order_sent", "order_rejected_by_admin", "order_confirmed", "order_closed", "order_cancelled"].map(s => [s, !customer && s === "order_sent" ? "Incoming Order" : s === "order_closed" ? "Closed" : labelize(s)]))}</div><div class="p-4 lg:px-6 min-w-0" id="order-table">${loading()}</div>`;
  const target = el.querySelector("#order-table"), cleanFilters = mountFilters(el, state);
  let cleanActions, disposed = false;
  async function load() {
    cleanActions?.(); target.innerHTML = loading();
    try {
      const q = Object.fromEntries(state.query), res = await api.orders.list({ ...q, fulfillmentMethod: q.orderType, projectId: customer ? auth.activeProjectId : undefined, sortBy: q.orderBy ?? "createdAt", sortOrder: q.order ?? "ASC", page: state.page, pageSize: state.pageSize }); if (disposed) return;
      const muted = text => html`<span class="block max-w-48 truncate text-xs text-muted-foreground" title="${text}">${text}</span>`;
      // 12 source columns merged into 7 (DESIGN.md rule 6): secondary facts sit muted under the primary value.
      const fulfilment = r => r.fulfillmentMethod === "SELF_COLLECTION" ? typeLabel(r) : html`${typeLabel(r)}${muted(`${r.truckCount} × ${capitalize(r.truckSize)} · ${r.truckMaxLoadTon} t`)}`;
      const columns = [
        { title: "ORDER", className: "whitespace-nowrap", render: r => html`<a class="font-semibold text-primary hover:underline" data-tour="order-link-${r.id}" href="#${base}/${r.id}">${r.orderCode}</a>${muted(r.customerPoNumber ? `PO ${r.customerPoNumber}` : "No customer PO")}` },
      ];
      if (!customer) columns.push({ title: sortHeader("CUSTOMER", "companyName"), className: "whitespace-normal", render: r => html`<span class="font-medium">${r.Project.Customer.company}</span>${muted(`${r.Project.code} · ${r.Project.name}`)}` });
      columns.push({ title: "ORDER TYPE", className: "whitespace-nowrap", render: fulfilment }, { title: sortHeader("ORDER DATE", "createdAt"), className: "whitespace-nowrap", render: r => date(r.createdAt) }, { title: "DELIVERY PERIOD", className: "whitespace-nowrap", render: deliveryPeriod },
        { title: customer ? "ORDER STATUS" : "STATUS", className: "whitespace-nowrap", render: r => statusBadge(r.status, { label: !customer && r.status === "order_sent" ? "Incoming Order" : undefined }) },
        { title: "ACTIONS", className: "w-px whitespace-nowrap", render: r => html`<div class="flex items-center gap-1"><a class="btn" data-variant="outline" data-size="${customer ? "sm" : "icon-sm"}" title="${customer ? r.permissions.canReview ? "Review" : "Detail" : "Order Detail"}" href="#${base}/${r.id}">${icon(r.permissions.canReview && customer ? "pencil" : "eye")}${customer ? r.permissions.canReview ? "Review" : "Detail" : ""}</a>${r.permissions.canEdit && auth.has(customer ? ["order.order.update_own", "order.order.update_project"] : "order.order.update_any") ? html`<a class="btn" data-variant="outline" data-size="${customer ? "sm" : "icon-sm"}" title="Edit Order" href="#${base}/${r.id}/edit">${icon("pencil")}${customer ? "Edit" : ""}</a>` : ""}${!customer && r.permissions.canAllowCustomerEdit ? allowCustomerEditButton(r.id) : ""}${!customer && r.permissions.canCancel ? cancelOrderButton(r.id) : ""}</div>` });
      target.innerHTML = dataTable({ columns, rows: res.data, meta: res.meta, pagination: "simple", pageSizeOptions: res.meta.total > 50 ? [10, 20, 50, 100] : [] }); 
      cleanActions = mountOrderActions(target, { onChanged: load });
    } catch (err) { toast("error", "Failed", err.message); target.innerHTML = html`<p class="text-destructive">${err.message}</p>`; }
  }
  await load(); return () => { disposed = true; cleanFilters(); cleanActions?.(); };
}
