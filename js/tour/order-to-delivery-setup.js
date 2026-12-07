// Mock only: build the upstream records needed when a Journey 1 chapter starts on its own.
import { auth } from "../auth.js";
import { addDays } from "../pages/projects/order-logic.js";
import { allocateLanes, processAutoBundles } from "../pages/inventories/production-planning-logic.js";

// Project 1 and its allowed product come from js/mock/projects.js and js/mock/products.js.
// The PO uses the seeded Project Code. Quantities and length are sample order inputs.
export const deliveryExample = {
  projectId: 1, productId: "product-2", productName: "XS Panel 2", truckId: "trk-01",
  length: 500, quantity: 24, yardId: "yard-2", po: "PRJ-0001",
  laneNote: "Bundle not produced",
};
// XS Panel 2 starts at 500 mm and uses 50 mm increments (js/mock/products.js).
export const deliveryPanelLines = [deliveryExample.length, 550].map(lengthMm => ({
  ProductMasterId: deliveryExample.productId, lengthMm, quantity: deliveryExample.quantity / 2,
}));
export const delivery = {};
const form = deliveryExample;

async function userFor(api, name) {
  const role = (await api.auth.roles()).find(role => role.name === name);
  return api.auth.demoUser(role.id);
}

function nextDelivery(config, days = 1) {
  let date = config.earliestDeliveryDate;
  while (true) {
    const blackout = config.BlackoutDates.find(row => date <= row.endDate && addDays(date, days - 1) >= row.startDate);
    if (!blackout) return date;
    date = addDays(blackout.endDate, 1);
  }
}

export async function startDelivery({ api, user }) {
  auth.save(user, form.projectId);
  const config = await api.orders.config();
  delivery.date = nextDelivery(config);
  delivery.week = nextDelivery(config, 7);
  delivery.today = config.currentDateBusiness;
  delivery.maxLoads = (await api.projects.get(form.projectId)).maxLoadsPerOrder ?? 20;
}

async function prepareOrder(api, state, { quantity = form.quantity, panelLines, progress = delivery } = {}) {
  const before = auth.user, projectId = auth.activeProjectId;
  try {
    if (!progress.orderId) {
      auth.save(await userFor(api, "Customer Creator"), form.projectId);
      progress.date ??= nextDelivery(await api.orders.config());
      const { orders } = await api.orders.create({
        ProjectId: form.projectId, TruckId: form.truckId, fulfillmentMethod: "DELIVERY",
        customerPoBase: form.po, truckCount: 1, orderCreationMode: "COMBINE", deliveryPeriod: "DAY",
        deliveryStartDate: progress.date, deliveryEndDate: progress.date,
        items: panelLines ?? [{ ProductMasterId: form.productId, lengthMm: form.length, quantity }],
      });
      progress.orderId = orders[0].id;
    }
    if (state === "created") return;
    if (!before || before.permissionType !== "INTERNAL") auth.save(await userFor(api, "Admin"));
    if ((await api.orders.get(progress.orderId)).status === "order_created") {
      auth.save(await userFor(api, "Customer Approver"), form.projectId);
      await api.orders.approval(progress.orderId, { action: "approve" });
    }
    if (state === "sent") return;
    auth.save(await userFor(api, "Admin"));
    if ((await api.orders.get(progress.orderId)).status === "order_sent") {
      await api.orders.approval(progress.orderId, { action: "approve" });
      for (let poll = 0; poll < 3; poll++) await api.orders.bcSoStagingStatus(progress.orderId);
    }
  } finally { auth.save(before, projectId); }
}

export async function captureReleasedOrder(api) {
  const order = await api.orders.get(delivery.orderId);
  if (order.status !== "order_confirmed" || !order.bcSalesOrderNo) throw new Error("Confirm the order in Business Central before planning.");
  delivery.so = order.bcSalesOrderNo;
  delivery.date = order.deliveryStartDate;
}

async function releasedPlanningSources(api, orderId) {
  const order = await api.orders.get(orderId);
  const rows = await api.productionPlannings.salesOrderLines(order.id);
  return rows.map(row => ({
    id: `so-${row.id}`, sourceType: "SO", OrderId: order.id, OrderItemId: row.id, ProductMasterId: row.ProductMasterId,
    itemCodeSnapshot: row.itemCode, productNameSnapshot: row.snapProductName, orderCode: order.bcSalesOrderNo,
    customerPoNumber: order.customerPoNumber, Project: order.Project, Customer: order.Project.Customer,
    lengthMm: row.lengthMm, thicknessMm: row.thicknessMm, diameterMm: row.diameterMm,
    widthMm: row.snapWidthMm, dryWeightPerM2: row.snapDryWeightPerM2,
    minPcsPerBundle: row.minPcsPerBundle, maxPcsPerBundle: row.maxPcsPerBundle, plannedQty: row.qtyRemainingToPlan,
  }));
}

// Mock only: create the second Sales Order without changing the plan and QR carried to the mobile chapters.
export async function setupAdditionalPlanningSources(api, date, panelLines) {
  const progress = { date };
  await prepareOrder(api, "confirmed", { panelLines, progress });
  return releasedPlanningSources(api, progress.orderId);
}

async function preparePlan(api, { quantity, yardId, laneCode, shift, panelLines }) {
  if (delivery.planId) return;
  await prepareOrder(api, "confirmed", { quantity, panelLines });
  const before = auth.user, projectId = auth.activeProjectId;
  try {
    auth.save(await userFor(api, "Admin"));
    await captureReleasedOrder(api);
    const sources = await releasedPlanningSources(api, delivery.orderId);
    const result = processAutoBundles(sources.map(source => ({
      ...source, quantity: source.plannedQty, itemCode: source.itemCodeSnapshot, kind: source.sourceType,
    })));
    const yard = await api.productionPlannings.yardLanes(yardId, { productionDueDate: delivery.date, shift });
    const lanes = yard.lanes.filter(lane => lane.ready && (!laneCode || lane.laneCode === laneCode));
    const allocation = allocateLanes(result, lanes);
    const plan = await api.productionPlannings.create({
      status: "PROCESSED", productionDueDate: delivery.date, shift, YardConfigurationId: yardId,
      sources, lanes: allocation.lanes.filter(lane => lane.bundles.length), unallocated: allocation.unallocated.length,
    });
    delivery.planId = plan.id;
  } finally { auth.save(before, projectId); }
}

export function setupDelivery(state, { quantity, bundlePieces, yardId = form.yardId, laneCode, shift = "DAY", panelLines } = {}) {
  return async ({ api, user, handoff }) => {
    Object.assign(delivery, handoff ?? {});
    if (user.permissionType === "EXTERNAL") auth.save(user, form.projectId);
    if (state === "created" || state === "sent") return prepareOrder(api, state, { quantity, panelLines });
    if (state === "released") {
      await prepareOrder(api, "confirmed", { quantity, panelLines });
      await captureReleasedOrder(api);
      return;
    }
    await preparePlan(api, { quantity, yardId, laneCode, shift, panelLines });
    const plan = await api.productionPlannings.get(delivery.planId);
    delivery.bundleCode = plan.bundles[0].bundleCode;
    delivery.planCode = plan.code;
    delivery.unusedCode = plan.bundles[1]?.bundleCode;
    delivery.adjustableCode = plan.bundles.find(bundle => bundle.piecesCount === bundlePieces)?.bundleCode;
    delivery.stockItemId = plan.bundles[0].Item.id;
    if (["stocked", "validated"].includes(state) && plan.bundles[0].status === "QR_GENERATED") {
      await api.stock.submitMovement("IN", [plan.bundles[0].id], await userFor(api, "Warehouse"));
    }
    if (state === "validated") {
      const report = await api.productionPlanReports.get(plan.id);
      const lane = report.lanes.find(lane => lane.canValidate);
      if (!lane) return;
      const before = auth.user, projectId = auth.activeProjectId;
      try {
        auth.save(await userFor(api, "Admin"));
        await api.productionPlanReports.validateLane(plan.id, lane.id, { note: form.laneNote, expectedStockInBundles: lane.stockInBundles });
      } finally { auth.save(before, projectId); }
    }
  };
}
