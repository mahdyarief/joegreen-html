import { html, toast } from "../../lib/dom.js";
import { icon } from "../../lib/icons.js";
import { auth } from "../../auth.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { renderOrderDetail } from "./order-detail-view.js";
import { cancelOrderButton, mountOrderActions, printOrder } from "./order-actions.js";
import { loading, pageRoot } from "./order-ui.js";
export default async function OrderDetail(el, ctx) {
  el = pageRoot(el);
  const customer = ctx.path.startsWith("/projects"), base = customer ? "/projects/order-history" : "/orders/order-list-and-tracking";
  if (customer && ctx.query.has("pid")) {
    const pid = Number(ctx.query.get("pid"));
    if (!auth.user?.projectIds?.includes(pid)) { document.title = "403"; el.innerHTML = html`<div class="empty p-10"><h1>403</h1><p>Sorry, you are not authorized to access this project.</p><a class="btn" href="#${base}">Back to Order History</a></div>`; return; }
    const changed = Number(auth.activeProjectId) !== pid;
    auth.setProject(pid); const q = new URLSearchParams(ctx.query); q.delete("pid");
    if (changed) (await import("../../router.js")).resetLayout();
    ctx.navigate(`${ctx.path}${q.size ? `?${q}` : ""}`, { replace: true }); return;
  }
  let cleanBody, cleanActions, interval, disposed = false;
  async function load() {
    cleanBody?.(); cleanActions?.(); clearInterval(interval);
    el.innerHTML = html`<div class="p-4 lg:px-6">${loading()}</div>`;
    try {
      const order = await api.orders.get(ctx.params.id); if (disposed || !el.isConnected) return;
      const active = customer ? (await api.projects.listMine(auth.user)).find(p => Number(p.id) === Number(auth.activeProjectId)) : null;
      const bc = !customer && auth.has("order.order.approve_admin") && order.status === "order_sent" ? await api.orders.bcSoStagingStatus(order.id) : null;
      if (disposed || !el.isConnected) return;
      document.title = `ORDER ID ${order.orderCode} | JOE Green`;
      const planningLink = !customer && order.planningSalesOrderId && auth.has("inventory.sales_order_planning_monitor.read")
        ? html`<a class="btn" data-variant="outline" href="#/inventories/sales-order-planning-monitor/${order.planningSalesOrderId}">View Planning</a>`
        : "";
      el.innerHTML = html`${pageTitle({ title: `ORDER ID ${order.orderCode}`, backUrl: base, action: html`<div class="flex flex-wrap gap-2 print:hidden">${planningLink}${auth.has("order.order.print_detail") && (!customer || order.status === "order_confirmed") ? html`<button class="btn" data-variant="outline" id="print-order">${icon("printer")}Print</button>` : ""}${!customer && order.permissions.canCancel ? cancelOrderButton(order.id, { showLabel: true }) : ""}${customer && order.status === "order_confirmed" && active?.bsoStatus === "IN_PROGRESS" && auth.has("order.replacement_claim.create") ? html`<a class="btn" data-variant="outline" href="#/projects/order-replacement/create?order=${order.id}__${order.orderCode}" data-tour="order-submit-replacement">${icon("send")}Submit Replacement Claim</a>` : ""}</div>` })}<div class="p-4 lg:px-6 flex flex-col gap-4 min-w-0"><nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-2 text-xs uppercase"><a class="text-muted-foreground" href="#${base}">${customer ? "ORDER HISTORY" : "ORDER MANAGEMENT"}</a><span aria-hidden="true">›</span><span>ORDER ID ${order.orderCode} <span class="text-muted-foreground break-all">(PO: ${order.customerPoNumber ?? "-"})</span></span></nav><div id="order-body" class="min-w-0"></div></div>`;
      el.querySelector("#print-order")?.addEventListener("click", () => printOrder(order.id));
      cleanActions = mountOrderActions(el, { onChanged: load });
      cleanBody = await renderOrderDetail(el.querySelector("#order-body"), order, { isBcProcessing: bc?.isProcessing, onChanged: load });
      if (bc?.isProcessing) interval = setInterval(async () => { try { const next = await api.orders.bcSoStagingStatus(order.id); if (!disposed && !next.isProcessing) { clearInterval(interval); load(); } } catch (err) { clearInterval(interval); toast("error", "Unable to Check Confirmation Status", err.message); } }, 3000);
    } catch (err) { document.title = "Order Not Found | JOE Green"; toast("error", "Failed", err.message); el.innerHTML = html`<div class="empty p-10"><h1>${customer ? "404" : "Order not found"}</h1><p>${customer ? "Sorry, the requested order could not be found." : err.message}</p><a class="btn" href="#${base}">${customer ? "Back to Order History" : "Back to Order List"}</a></div>`; }
  }
  await load(); return () => { disposed = true; clearInterval(interval); cleanBody?.(); cleanActions?.(); };
}
