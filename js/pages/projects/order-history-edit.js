import { html, toast } from "../../lib/dom.js";
import { auth } from "../../auth.js";
import { api } from "../../api.js";
import { pageTitle } from "../../components/page-title.js";
import { breadcrumb } from "../../components/breadcrumb.js";
import { mountOrderForm } from "./order-form/order-form.js";
import { buildCreateOrderPayload } from "./order-logic.js";
import { pageRoot, loading } from "../orders/order-ui.js";

export default async function EditOrder(el, ctx) {
  el = pageRoot(el);
  const internal = auth.user?.permissionType === "INTERNAL", back = internal ? "/orders/order-list-and-tracking" : "/projects/order-history";
  document.title = "Edit Order | JOE Green";
  el.innerHTML = html`<div class="p-4 lg:px-6">${loading()}</div>`;
  let form, project, projectLoading = true, projectError = null, disposed = false, request = 0;
  try {
    const order = await api.orders.get(ctx.params.id);
    if (!el.isConnected) return;
    if (!order.permissions.canEdit) return ctx.navigate("/403", { replace: true });
    const canBc = order.permissions.canEditBcRelevantFields, canTruck = order.permissions.canEditTruckFields, self = order.fulfillmentMethod === "SELF_COLLECTION", preserve = !canBc && !canTruck;
    const map = r => ({ ...r.ProductMaster, id: r.ProductMasterId, key: r.id, category: r.category, code: r.itemCode ?? r.snapProductCode, itemCodeRef: r.snapProductCode, name: r.snapProductName, displaySpecification: r.snapDisplaySpecification, length: r.lengthMm, quantity: r.quantity, totalWeight: r.totalWeightKg, widthMm: preserve ? r.snapWidthMm : r.ProductMaster.widthMm, dryWeightPerM2: preserve ? r.snapDryWeightPerM2 : r.ProductMaster.dryWeightPerM2, unitWeightKg: r.snapUnitWeightKg });
    const initialValues = {
      customerPoSuffix: order.customerPoSuffix, customerPoNumber: order.customerPoNumber,
      information: { selfCollection: self, TruckId: order.TruckId, truckMaxLoadTon: order.truckMaxLoadTon, truckBelowToleranceTon: order.truckBelowToleranceTon, truckAboveToleranceTon: order.truckAboveToleranceTon, truckSize: order.truckSize, numberOfTrucks: order.truckCount ?? 1, deliveryPeriod: order.deliveryPeriod, deliveryStartDate: order.deliveryStartDate, accessoryCollectionDate: order.accessoryCollectionDate, deliveryEndDate: order.deliveryEndDate, isLorryCrane: order.lorryCrane, customerPO: order.customerPoSuffix ? order.customerPoBase ?? "" : order.customerPoNumber ?? "", orderCreationMode: "COMBINE" },
      product: { items: order.Items.filter(r => r.category === "PANEL").map(map) }, accessories: { items: order.Items.filter(r => r.category === "ACCESSORY").map(map) },
      shippingAddress: { shippingName: order.shippingName, shippingCompany: order.shippingCompany, shippingProjectName: order.Project.name, shippingPhone: order.shippingPhone, shippingAddress: order.shippingAddress, postalCode: order.postalCode, shippingOtherDetails: order.shippingOtherDetails },
    };
    el.innerHTML = html`${pageTitle({ title: "Edit Order", description: "Follow the steps below to update your order. You can navigate between completed steps at any time." })}<div class="p-4 lg:px-6 flex flex-col gap-4 min-w-0">${breadcrumb([{ label: internal ? "ORDER MANAGEMENT" : "ORDER HISTORY", href: back }, { label: "EDIT ORDER" }])}<div id="fulfillment-alert"></div><div id="order-form" class="min-w-0"></div></div>`;
    const fulfillmentOptions = () => ({ maxLoads: Math.max(project?.maxLoadsPerOrder ?? 20, order.truckCount ?? 1), selfCollectionMode: project?.selfCollectionMode ?? (self ? "BOTH" : "NONE"), fulfillmentReadOnly: canBc && (projectLoading || Boolean(projectError)), informationNextDisabled: canBc && (projectLoading || Boolean(projectError)) });
    function renderProjectState() {
      if (disposed || !el.isConnected) return;
      const target = el.querySelector("#fulfillment-alert");
      target.innerHTML = !canBc || !projectLoading && !projectError ? "" : html`<div class="alert"><h2>${projectLoading ? "Loading project fulfillment settings" : "Project fulfillment settings are unavailable"}</h2><p>Fulfillment changes and continuing from Information are disabled until settings for this order's project are available. Your draft is retained.</p>${projectError ? html`<button class="btn" data-variant="outline" id="retry-project">Retry</button>` : ""}</div>`;
      target.querySelector("#retry-project")?.addEventListener("click", loadProject);
      form?.update(fulfillmentOptions());
    }
    async function loadProject() {
      const current = ++request; projectLoading = true; projectError = null; renderProjectState();
      try { const result = await api.projects.get(order.ProjectId); if (disposed || current !== request || !el.isConnected) return; project = result; }
      catch (err) { if (disposed || current !== request) return; projectError = err; }
      finally { if (!disposed && current === request) { projectLoading = false; renderProjectState(); } }
    }
    const projectPending = loadProject();
    form = await mountOrderForm(el.querySelector("#order-form"), {
      initialValues, canEditBcRelevantFields: canBc, canEditTruckFields: canTruck, availableProductsProjectId: order.ProjectId, ...fulfillmentOptions(),
      onSubmit: async values => {
        if (disposed || !el.isConnected) return;
        if (canBc && (projectLoading || projectError)) return toast("error", "Project fulfillment settings are unavailable", "Load settings for this order's project before saving. Your draft is retained.");
        if (!values.information.deliveryStartDate || !values.information.deliveryEndDate) return toast("error", "Delivery dates are unavailable", "Return to Information and enter valid start and end dates.");
        const payload = buildCreateOrderPayload(values, order.ProjectId);
        payload.deliveryStartDate = values.information.deliveryStartDate; payload.deliveryEndDate = values.information.deliveryEndDate;
        if (!canBc) { payload.fulfillmentMethod = order.fulfillmentMethod; delete payload.customerPoBase; payload.items = order.Items.map((r, i) => ({ ProductMasterId: r.ProductMasterId, lengthMm: r.lengthMm, quantity: r.quantity, displayOrder: i + 1 })); }
        if (!canTruck) { payload.TruckId = order.TruckId; payload.truckCount = order.truckCount; }
        if (!order.customerPoSuffix || values.information.customerPO === order.customerPoBase) delete payload.customerPoBase;
        payload.isRevisionSubmit = ["order_rejected_by_admin", "order_rejected_by_customer"].includes(order.status);
        try { await api.orders.update(order.id, payload); if (disposed || !el.isConnected) return; toast("success", "Order Updated", "Your order has been updated successfully."); ctx.navigate(back, { replace: true }); }
        catch (err) { if (!disposed) toast("error", "Failed to create update", err.message); }
      },
    });
    await projectPending; renderProjectState();
    return () => { disposed = true; ++request; form.destroy(); };
  } catch (err) {
    if (!el.isConnected) return;
    toast("error", "Failed", err.message); el.innerHTML = html`<div class="empty p-10"><h1>Order not found</h1><a class="btn" href="#${back}">Back</a></div>`;
  }
}
