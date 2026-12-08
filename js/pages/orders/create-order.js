import { html, toast } from "../../lib/dom.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { mountOrderForm } from "../projects/order-form/order-form.js";
import { buildCreateOrderPayload, getCreateOrderErrorMessage } from "../projects/order-logic.js";
import { shippingDefaults } from "../projects/create-order.js";
import { mountCustomerProjectSection } from "./customer-project-section.js";
import { pageRoot } from "./order-ui.js";
export default async function CreateAdminOrder(el, ctx) {
  el = pageRoot(el);
  document.title = "Create Order | JOE Green";
  el.innerHTML = html`${pageTitle({ title: "Create Order", description: "Follow the steps below to create your order. You can navigate between completed steps at any time." })}<div class="p-4 lg:px-6 flex flex-col gap-6 min-w-0"><div id="admin-order-steps" class="min-w-0"></div><div id="customer-project"></div><div id="admin-order-form" class="min-w-0"></div></div>`;
  let wizard, selector, selection = {}, token = 0, disposed = false;
  async function mount(next) {
    if (disposed || !el.isConnected) return;
    selection = next; const current = ++token; wizard?.destroy();
    const container = document.createElement("div"); container.className = "min-w-0"; el.querySelector("#admin-order-form").replaceChildren(container);
    const candidate = await mountOrderForm(container, { stepsHost: el.querySelector("#admin-order-steps"), availableProductsProjectId: next.projectId, informationContext: { CustomerId: next.customerId, ProjectId: next.projectId }, selfCollectionMode: next.project?.selfCollectionMode ?? "NONE", maxLoads: next.project?.maxLoadsPerOrder ?? undefined, shippingDefaults: next.project ? shippingDefaults(next.project) : {}, informationNextDisabled: next.loading || Boolean(next.error), validateInformation: () => selector?.validate() ?? false, useProfileShippingDefaults: false, onStepChange: key => { if (current === token && !disposed) el.querySelector("#customer-project").hidden = key !== "information"; },
      onSubmit: async values => {
        if (!selection.projectId || !selection.project) return toast("error", "Project Required", "Please select a customer and project to continue.");
        try { const result = await api.orders.create(buildCreateOrderPayload(values, selection.projectId)); if (disposed || !el.isConnected) return; const n = result.orders.length; toast("success", n > 1 ? "Orders Created" : "Order Created", n > 1 ? `${n} orders have been created successfully` : "Your order has been created successfully"); ctx.navigate("/orders/order-list-and-tracking", { replace: true }); }
        catch (err) { toast("error", "Failed to create order", getCreateOrderErrorMessage(err)); }
      } });
    if (disposed || current !== token) candidate.destroy(); else wizard = candidate;
  }
  selector = await mountCustomerProjectSection(el.querySelector("#customer-project"), next => mount(next));
  await mount({});
  return () => { disposed = true; ++token; selector.destroy(); wizard?.destroy(); };
}
