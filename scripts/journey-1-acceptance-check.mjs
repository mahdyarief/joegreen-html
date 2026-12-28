// Journey 1 acceptance against the same mock APIs that power Free Use and the guide.
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { api } from "../js/api.js";
import { auth } from "../js/auth.js";
import { syncClosedSalesOrders } from "../js/api/released-sales-orders.js";
import { stagedProductionOutputFailures } from "../js/mock/bc-production-output.js";
import { addDays, buildCreateOrderPayload } from "../js/pages/projects/order-logic.js";
import { allocateLanes, processAutoBundles } from "../js/pages/inventories/production-planning-logic.js";
import { master, orderData } from "../js/mock/staging-data.js";
import { delivery, deliveryExample, startDelivery } from "../js/tour/order-to-delivery-setup.js";

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key),
};
const roles = await api.auth.roles();
const demo = name => api.auth.demoUser(roles.find(role => role.name === name).id);
const [admin, creator, warehouse] = await Promise.all(["Admin", "Customer Creator", "Loading Team"].map(demo));

await startDelivery({ api, user: creator });
const orderPayload = (orderCreationMode, numberOfTrucks) => buildCreateOrderPayload({
  information: { numberOfTrucks, orderCreationMode, deliveryPeriod: "WEEK", deliveryStartDate: delivery.week,
    deliveryEndDate: addDays(delivery.week, 6), TruckId: deliveryExample.truckId, customerPO: `${deliveryExample.po}-${orderCreationMode}-${numberOfTrucks}` },
  product: { items: [{ id: deliveryExample.productId, length: deliveryExample.length, quantity: 2 }] },
  accessories: { items: [] }, shippingAddress: {},
}, deliveryExample.projectId);

for (const mode of ["COMBINE", "REPEAT", "SPLIT"]) {
  for (const loads of [1, 2, delivery.maxLoads]) {
    const { orders } = await api.orders.create(orderPayload(mode, loads));
    const saved = await Promise.all(orders.map(order => api.orders.get(order.id)));
    assert.equal(saved.length, mode === "SPLIT" ? loads : 1);
    assert.equal(new Set(saved.map(order => order.customerPoNumber)).size, saved.length);
    for (const order of saved) {
      assert.equal(order.truckCount, mode === "SPLIT" ? 1 : loads);
      assert.equal(order.Items[0].quantity, mode === "REPEAT" ? 2 * loads : 2);
      assert.equal(order.deliveryEndDate, addDays(delivery.week, 6));
    }
  }
  await assert.rejects(api.orders.create(orderPayload(mode, delivery.maxLoads + 1)), /Maximum/);
}
const payload = { ...orderPayload("COMBINE", 1), customerPoBase: `${deliveryExample.po}-COMBINE-1-date` };
await assert.rejects(api.orders.create({ ...payload, deliveryStartDate: delivery.today }), /Earliest delivery date/);
const config = await api.orders.config();
const blackout = config.BlackoutDates.find(row => row.startDate > config.earliestDeliveryDate);
if (blackout) {
  await assert.rejects(api.orders.create({
    ...payload, deliveryStartDate: addDays(blackout.startDate, -1), deliveryEndDate: addDays(blackout.startDate, 5),
  }), /Delivery period overlaps/);
}
console.log("PASS Journey 1 order modes, 1/2/cap/cap+1, weekly dates, lead time and blackout overlap");

const candidate = master.projects.flatMap(project => project.allowedProducts.map(entry => ({
  project, product: master.products.find(row => row.id === entry.ProductMasterId), entry,
}))).find(({ product, project, entry }) => product?.maxPcsPerBundle === 8 && project.bsoStatus === "IN_PROGRESS"
  && entry.bsoLineSummary.some(line => line.status === "ACTIVE"));
async function releaseOrder(project, product, date, quantity, lengthMm = product.maxLengthMm) {
  auth.save({ ...creator, projectIds: [project.id] }, project.id);
  const { orders: [row] } = await api.orders.create({
    ProjectId: project.id, TruckId: deliveryExample.truckId, truckCount: 1, fulfillmentMethod: "DELIVERY",
    deliveryPeriod: "DAY", deliveryStartDate: date, deliveryEndDate: date, orderCreationMode: "COMBINE",
    customerPoBase: `${project.code}-J1-${Math.random().toString(36).slice(2, 8)}`, items: [{ ProductMasterId: product.id, quantity, lengthMm }],
  });
  const approver = await demo("Customer Approver");
  auth.save({ ...approver, projectIds: [project.id] }, project.id);
  await api.orders.approval(row.id, { action: "approve" });
  auth.save(admin);
  await api.orders.approval(row.id, { action: "approve" });
  for (let attempt = 0; attempt < 3; attempt++) await api.orders.bcSoStagingStatus(row.id);
  return api.orders.get(row.id);
}
let planCount = 0;
async function preparePlan() {
  const date = addDays(delivery.date, planCount++ * 2), { project, product } = candidate;
  const order = await releaseOrder(project, product, date, 14);
  const [item] = await api.productionPlannings.salesOrderLines(order.id);
  const source = { ...item, id: crypto.randomUUID(), sourceType: "SO", OrderId: order.id, OrderItemId: item.id,
    itemCodeSnapshot: item.itemCode, productNameSnapshot: item.snapProductName, widthMm: item.snapWidthMm, dryWeightPerM2: item.snapDryWeightPerM2,
    orderCode: order.bcSalesOrderNo, Project: order.Project, Customer: order.Project.Customer, plannedQty: item.qtyRemainingToPlan };
  const yardId = deliveryExample.yardId;
  const yard = await api.productionPlannings.yardLanes(yardId, { productionDueDate: date, shift: "DAY" });
  const allocation = allocateLanes(processAutoBundles([{ ...source, quantity: source.plannedQty }]), yard.lanes);
  assert.equal(allocation.unallocated.length, 0);
  const created = await api.productionPlannings.create({ status: "PROCESSED", YardConfigurationId: yardId,
    productionDueDate: date, shift: "DAY", sources: [source], lanes: allocation.lanes });
  const plan = await api.productionPlannings.get(created.id);
  await api.productionPlanReports.markQrPrinted(plan.id, plan.bundles.map(b => b.id));
  const bundle = await api.stock.lookupBundle(plan.bundles.find(row => row.piecesCount === 6).bundleCode);
  const stock = await api.stock.item(bundle.Item.id);
  const orders = await api.productionPlannings.salesOrderCandidates({ productionDueDate: date, search: order.bcSalesOrderNo, pageSize: 100 });
  assert.equal(orders.meta.total, 0, "fully planned SO is no longer an eligible source");
  return { plan, bundle, item: stock, date, so: order.bcSalesOrderNo, orderId: order.id };
}

const short = await preparePlan();
const { bundle, plan, item } = short;
const [unused] = plan.bundles.filter(row => row.id !== bundle.id);
const submitQty = (bundle, piecesCount, reason, actor = warehouse) => api.stock.submitMovement("IN", [bundle.id], actor, {
  [bundle.id]: { piecesCount, reason },
});
const scanMoves = ({ bundle, plan }) => api.stock.inventoryMovements({ itemId: bundle.Item.id, search: plan.code });
const remaining = async orderId => (await api.productionPlannings.salesOrderLines(orderId))[0].qtyRemainingToPlan;
const originalReport = await api.productionPlanReports.get(plan.id);
assert.equal(originalReport.stockInBundles, 0);
assert.equal(originalReport.qrBundles.filter(row => row.status === "QR_GENERATED").length, 2);
const withoutAdjust = { ...warehouse, permissions: warehouse.permissions.filter(code => code !== "inventory.repacking.create") };
assert.equal((await api.stock.lookupBundle(bundle.bundleCode, withoutAdjust)).canChangeQuantity, false);
for (const [qty, reason, actor] of [[5, ""], [0, "Incorrect qty"], [100, "Above product max"], [5, "Missing piece", withoutAdjust]]) {
  const result = await submitQty(bundle, qty, reason, actor);
  assert.equal(result.results[0].reason, "QUANTITY_ADJUSTMENT_INVALID");
}
assert.equal((await api.stock.item(item.id)).stockPcs, item.stockPcs);
assert.equal(await remaining(short.orderId), 0);
assert.equal((await api.stock.submitMovement("OUT", [unused.id], warehouse)).failedCount, 1);
await assert.rejects(api.stock.submitMovement("IN", [bundle.id, bundle.id], warehouse), /unique bundles/);

stagedProductionOutputFailures.add(bundle.id);
assert.equal((await submitQty(bundle, 5, "One piece missing at packing")).successCount, 1);
assert.equal((await api.stock.item(item.id)).stockPcs, item.stockPcs + 5);
assert.equal(await remaining(short.orderId), 1);
const [allocated] = (await api.salesOrderPlanningMonitors.lines(short.orderId)).data;
assert.deepEqual([allocated.planningStatus, allocated.allocations[0].allocatedQty, allocated.allocations[0].returnedPcs,
  allocated.allocations[0].currentPlannedPcs], ["PARTIAL", 14, 1, 13]);
await wait(650);
const [intake] = (await scanMoves(short)).records;
assert.equal(intake.bcProductionEntryOutbox.status, "FAILED");
assert.equal(intake.bcProductionEntryOutbox.bcProdOrderNo, bundle.bcProdOrderNo);
assert.deepEqual([intake.quantityChange.previous, intake.quantityChange.actual, intake.quantityChange.returnedPcs,
  intake.quantityChange.reason, intake.CreatedByAccount.id], [6, 5, 1, "One piece missing at packing", warehouse.id]);
await api.stock.retryBcProductionEntry(intake.id);
await assert.rejects(async () => api.stock.retryBcProductionEntry(intake.id), /Only a failed/);
await wait(650);
const [posted] = (await scanMoves(short)).records;
assert.equal(posted.bcProductionEntryOutbox.status, "SUCCESS");
assert.equal((await scanMoves(short)).count, 1);
assert.equal((await api.stock.item(item.id)).stockPcs, item.stockPcs + 5);

const beforeValidation = await api.productionPlanReports.get(plan.id);
assert.equal(beforeValidation.lanes[0].returnedPcs, 1);
assert.equal(beforeValidation.lanes[0].pendingPcs, unused.piecesCount);
await api.productionPlanReports.validateLane(plan.id, beforeValidation.lanes[0].id, {
  note: deliveryExample.laneNote, expectedStockInBundles: 1,
});
assert.equal(await remaining(short.orderId), plan.totalPcs - 5);
const [after] = (await api.salesOrderPlanningMonitors.lines(short.orderId)).data;
assert.equal(after.allocations[0].returnedPcs, plan.totalPcs - 5, "partial bundle and unscanned bundle are returned once each");
assert.equal((await api.stock.submitMovement("IN", [unused.id], warehouse)).failedCount, 1);
assert.equal((await api.stock.undoPreview(intake.id)).eligibility.canUndo, false);
assert.equal((await api.stock.submitMovement("OUT", [bundle.id], warehouse)).successCount, 1);
assert.equal((await api.stock.submitMovement("OUT", [bundle.id], warehouse)).failedCount, 1);
const report = await api.productionPlanReports.get(plan.id);
assert.deepEqual([report.plannedBundles, report.stockInBundles, report.stockOutBundles, report.invalidBundles], [2, 1, 1, 1]);
assert.equal(report.lanes[0].returnedPcs, unused.piecesCount + 1);
assert.equal(report.lanes[0].pendingPcs, 0);
assert.equal((await api.stock.item(item.id)).stockPcs, item.stockPcs);
console.log("PASS Journey 1 short count, permission, reason, max, retry idempotency, cancellation and shared stock");

const extra = await preparePlan();
// Undo is allowed only before the BC output is sent, so hold the mock clock while it is pending.
const realNow = Date.now, scannedAt = realNow();
Date.now = () => scannedAt;
assert.equal((await submitQty(extra.bundle, 7, "One extra piece packed", admin)).successCount, 1);
assert.equal(await remaining(extra.orderId), 0);
assert.equal((await api.stock.item(extra.item.id)).stockPcs, extra.item.stockPcs + 7);
const [add] = (await scanMoves(extra)).records;
assert.equal((await api.stock.undoPreview(add.id)).eligibility.canUndo, true);
await api.stock.undoStockMovement({ stockMovementId: add.id, reasonCode: "WRONG_QUANTITY" });
Date.now = realNow;
await assert.rejects(async () => api.stock.undoStockMovement({ stockMovementId: add.id, reasonCode: "WRONG_QUANTITY" }), /latest eligible/);
const restored = await api.stock.lookupBundle(extra.bundle.bundleCode);
assert.deepEqual([restored.status, restored.piecesCount], ["QR_GENERATED", 6]);
assert.equal(await remaining(extra.orderId), 0);
const [reversal, original] = (await scanMoves(extra)).records;
assert.equal(reversal.undoOf.id, original.id);
assert.equal(original.undoneBy.id, reversal.id);
assert.equal((await api.stock.item(extra.item.id)).stockPcs, extra.item.stockPcs);

const today = new Date().toISOString().slice(0, 10), dateFrom = today, dateTo = today, timezone = "UTC";
const allScans = await api.stock.scanHistory({ dateFrom, dateTo, timezone, pageSize: 100 });
assert(allScans.data.some(row => row.id === add.id));
assert(!allScans.data.some(row => row.id === reversal.id));
const adminScans = await api.stock.scanHistory({ dateFrom, dateTo, timezone, pageSize: 100, userId: admin.id });
assert(adminScans.data.every(row => row.CreatedByAccount.id === admin.id));
auth.save({ ...warehouse, id: "test-scan-history-own", permissions: [...warehouse.permissions, "inventory.scan_report.read_own"] });
assert.equal((await api.stock.scanHistory({ dateFrom, dateTo, timezone, userId: admin.id })).data.length, 0);
auth.save(admin);

const night = await api.productionPlannings.yardLanes(plan.YardConfigurationId, { productionDueDate: short.date, shift: "NIGHT" });
const day = await api.productionPlannings.yardLanes(plan.YardConfigurationId, { productionDueDate: short.date, shift: "DAY" });
const laneId = plan.lanes[0].BcResourceId;
const sameSlotLane = day.lanes.find(lane => lane.BcResourceId === laneId);
const reusableLane = night.lanes.find(lane => lane.BcResourceId === laneId);
assert.equal(sameSlotLane.ready, false);
assert.equal(sameSlotLane.occupied, true);
assert.equal(reusableLane.ready, true);
assert.equal(reusableLane.thicknessMm, undefined);
const previousProduct = plan.sources[0];
const stagedOrder = orderData.orders[0];
const otherProject = master.projects.find(row => row.id === stagedOrder.ProjectId);
const otherProduct = master.products.find(row => row.id === stagedOrder.Items[0].ProductMasterId);
const legacyOrder = await releaseOrder(otherProject, otherProduct, short.date, 2, stagedOrder.Items[0].lengthMm);
const newProduct = (await api.productionPlannings.salesOrderLines(legacyOrder.id)).find(line => line.ProductMasterId !== previousProduct.ProductMasterId
  && line.qtyRemainingToPlan >= 2);
assert.ok(newProduct, "released SO contains a different Product ID available to plan");
const { lengthMm, thicknessMm, diameterMm, snapWidthMm, snapDryWeightPerM2, minPcsPerBundle, maxPcsPerBundle } = newProduct;
const newSource = {
  id: crypto.randomUUID(), sourceType: "SO", ProductMasterId: newProduct.ProductMasterId,
  OrderId: legacyOrder.id, OrderItemId: newProduct.id, orderCode: legacyOrder.bcSalesOrderNo,
  productNameSnapshot: newProduct.snapProductName, itemCodeSnapshot: newProduct.itemCode,
  lengthMm, thicknessMm, diameterMm, widthMm: snapWidthMm, dryWeightPerM2: snapDryWeightPerM2,
  minPcsPerBundle, maxPcsPerBundle, plannedQty: 1,
};
const allocation = allocateLanes(processAutoBundles([{ ...newSource, quantity: newSource.plannedQty }]), [reusableLane]);
assert.equal(allocation.unallocated.length, 0);
const request = {
  status: "PROCESSED", productionDueDate: short.date, shift: "DAY", YardConfigurationId: plan.YardConfigurationId,
  sources: [newSource], lanes: allocation.lanes, unallocated: 0,
};
assert.throws(() => api.productionPlannings.create(request), /already exists for this production date, shift and yard/);
await api.productionPlannings.create({ ...request, shift: "NIGHT" });
await api.productionPlannings.create({ ...request, productionDueDate: addDays(short.date, 1) });
for (const [date, shift, product] of [[short.date, "DAY", previousProduct], [short.date, "NIGHT", newProduct], [addDays(short.date, 1), "DAY", newProduct]]) {
  const usage = await api.productionPlanReports.laneUsage({ yardId: plan.YardConfigurationId, productionDueDate: date, shift });
  const lane = usage.find(row => row.BcResourceId === laneId);
  assert.deepEqual([lane.thicknessMm, lane.diameterMm], [product.thicknessMm, product.diameterMm]);
}
const eligible = () => api.productionPlannings.salesOrderCandidates({ productionDueDate: short.date, search: short.so });
assert.equal((await eligible()).meta.total, 1);
assert.equal((await api.salesOrderPlanningMonitors.list({ search: short.so })).meta.total, 1);
syncClosedSalesOrders([short.so]);
syncClosedSalesOrders([short.so]);
assert.equal((await eligible()).meta.total, 0);
assert.equal((await api.salesOrderPlanningMonitors.list({ search: short.so })).meta.total, 0);
await assert.rejects(api.productionPlannings.salesOrderLines(short.orderId), /open order/);
assert.equal((await api.orders.get(short.orderId)).status, "order_closed");
assert.equal((await api.orders.get(short.orderId)).permissions.canEdit, false);
assert.equal((await api.orders.list({ status: "order_closed" })).data[0].id, short.orderId);
assert.equal((await api.orders.listLogs(short.orderId)).data.filter(row => row.toStatus === "order_closed").length, 1);
console.log("PASS Journey 1 extra count, Undo, restricted scan history, lane exclusivity and closed SO audit");

const repack = await preparePlan();
const sourceBundle = repack.bundle;
const openingStock = repack.item.stockPcs;
await api.stock.submitMovement("IN", [sourceBundle.id], warehouse);
const group = {
  ProductMasterId: sourceBundle.ProductMaster.id, sourceLengthMm: sourceBundle.Item.lengthMm,
  sourceBundleIds: [sourceBundle.id],
  results: [{ lengthMm: sourceBundle.Item.lengthMm, bundles: [{ qty: 1, piecesCount: 5 }] }],
};
await assert.rejects(api.adjustments.create({ groups: [group] }, warehouse), /reason/);
assert.equal((await api.stock.lookupBundle(sourceBundle.bundleCode)).status, "IN_STOCK");
const reason = "One panel cracked during handling.";
const adjustment = await api.adjustments.create({ groups: [{ ...group, reason }] }, warehouse);
const saved = await api.adjustments.get(adjustment.id);
const [replacement] = saved.generatedBundles;
assert.deepEqual([saved.groups[0].reason, saved.groups[0].returnedPcs], [reason, 1]);
assert.equal((await api.stock.lookupBundle(sourceBundle.bundleCode)).status, "INVALID");
assert.equal((await api.stock.item(repack.item.id)).stockPcs, openingStock);
assert.equal(await remaining(repack.orderId), 1);
const [repackLine] = (await api.salesOrderPlanningMonitors.lines(repack.orderId)).data;
assert.equal(repackLine.allocations.reduce((sum, row) => sum + row.returnedPcs, 0), 1);
assert.equal((await api.stock.submitMovement("IN", [replacement.id], warehouse)).successCount, 1);
assert.equal((await api.stock.item(repack.item.id)).stockPcs, openingStock + 5);
assert.equal(await remaining(repack.orderId), 1);
console.log("PASS short repack requires a reason, returns one piece once, and stocks the replacement QR");
