import { html, toast } from "../../lib/dom.js";
import { auth } from "../../auth.js";
import { emit } from "../../tour/events.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { mountOrderForm } from "./order-form/order-form.js";
import { buildCreateOrderPayload, getCreateOrderErrorMessage } from "./order-logic.js";
import { pageRoot } from "../orders/order-ui.js";
// Mock only: a sample delivery can start from the customer postal code when the project has no postal code.
export const shippingDefaults = project => ({ shippingName: project.shipToContact ?? "", shippingCompany: project.Customer?.company ?? "", shippingProjectName: project.name ?? "", shippingPhone: project.Customer?.phone ?? "", shippingAddress: project.siteAddress ?? "", postalCode: project.postalCode?.trim() || project.Customer?.postalCode || "", shippingOtherDetails: "" });
export default async function CreateOrder(el, ctx) {
  el = pageRoot(el);
  const list = await api.projects.listMine(auth.user), summary = list.find(p => Number(p.id) === Number(auth.activeProjectId));
  if (!el.isConnected) return;
  if (summary?.bsoStatus !== "IN_PROGRESS") { document.title = "Create Order Unavailable"; el.innerHTML = html`<div class="empty p-10"><h1>Create Order Unavailable</h1><p>This project is completed and can no longer be used to create a new order.</p><a class="btn" href="#/projects/order-history">Back to Order History</a></div>`; return; }
  let project;
  try { project = api.projects.get ? await api.projects.get(summary.id) : summary; } catch (err) { toast("error", "Unable to load project", err.message); el.innerHTML = html`<div class="alert" data-variant="destructive">Unable to load project settings. <a class="btn" href="#/projects/order-history">Back to Order History</a></div>`; return; }
  if (!el.isConnected) return;
  document.title = "Create Order | JOE Green";
  el.innerHTML = html`${pageTitle({ title: "Create Order", description: "Follow the steps below to create your order. You can navigate between completed steps at any time." })}<div id="order-form" class="p-4 lg:px-6 min-w-0"></div>`;
  const form = await mountOrderForm(el.querySelector("#order-form"), { onStepChange: key => emit("order:step", { key }), availableProductsProjectId: project.id, selfCollectionMode: project.selfCollectionMode ?? "NONE", maxLoads: project.maxLoadsPerOrder ?? undefined, shippingDefaults: shippingDefaults(project), onSubmit: async values => {
    try { const result = await api.orders.create(buildCreateOrderPayload(values)); if (!el.isConnected) return; const n = result.orders.length; emit("order:created", result.orders[0]); toast("success", n > 1 ? "Orders Created" : "Order Created", n > 1 ? `${n} orders have been created successfully` : "Your order has been created successfully"); ctx.navigate("/projects/order-history", { replace: true }); }
    catch (err) { toast("error", "Failed to create order", getCreateOrderErrorMessage(err)); }
  } });
  return () => form.destroy();
}
