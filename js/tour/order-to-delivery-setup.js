// Mock only: build the upstream records needed when a Journey 1 chapter starts on its own.
import { auth } from "../auth.js";
import { addDays } from "../pages/projects/order-logic.js";
import { allocateLanes, processAutoBundles } from "../pages/inventories/production-planning-logic.js";
import { master, orderData, production } from "../mock/staging-data.js";
import { orders as mockOrders } from "../mock/orders.js";
import { plannedBundlePieces } from "../api/stock-bundle-quantity.js";

// Source: staging tb_order, tb_order_item, tb_project_allowed_product, tb_bc_items and the A1 plan.
const stagedOrder = orderData.orders[0];
const stagedItem = stagedOrder.Items.find(item => item.category === "PANEL");
const project = master.projects.find(row => row.id === stagedOrder.ProjectId);
const orderPanel = master.products.find(product => product.id === stagedItem.ProductMasterId);
const shortItem = master.bcItems.find(item => item.localStatus.productMasterId === orderPanel.id && item.length === orderPanel.minLengthMm);
const accessory = master.products.find(product => product.category === "ACCESSORY" && product.status === "PUBLISHED"
  && project.allowedProducts.some(entry => entry.ProductMasterId === product.id && entry.bsoLineSummary.some(line => line.status === "ACTIVE")));
const plan = production.plannings[0];
const panelWeightKg = orderPanel.dryWeightPerM2 * orderPanel.widthMm * stagedItem.lengthMm / 1e6;
const truckLimitKg = (stagedOrder.truckMaxLoadTon + stagedOrder.truckAboveToleranceTon) * 1000;
export const deliveryExample = {
  projectId: project.id, projectCode: project.code, productId: orderPanel.id, productName: orderPanel.name, productCode: orderPanel.code,
  invalidLength: orderPanel.maxLengthMm + orderPanel.lengthStepMm,
  overloadQuantity: Math.floor(truckLimitKg / panelWeightKg) + 1, truckId: stagedOrder.TruckId,
  length: stagedItem.lengthMm, yardId: plan.YardConfigurationId,
  yardCode: plan.yardCode, laneCode: plan.lanes[0].laneCode, shift: plan.shift,
  po: project.code, accessory, postalCode: stagedOrder.postalCode, laneNote: "Bundle not produced",
};
// Mock only: enter quantities for two bundles within the existing Product Master's bundle range.
export const deliveryPanelLines = [
  { ProductMasterId: orderPanel.id, lengthMm: shortItem.length, itemCode: shortItem.no, quantity: orderPanel.minPcsPerBundle },
  { ProductMasterId: orderPanel.id, lengthMm: stagedItem.lengthMm, itemCode: stagedItem.itemCode, quantity: orderPanel.maxPcsPerBundle },
];
export const adjustableBundle = { planned: orderPanel.maxPcsPerBundle - 1, total: 2 * orderPanel.maxPcsPerBundle - 1 };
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

async function prepareOrder(api, state, quantity) {
  const before = auth.user, projectId = auth.activeProjectId;
  try {
    if (!delivery.orderId) {
      auth.save(await userFor(api, "Customer Creator"), form.projectId);
      delivery.date ??= nextDelivery(await api.orders.config());
      const items = quantity == null
        ? [...deliveryPanelLines, { ProductMasterId: form.accessory.id, quantity: 1 }]
        : [{ ProductMasterId: form.productId, lengthMm: form.length, quantity }];
      const { orders } = await api.orders.create({
        ProjectId: form.projectId, TruckId: form.truckId, fulfillmentMethod: "DELIVERY",
        customerPoBase: form.po, truckCount: 1, orderCreationMode: "COMBINE", deliveryPeriod: "DAY",
        deliveryStartDate: delivery.date, deliveryEndDate: delivery.date,
        shippingName: stagedOrder.shippingName, shippingCompany: stagedOrder.shippingCompany,
        shippingAddress: stagedOrder.shippingAddress, postalCode: stagedOrder.postalCode,
        items,
      });
      delivery.orderId = orders[0].id;
    }
    if (state === "created") return;
    auth.save(await userFor(api, "Admin"));
    if ((await api.orders.get(delivery.orderId)).status === "order_created") {
      auth.save(await userFor(api, "Customer Approver"), form.projectId);
      await api.orders.approval(delivery.orderId, { action: "approve" });
    }
    if (state === "sent") return;
    auth.save(await userFor(api, "Admin"));
    if ((await api.orders.get(delivery.orderId)).status === "order_sent") {
      await api.orders.approval(delivery.orderId, { action: "approve" });
      for (let poll = 0; poll < 3; poll++) await api.orders.bcSoStagingStatus(delivery.orderId);
    }
  } finally { auth.save(before, projectId); }
}

export function setupConfirmationIssue(issue) {
  return async context => {
    await setupDelivery("sent")(context);
    mockOrders.find(row => row.id === delivery.orderId).bcScenario = issue;
  };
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

async function preparePlan(api, quantity) {
  if (delivery.planId) return;
  await prepareOrder(api, "confirmed", quantity);
  const before = auth.user, projectId = auth.activeProjectId;
  try {
    auth.save(await userFor(api, "Admin"));
    await captureReleasedOrder(api);
    const sources = await releasedPlanningSources(api, delivery.orderId);
    const result = processAutoBundles(sources.map(source => ({
      ...source, quantity: source.plannedQty, itemCode: source.itemCodeSnapshot, kind: source.sourceType,
    })));
    const { yardId, laneCode, shift } = form;
    const yard = await api.productionPlannings.yardLanes(yardId, { productionDueDate: delivery.date, shift });
    const lanes = yard.lanes.filter(lane => lane.ready && lane.laneCode === laneCode);
    const allocation = allocateLanes(result, lanes);
    const plan = await api.productionPlannings.create({
      status: "PROCESSED", productionDueDate: delivery.date, shift, YardConfigurationId: yardId,
      sources, lanes: allocation.lanes.filter(lane => lane.bundles.length), unallocated: allocation.unallocated.length,
    });
    delivery.planId = plan.id;
  } finally { auth.save(before, projectId); }
}

export function setupDelivery(state, { quantity, bundlePieces } = {}) {
  return async ({ api, user, handoff }) => {
    Object.assign(delivery, handoff ?? {});
    if (user.permissionType === "EXTERNAL") auth.save(user, form.projectId);
    if (state === "created" || state === "sent") return prepareOrder(api, state, quantity);
    if (state === "released") {
      await prepareOrder(api, "confirmed", quantity);
      await captureReleasedOrder(api);
      return;
    }
    await preparePlan(api, quantity);
    const plan = await api.productionPlannings.get(delivery.planId);
    const [first, second] = plan.bundles;
    // Mock only: scanner journeys start after labels have been issued.
    const labels = plan.bundles.filter(b => b.status === "QR_GENERATED" && !b.qrPrintedAt);
    if (labels.length) await api.productionPlanReports.markQrPrinted(plan.id, labels.map(b => b.id));
    delivery.bundleCode = first.bundleCode;
    delivery.planCode = plan.code;
    delivery.unusedCode = second?.bundleCode;
    const adjustable = plan.bundles.find(bundle => plannedBundlePieces(bundle) === bundlePieces);
    delivery.adjustableCode = adjustable?.bundleCode;
    delivery.stockItemId = (adjustable ?? first).Item.id;
    if (["stocked", "validated"].includes(state) && first.status === "QR_GENERATED") {
      await api.stock.submitMovement("IN", [first.id], await userFor(api, "Loading Team"));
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
