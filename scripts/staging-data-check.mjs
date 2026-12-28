import { defaultPackingOption } from "../js/lib/packing-instruction.js";
import assert from "node:assert/strict";
import { auth } from "../js/auth.js";
import { api } from "../js/api.js";
import { master, orderData, production, activity, beforeBcProductionSeed, earlierPlanningSeed, previousProductionSeed, ungroupedPlanningSeed, unscannedPlanningSeed } from "../js/mock/staging-data.js";
import { productionOrderReferences } from "../js/mock/bc-production-order-references.js";
import { productionBcItems, productionBcItemUoms } from "../js/mock/bc-production-catalog.js";
import { read } from "../js/mock/staging-preview.js";
import { users } from "../js/mock/users.js";
import { compactSnapshot, mockSnapshot, onQuotaError, restoreState, saveNow, SEED_VERSION, STATE_KEY } from "../js/mock/persist.js";
import { journeys } from "../js/tour/journeys.js";
import { shippingDefaults } from "../js/pages/projects/create-order.js";

const storage = new Map();
let mockQuota = 1_000_000;
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => {
    if (key === STATE_KEY && value.length > mockQuota) throw new DOMException("Test quota", "QuotaExceededError");
    storage.set(key, value);
  },
  removeItem: key => storage.delete(key),
};
assert.deepEqual(compactSnapshot().changes, { arrays: {}, objects: {}, maps: {} });
const source = (table, key, id) => read(table).find(row => row[key] === String(id));
const admin = users.find(user => user.roleName === "Admin");
const customer = users.find(user => user.roleName === "Customer Creator");
const order = orderData.orders[0], plan = production.plannings[0];
const stagedPlanIds = new Set(read("tb_production_planning").map(row => row.id));
const simulatedPlans = production.plannings.filter(row => !stagedPlanIds.has(row.id));
const varied = simulatedPlans.find(row => row.code === "PP-20261229-009");
const bcProductionPlan = simulatedPlans.find(row => row.code === "PP-20261230-010");
const fromStaging = row => row.sourceEnvironment !== "Production";
const variedOrderIds = new Set(varied.sources.map(source => source.OrderId));
// Production List sample: one product on 4 lanes, 10 custom lengths per lane, 8 orders of 8 customers.
const lanePlan = simulatedPlans.find(row => row.code === "PP-20261228-011");
const mixedPlan = simulatedPlans.find(row => row.code === "PP-20261226-012");
const yardPlan = simulatedPlans.find(row => row.code === "PP-20261227-013");
const laneOrderIds = new Set([...lanePlan.sources, ...mixedPlan.sources, ...yardPlan.sources].map(source => source.OrderId).filter(Boolean));
// Full M2 shift like the client's 05 Dec form: all 32 lanes, one product per lane, within the 80 m³ shift limit.
assert.equal(yardPlan.lanes.length, 32);
assert.equal(new Set(yardPlan.lanes.map(lane => lane.BcResourceId)).size, 32);
assert(yardPlan.volume?.totalM3 == null || yardPlan.volume.totalM3 <= 80);
for (const lane of yardPlan.lanes) {
  assert.equal(lane.cementType, Number(lane.laneCode.split("-").at(-1)) <= 14 ? "OPC" : "GGBS", lane.laneCode);
}
const blockSource = yardPlan.sources.find(source => source.itemCodeSnapshot === "PC20064146000500W30");
assert.equal(blockSource?.sourceType, "EXTRA");
const blockLine = yardPlan.poLines.find(line => line.ProductionPlanningSourceId === blockSource.id);
assert.equal(blockLine.allocatedQty, 3);
assert.equal(yardPlan.lanes.find(lane => lane.id === blockLine.ProductionPlanningLaneId).laneCode, "M2-02");
assert(yardPlan.bundles.some(bundle => bundle.ProductionPlanningPoLineId === blockLine.id
  && bundle.Item.itemCode === blockSource.itemCodeSnapshot && bundle.piecesCount === blockLine.allocatedQty));
// 10 lanes, one product per lane, 4 to 10 lengths per lane, five panel types, orders plus one stock lane.
assert.equal(mixedPlan.lanes.length, 10);
assert.equal(new Set(mixedPlan.sources.map(source => source.panelType)).size, 5);
assert(mixedPlan.sources.some(source => source.sourceType === "WITHOUT_SO"));
for (const lane of mixedPlan.lanes) {
  const laneSources = mixedPlan.poLines.filter(line => line.ProductionPlanningLaneId === lane.id)
    .map(line => mixedPlan.sources.find(source => source.id === line.ProductionPlanningSourceId));
  const lengths = new Set(laneSources.map(source => source.lengthMm)).size;
  assert(new Set(laneSources.map(source => source.ProductMasterId)).size === 1 && lengths >= 4 && lengths <= 10, lane.laneCode);
}
assert.equal(lanePlan.lanes.length, 4);
assert.equal(new Set(lanePlan.sources.map(source => source.ProductMasterId)).size, 1);
assert.equal(new Set(lanePlan.sources.map(source => source.OrderId)).size, 8);
for (const lane of lanePlan.lanes) {
  const lengths = lanePlan.poLines.filter(line => line.ProductionPlanningLaneId === lane.id)
    .map(line => lanePlan.sources.find(source => source.id === line.ProductionPlanningSourceId).lengthMm);
  assert.equal(new Set(lengths).size, 10, lane.laneCode);
}
const simulatedPlanIds = new Set(simulatedPlans.map(row => row.id));
const simulatedItemIds = new Set(simulatedPlans.filter(row => row.status === "PROCESSED")
  .flatMap(row => row.bundles.map(bundle => bundle.Item.id)));
auth.save(admin);

for (const [rows, table, key] of [
  [master.products.filter(fromStaging), "tb_product_master", "id"], [master.customers.filter(fromStaging), "tb_customer", "stagingId"],
  [master.projects.filter(fromStaging), "tb_project", "stagingId"], [master.trucks, "tb_truck", "id"],
  [master.roles, "tb_role", "id"], [master.accounts, "tb_account", "id"],
  [orderData.orders.filter(row => fromStaging(row) && row.fulfillmentMethod !== "SELF_COLLECTION" && !row.Items.every(item => item.id.startsWith("vol-"))), "tb_order", "id"], // The seed-23 self-collection order is built from bsoDeliveredLines (see js/mock/staging-replacement-claims.js), so it has no tb_order row.
  [production.plannings.filter(row => stagedPlanIds.has(row.id)), "tb_production_planning", "id"],
  [production.bundles.filter(row => !simulatedPlanIds.has(row.ProductionPlanning.id)), "tb_production_planning_bundle", "id"],
  [production.items.filter(row => !simulatedItemIds.has(row.id)), "tb_item", "id"],
  [activity.bcIntegrationLogs, "tb_bc_integration_runs", "id"],
]) {
  const stagedIds = new Set(read(table).map(row => row.id));
  assert(rows.length > 0 && rows.every(row => stagedIds.has(String(row[key]))), table);
}
assert.equal(master.products.filter(fromStaging).length, read("tb_product_master").filter(row => !row.deletedAt).length);
// Sample orders: every item is a staging BSO line with delivered quantity, never more than BC delivered, all in December.
const deliveredLines = new Map(read("bsoDeliveredLines").map(line => [line.id, line]));
const samples = orderData.orders.filter(row => row.Items.every(item => item.id.startsWith("vol-")) && !laneOrderIds.has(row.id));
const originalSamples = samples.filter(row => !variedOrderIds.has(row.id));
assert(originalSamples.length === 62 && new Set(originalSamples.map(row => row.Project.Customer.id)).size === 62);
assert.equal(samples.length, 67);
assert.equal(new Set(orderData.orders.map(row => row.customerPoNumber)).size, orderData.orders.length);
assert(orderData.orders.every(row => row.customerPoNumber === `${row.bcBlanketOrderNo}-${row.customerPoSuffix}`));
for (const row of samples) {
  assert(row.createdAt.startsWith("2026-12") && row.deliveryStartDate.startsWith("2026-12") && row.deliveryStartDate >= row.createdAt.slice(0, 10), row.orderCode);
  for (const item of row.Items) {
    const line = deliveredLines.get(item.BcBlanketSalesOrderLineId), delivered = line.quantity - line.outstandingQuantity;
    assert(line && item.itemCode === line.itemNo && item.ProductMasterId === line.ProductMasterId, item.id);
    assert(item.quantity <= (item.category === "PANEL" ? delivered / (item.snapWidthMm * item.lengthMm / 1e6) : delivered), item.id);
  }
}
const selfCollectionOrder = orderData.orders.find(row => row.fulfillmentMethod === "SELF_COLLECTION");
assert(selfCollectionOrder && selfCollectionOrder.status === "order_confirmed" && selfCollectionOrder.Items.every(item => item.id.startsWith("sc-")), "seeded self-collection order");
for (const item of selfCollectionOrder.Items) {
  const line = deliveredLines.get(item.BcBlanketSalesOrderLineId);
  assert(line && item.itemCode === line.itemNo && item.bcBlanketOrderNo === "BSO-JGMPL23-00053", item.id);
}
const owners = new Set(master.projects.map(project => project.CustomerId));
assert.deepEqual(new Set(master.customers.map(customer => customer.id)), owners);
assert.deepEqual(new Set(master.bcCustomers.map(customer => customer.no)), new Set(master.customers.map(customer => customer.registrationNumber)));
for (const customer of master.customers) {
  const stagedPostalCode = source("tb_customer", "id", customer.stagingId)?.postalCode;
  assert.match(customer.postalCode, /^\d{6}$/);
  if (stagedPostalCode) assert.equal(customer.postalCode, stagedPostalCode);
}
const projectWithoutPostalCode = master.projects.find(project => !project.postalCode?.trim());
const shippingProject = await api.projects.get(projectWithoutPostalCode.id);
assert(shippingProject.Customer.postalCode, "the customer has a postal code that must not be used");
assert.equal(shippingDefaults(shippingProject).postalCode, "");
assert.equal(shippingDefaults({ ...shippingProject, postalCode: order.postalCode }).postalCode, order.postalCode);
const [customerList, projectList, customerDetail] = await Promise.all([
  api.customers.list(), api.projects.list(), api.customers.get(order.Project.Customer.id),
]);
assert.equal(customerList.meta.total, owners.size);
assert.equal(projectList.meta.total, master.projects.length);
assert.equal(customerDetail.projectCount, master.projects.filter(project => project.CustomerId === customerDetail.id).length);
assert(customerDetail.Projects.some(project => project.id === order.ProjectId));
assert(!master.products.some(row => /XS Panel 2/i.test(row.name)));
const accessories = master.products.filter(row => row.category === "ACCESSORY");
assert(accessories.every(product => master.bcItems.some(item => product.externalKey === `BC:PRODUCT:${item.no}`
  && item.localStatus.status === "IMPORTED" && item.localStatus.productMasterId === product.id && item.localStatus.itemId === null)));
assert(master.bcItems.every(row => !row.localStatus.itemId
  || source("bcItemLinks", "no", row.no)?.ProductMasterId === row.localStatus.productMasterId));
assert(!Object.hasOwn(master.accounts[0], "password"));
assert.equal(order.Project.code, source("tb_project", "id", source("tb_order", "id", order.id).ProjectId).code);
assert.equal(order.Items[0].itemCode, source("tb_order_item", "OrderId", order.id).itemCode);
assert.equal(order.bcSalesOrderNo, `SO-${order.orderCode}`);
assert.notEqual(order.orderCode, source("tb_order", "id", order.id).orderCode);
assert.notEqual(plan.code, source("tb_production_planning", "id", plan.id).code);

const slot = { date: plan.productionDueDate, yardId: plan.YardConfigurationId, shift: plan.shift };
const [cutting, packing, snapshotOrder, runs, guides, blackouts] = await Promise.all([
  api.productionPlannings.cuttingList(slot), api.productionPlannings.packingList(slot),
  api.orders.get(order.id), api.settings.bcLogs({ pageSize: 100 }),
  api.settings.userGuides(), api.settings.blackouts(),
]);
assert.equal(snapshotOrder.orderCode, order.orderCode);
assert.equal(cutting.rows.reduce((sum, row) => sum + row.pcs, 0), plan.totalPcs);
assert.deepEqual(packing.rows.flatMap(row => row.bundleDetails.map(detail => detail.bundleCode)).sort(), plan.bundles.map(row => row.bundleCode).sort());
assert.equal(runs.meta.total, read("tb_bc_integration_runs").length);
assert.equal(guides.meta.total, 0);
assert.equal(blackouts.meta.total, 0);
// Seeded replacement-claim sample (js/mock/staging-replacement-claims.js): 14 claims on staging/BC Production orders.
assert.equal((await api.orders.listReplacementClaims({ pageSize: 100 })).meta.total, 14);

const monitor = await api.salesOrderPlanningMonitors.list({ pageSize: 100 });
assert.deepEqual(new Set(monitor.data.map(row => row.planningStatus)), new Set(["NOT_PLANNED", "PARTIAL", "FULL"]));
const confirmedPanelOrders = orderData.orders.filter(row => row.status === "order_confirmed" && row.Items.some(item => item.category === "PANEL"));
assert(orderData.orders.filter(row => row.status === "order_confirmed").every(row => Boolean(row.bcSalesOrderNo)));
assert.equal(monitor.meta.total, confirmedPanelOrders.length);
assert.equal((await api.salesOrderPlanningMonitors.list({ page: 2 })).data.length, 10);
assert.deepEqual(new Set(monitor.data.map(row => row.id)), new Set(confirmedPanelOrders.map(row => row.id)));
assert.equal((await api.salesOrderPlanningMonitors.get(order.id)).planningStatus, "NOT_PLANNED");
assert.equal(simulatedPlans.length, 12);
for (const [projectCode, status] of [["C031/03", "PARTIAL"], ["A021/01", "FULL"]]) {
  const sample = samples.find(row => row.Project.code === projectCode);
  const [orderView, monitorResult, lines, available] = await Promise.all([
    api.orders.get(sample.id), api.salesOrderPlanningMonitors.list({ search: sample.orderCode }),
    api.salesOrderPlanningMonitors.lines(sample.id), api.productionPlannings.salesOrderCandidates({ productionDueDate: sample.deliveryStartDate, search: sample.bcSalesOrderNo }),
  ]);
  assert.equal(orderView.planningSalesOrderId, sample.id);
  assert.equal((await api.orders.list({ search: sample.bcSalesOrderNo })).data[0].id, sample.id);
  assert.equal((await api.orders.list({ search: sample.customerPoNumber })).data[0].id, sample.id);
  assert.equal((await api.salesOrderPlanningMonitors.list({ search: sample.customerPoNumber })).data[0].id, sample.id);
  assert.deepEqual(monitorResult.data.map(row => [row.orderCode, row.sourceOrderCode, row.planningStatus]),
    [[sample.bcSalesOrderNo, sample.orderCode, status]]);
  assert.equal(available.meta.total, Number(status === "PARTIAL"));
  const linkedPlan = simulatedPlans.find(row => row.sources.some(source => source.OrderId === sample.id));
  const planDetail = await api.productionPlannings.get(linkedPlan.id);
  assert.equal(planDetail.sources[0].orderCode, sample.bcSalesOrderNo);
  assert.equal(planDetail.sources[0].customerPoNumber, sample.customerPoNumber);
  assert.equal((await api.productionPlannings.list({ search: sample.bcSalesOrderNo })).data[0].id, planDetail.id);
  const allocationLine = lines.data.find(line => line.id === planDetail.sources[0].OrderItemId);
  assert.equal(allocationLine.allocations.find(row => row.planningId === planDetail.id).currentPlannedPcs, planDetail.sources[0].plannedQty);
  assert.equal(allocationLine.qtyProductionPlanned + allocationLine.qtyRemainingToPlan, allocationLine.quantity);
  assert.equal(orderView.Items.find(item => item.id === allocationLine.id).qtyProductionPlanned,
    allocationLine.allocations.reduce((sum, row) => sum + row.currentPlannedPcs, 0));
  assert.equal(planDetail.bundles.reduce((sum, bundle) => sum + bundle.piecesCount, 0), planDetail.totalPcs);
}
const splitOrder = samples.find(row => row.Project.code === "C032/04");
const split = (await api.salesOrderPlanningMonitors.lines(splitOrder.id)).data[0];
assert.deepEqual(["PP-20261213-005", "PP-20261213-006"].map(code => split.allocations
  .filter(row => row.planningCode === code).reduce((sum, row) => sum + row.currentPlannedPcs, 0)), [40, 15]);
assert.equal(split.planningStatus, "FULL");
const draft = simulatedPlans.find(row => row.status === "DRAFT");
const draftOrder = await api.salesOrderPlanningMonitors.get(draft.sources[0].OrderId);
assert.equal(draftOrder.planningStatus, "NOT_PLANNED");
assert((await api.salesOrderPlanningMonitors.lines(draftOrder.id)).data.every(line => line.allocations.length === 0));
assert.equal((await api.productionPlanReports.get(draft.id)).status, "DRAFT");
const draftSlot = { date: draft.productionDueDate, shift: draft.shift, yardId: draft.YardConfigurationId };
// A draft may share its slot with processed plans. Only their quantities belong to the lists.
const committed = production.plannings.filter(p => p.status === "PROCESSED" && p.productionDueDate === draftSlot.date && p.YardConfigurationId === draftSlot.yardId && (p.shift ?? "DAY") === draftSlot.shift);
assert.equal((await api.productionPlannings.cuttingList(draftSlot)).totalPcs, committed.reduce((n,p) => n+p.totalPcs,0));
assert.equal((await api.productionPlannings.packingList(draftSlot)).totalBundles, committed.reduce((n,p) => n+p.totalBundles,0));

const grouped = simulatedPlans.filter(row => row.salesOrderCount !== 5 && row !== lanePlan && row !== mixedPlan && row !== yardPlan);
assert.deepEqual(grouped.map(row => row.salesOrderCount), [3, 4, 4, 4, 3, 4]);
for (const sample of grouped) {
  const linesByOrder = new Map();
  for (const id of new Set(sample.sources.map(row => row.OrderId))) {
    const release = monitor.data.find(row => row.id === id);
    assert(release.deliveryStartDate <= sample.productionDueDate);
    linesByOrder.set(id, (await api.salesOrderPlanningMonitors.lines(id)).data);
  }
  for (const source of sample.sources) {
    const line = linesByOrder.get(source.OrderId).find(row => row.id === source.OrderItemId);
    const allocation = line.allocations.filter(row => row.planningId === sample.id).reduce((sum, row) => sum + row.currentPlannedPcs, 0);
    assert.equal(allocation, sample.status === "PROCESSED" ? source.plannedQty : 0);
    assert.equal(line.qtyProductionPlanned + line.qtyRemainingToPlan, line.quantity);
  }
  assert(sample.lanes.every(lane => lane.usedMm <= lane.capacityMm
    && new Set(lane.bundles.map(bundle => bundle.line.ProductMasterId)).size === 1));
}

const multi = simulatedPlans.find(row => row.code === "PP-20261218-008");
const multiDetail = await api.productionPlannings.get(multi.id);
const multiReport = await api.productionPlanReports.get(multi.id);
assert.deepEqual([multiReport.status, multiReport.stockInBundles, multiReport.invalidBundles], ["ON_CHECKING", 11, 1]);
assert.deepEqual(multiReport.lanes.slice(0, 4).map(lane => lane.laneStatus),
  ["COMPLETED", "NOT_COMPLETED", "ON_CHECKING", "QR_PRINTED"]);
assert.equal(multiReport.lanes[1].returnedPcs, 6);
assert.equal((await api.productionPlanReports.get(grouped[0].id)).status, "FULL_STOCK_IN");
assert.equal((await api.productionPlanReports.get(grouped[1].id)).status, "QR_PRINTED");
assert.deepEqual([multiDetail.status, multiDetail.yardCode, multiDetail.laneCount, multiDetail.sources.length,
  multiDetail.totalPcs, multiDetail.totalBundles], ["PROCESSED", "M3", 6, 9, 156, 37]);
assert.equal(new Set(multiDetail.sources.map(row => row.OrderId)).size, 5);
for (const lane of multiDetail.lanes) {
  assert(lane.usedMm <= lane.capacityMm);
  assert.equal(new Set(lane.bundles.map(bundle => bundle.line.ProductMasterId)).size, 1);
  assert.deepEqual(lane.bundles.map(bundle => bundle.line.lengthMm), lane.bundles.map(bundle => bundle.line.lengthMm).sort((a, b) => b - a));
}
assert(multiDetail.lanes.some(lane => new Set(lane.bundles.map(bundle => bundle.line.OrderId)).size > 1));
for (const orderId of new Set(multiDetail.sources.map(row => row.OrderId))) {
  const [orderView, { data: lines }] = await Promise.all([api.orders.get(orderId), api.salesOrderPlanningMonitors.lines(orderId)]);
  for (const source of multiDetail.sources.filter(row => row.OrderId === orderId)) {
    const line = lines.find(row => row.id === source.OrderItemId);
    const allocations = line.allocations.filter(row => row.planningId === multi.id);
    const returned = multiReport.lanes.flatMap(row => row.sources).filter(row => row.id === source.id)
      .reduce((sum, row) => sum + (row.returnedPcs ?? 0), 0);
    assert.equal(allocations.reduce((sum, row) => sum + row.currentPlannedPcs, 0), source.plannedQty - returned);
    assert.equal(allocations.reduce((sum, row) => sum + row.returnedPcs, 0), returned);
    assert.equal(line.qtyProductionPlanned + line.qtyRemainingToPlan, line.quantity);
    assert.equal(orderView.Items.find(row => row.id === line.id).qtyProductionPlanned, line.qtyProductionPlanned);
    assert.equal(source.customerPoNumber, orderView.customerPoNumber);
  }
}

const variedSlot = { date: varied.productionDueDate, yardId: varied.YardConfigurationId, shift: varied.shift };
const bcSlot = { date: bcProductionPlan.productionDueDate, yardId: bcProductionPlan.YardConfigurationId, shift: bcProductionPlan.shift };
assert.deepEqual(api.productionPlannings.latestProcessedSlot(), bcSlot);
assert.deepEqual([varied.salesOrderCount, varied.laneCount, varied.sources.length, varied.totalPcs, varied.totalBundles],
  [5, 10, 11, 101, 21]);
assert.equal(new Set(varied.sources.map(row => row.Customer.id)).size, 5);
const variedCutting = await api.productionPlannings.cuttingList(variedSlot);
assert.deepEqual(variedCutting.volumeByPanelType.map(row => [row.label, row.volumeM3.toFixed(2)]),
  [["X1", "0.24"], ["X2", "4.35"], ["X3", "0.09"], ["XS", "8.29"]]);
assert(variedCutting.rows.some(row => row.laneCode === "M2-01" && row.pcs === 11 && row.customers.length === 2));
const variedPacking = await api.productionPlannings.packingList(variedSlot);
assert(variedPacking.rows.some(row => row.bundleSizes.length === 2 && row.pcs === 11));
for (const orderId of variedOrderIds) {
  const [order, release, lines] = await Promise.all([
    api.orders.get(orderId), api.salesOrderPlanningMonitors.get(orderId), api.salesOrderPlanningMonitors.lines(orderId),
  ]);
  assert.equal(order.status, "order_confirmed");
  assert.equal(order.customerPoNumber, release.customerPoNumber);
  assert.equal(order.bcSalesOrderNo, release.orderCode);
  assert.equal(release.planningStatus, "FULL");
  assert.deepEqual(orderData.orderLogs.filter(log => log.OrderId === orderId).map(log => log.toStatus),
    ["order_created", "order_sent", "order_confirmed"]);
  for (const line of lines.data) {
    assert(line.allocations.every(row => row.planningId === varied.id));
    assert.equal(line.allocations.reduce((sum, row) => sum + row.currentPlannedPcs, 0), line.quantity);
    assert.equal(line.qtyRemainingToPlan, 0);
  }
}
const splitItem = varied.sources.find(row => row.itemCodeSnapshot === "PC10064076002200N00");
assert.deepEqual(varied.poLines.filter(row => row.ProductionPlanningSourceId === splitItem.id).map(row => row.allocatedQty), [6, 6]);

assert.deepEqual([bcProductionPlan.salesOrderCount, bcProductionPlan.laneCount, bcProductionPlan.totalPcs, bcProductionPlan.totalBundles],
  [5, 8, 76, 20]);
const activeTypes = new Set((await api.panelTypes.options()).filter(row => row.active).map(row => row.value));
assert.deepEqual(new Set(bcProductionPlan.sources.map(row => row.panelType)), new Set(["XS", "X1", "X2", "X3"]));
assert(bcProductionPlan.sources.every(row => activeTypes.has(row.panelType)));
const productionItems = new Map(productionBcItems.map(row => [row.no, row]));
const pieceAreas = new Map(productionBcItemUoms.filter(row => row.code === "PC").map(row => [row.itemNo, row.qtyPerUOM]));
for (const ref of productionOrderReferences) {
  const order = orderData.orders.find(row => row.sourceEnvironment === "Production" && row.bcBlanketOrderNo === ref.bsoNo);
  const release = await api.salesOrderPlanningMonitors.get(order.id);
  const { data: lines } = await api.salesOrderPlanningMonitors.lines(order.id);
  assert.equal(release.planningStatus, "FULL");
  assert.equal(order.Project.Customer.registrationNumber, ref.customer[1]);
  for (const [lineId, lineNo, itemNo, , outstanding, pcs] of ref.lines) {
    const item = order.Items.find(row => row.BcBlanketSalesOrderLineId === lineId);
    const bcItem = productionItems.get(itemNo);
    assert.deepEqual([item.bcBlanketOrderLineNo, item.itemCode, item.quantity, item.snapDryWeightPerM2, item.lengthMm],
      [lineNo, itemNo, pcs, bcItem.kgPerM2, bcItem.length]);
    assert(pcs * pieceAreas.get(itemNo) <= outstanding + 1e-6);
    assert(lines.find(row => row.id === item.id).allocations.every(row => row.planningId === bcProductionPlan.id));
  }
}
const bcCutting = await api.productionPlannings.cuttingList(bcSlot);
assert.deepEqual(Object.fromEntries(bcCutting.rows.map(row => [row.laneCode, row.cementType])), {
  "M2-01": "OPC", "M2-02": "OPC", "M2-03": "OPC", "M2-04": "OPC",
  "M2-05": "GGBS", "M2-06": "GGBS", "M2-07": "GGBS", "M2-08": "GGBS",
});
assert.deepEqual(Object.fromEntries(bcCutting.rows.filter(row => row.customisation).map(row => [row.laneCode, row.customisation])), {
  "M2-01": "Flat Edge", "M2-02": "V Edge", "M2-03": "Wash Surface", "M2-04": "Colored",
});
assert(bcCutting.rows.some(row => !row.customisation));
assert.equal(bcCutting.rows.filter(row => row.itemCode.endsWith("T45")).reduce((sum, row) => sum + row.pcs, 0), 19);
const bcPacking = await api.productionPlannings.packingList(bcSlot);
const specialT45 = "PC20000006004600T45", standardT45 = "PC20000006005500T45";
const doublePack = "3+3 per bundle";
assert.deepEqual(bcCutting.rows.filter(row => row.itemCode === specialT45).map(row =>
  [row.laneCode, row.packingNotes.map(note => [note.instruction, note.pcs]), row.standardPackingPcs]),
  [["M2-01", [[doublePack, 9]], 0], ["M2-02", [[doublePack, 9]], 0]]);
assert.deepEqual(bcPacking.rows.filter(row => row.itemCode === specialT45).map(row =>
  [row.laneCode, row.instruction, row.bundleSizes]), [
  ["M2-01", doublePack, [{ pieces: 3, count: 3 }]],
  ["M2-02", doublePack, [{ pieces: 3, count: 3 }]],
]);
// No Standard packing since 2026-12-10: a line saved without an option gets the default for its bundle size.
const defaultT45 = bcProductionPlan.sources.find(source => source.itemCodeSnapshot === standardT45).packingInstruction;
assert.equal(defaultT45, defaultPackingOption(bcProductionPlan.sources.find(source => source.itemCodeSnapshot === standardT45).maxPcsPerBundle));
assert.equal(bcCutting.rows.find(row => row.itemCode === standardT45).standardPackingPcs, 0);
assert.equal(bcPacking.rows.find(row => row.itemCode === standardT45).instruction, defaultT45);
assert(production.plannings.every(plan => plan.sources.every(source => source.packingInstruction?.trim())));

for (const sample of production.plannings.filter(row => row.status === "PROCESSED")) {
  const slot = { date: sample.productionDueDate, yardId: sample.YardConfigurationId, shift: sample.shift };
  const [report, laneUsage, cutting, packing] = await Promise.all([
    api.productionPlanReports.get(sample.id),
    api.productionPlanReports.laneUsage({ ...slot, productionDueDate: slot.date }),
    api.productionPlannings.cuttingList(slot),
    api.productionPlannings.packingList(slot),
  ]);
  assert.equal(report.soCount, sample.salesOrderCount);
  assert.equal(cutting.totalPcs, sample.totalPcs);
  assert.equal(Number(cutting.totalM3.toFixed(2)), Number(sample.concreteVolumeM3.toFixed(2)));
  assert.equal(packing.totalBundles, report.plannedBundles);
  assert.deepEqual(packing.qrBundles.map(row => row.id).sort(),
    report.qrBundles.filter(row => row.printable).map(row => row.id).sort());
  assert.deepEqual(Object.fromEntries(packing.rows.flatMap(row => row.bundleDetails.map(bundle => [bundle.bundleCode, [bundle.status, bundle.printedAt]]))),
    Object.fromEntries(report.qrBundles.map(bundle => [bundle.bundleCode, [bundle.status, bundle.printedAt]])));
  for (const lane of report.lanes) {
    const usage = laneUsage.find(row => row.laneCode === lane.laneCode);
    assert(usage.plans.some(row => row.id === sample.id));
    assert.equal(cutting.rows.filter(row => row.laneCode === lane.laneCode).reduce((sum, row) => sum + row.pcs, 0), lane.plannedPcs);
  }
  const movements = production.inventoryMovements.filter(row => row.refId === sample.id && row.movementType === "IN");
  assert.equal(movements.length, report.stockInBundles);
  assert.equal(movements.reduce((sum, row) => sum + row.qty, 0), report.lanes.reduce((sum, row) => sum + row.stockInPcs, 0));
  for (const movement of movements) {
    const bundle = sample.bundles.find(row => row.id === movement.BundleId);
    assert.equal(bundle.status, "IN_STOCK");
    assert.equal(movement.ItemId, bundle.Item.id);
    assert.equal(movement.qtyAfter - movement.qtyBefore, bundle.piecesCount);
  }
}

const firstMovement = production.inventoryMovements.find(row => row.refId === plan.id);
const stock = await api.stock.item(firstMovement.ItemId);
const movementPage = await api.stock.inventoryMovements({ itemId: stock.id });
assert.equal(movementPage.records[0].BundleId, firstMovement.BundleId);
assert.equal(firstMovement.qtyAfter, stock.stockPcs);
const stagedBundle = await api.stock.lookupBundle(plan.bundles[0].bundleCode);
assert.equal(stagedBundle.id, plan.bundles[0].id);

const boonLay = master.projects.find(row => row.bcBlanketOrderNo === "BSO-JGMPL23-00053");
const boonLayProject = await api.projects.get(boonLay.id);
assert.equal(boonLayProject.code, "C042/02");
assert.equal(boonLayProject.Customer.registrationNumber, "C-00416");
assert.equal(boonLayProject.selfCollectionMode, "BOTH");
const boonLayPickup = await api.orders.availableProducts({ projectId: boonLay.id, fulfillmentMethod: "SELF_COLLECTION" });
assert.deepEqual(new Set(boonLayPickup.data.map(row => row.category)), new Set(["PANEL", "ACCESSORY"]));
assert.equal(boonLayPickup.meta.total, boonLay.allowedProducts.length);

auth.save(customer, order.ProjectId);
assert.deepEqual((await api.projects.listMine(customer)).map(row => row.id), [order.ProjectId]);
const project = await api.projects.get(order.ProjectId);
assert.equal(project.selfCollectionMode, "NONE");
assert.equal((await api.orders.availableProducts({ projectId: project.id, fulfillmentMethod: "SELF_COLLECTION" })).meta.total, 0);
const collection = journeys.flatMap(journey => journey.chapters).find(chapter => chapter.id === "order-collection-dates");
await collection.setup({ api, user: customer });
assert.equal((await api.projects.get(project.id)).selfCollectionMode, "BOTH");
const sampleProducts = (await api.orders.availableProducts({ projectId: project.id, fulfillmentMethod: "SELF_COLLECTION" })).data;
assert.deepEqual(new Set(sampleProducts.map(row => row.category)), new Set(["PANEL", "ACCESSORY"]));
assert(sampleProducts.every(row => project.allowedProducts.some(entry => entry.ProductMasterId === row.id)));
// 4.9 MB since 2026-12-10: the three Production List samples add 292 bundles (~2.4 MB; the 32-lane shift alone 188).
// Saves keep only changes against the seed, so this is memory, not storage; the full snapshot is now close to the
// ~5M-character localStorage quota, so a further sample should trim, not raise this.
assert(Buffer.byteLength(JSON.stringify(mockSnapshot())) < 4_900_000, "the staged and Production references stay bounded when expanded");

// Simulate an older Free Use save containing a project edit and a customer with no project.
const savedProject = { ...master.projects.find(row => row.id === order.ProjectId), maxLoadsPerOrder: 12 };
const savedCustomer = { ...master.customers.find(row => row.id === savedProject.CustomerId), otherDetails: "Saved local edit" };
storage.set(STATE_KEY, JSON.stringify({
  seed: 1, data: { arrays: { projects: [savedProject], customers: [savedCustomer, { id: -1 }] } },
}));
assert(restoreState());
assert.equal((await api.projects.get(savedProject.id)).maxLoadsPerOrder, 12);
assert.equal((await api.customers.get(savedCustomer.id)).otherDetails, "Saved local edit");
assert.equal((await api.projects.list()).meta.total, projectList.meta.total);
assert.equal((await api.customers.list()).meta.total, customerList.meta.total);
assert(!master.customers.some(customer => customer.id === -1));

// Exercise a full-format save for the same seed, followed by compaction and restore of an edit.
storage.set(STATE_KEY, JSON.stringify({ seed: SEED_VERSION, data: mockSnapshot() }));
assert(restoreState());
const compactSave = storage.get(STATE_KEY);
assert(compactSave.length < 100_000, "a few local edits preserve browser storage headroom");
master.projects.find(row => row.id === savedProject.id).maxLoadsPerOrder = 1;
assert(restoreState());
assert.equal((await api.projects.get(savedProject.id)).maxLoadsPerOrder, 12);

// A full origin keeps the last successful save and retries when space is available again.
let warnings = 0;
onQuotaError(() => warnings++);
mockQuota = 0;
assert.equal(saveNow(), false);
assert.equal(saveNow(), false);
assert.equal(warnings, 1);
assert.equal(storage.get(STATE_KEY), compactSave);
mockQuota = 1_000_000;
assert(saveNow());

// Older compact saves can contain an edited SO list with only the original three references.
const legacyProjectRefs = beforeBcProductionSeed.arrays.projects.map((row, i) => row.id === savedProject.id ? savedProject : i);
const editedSO = { ...earlierPlanningSeed.salesOrders[1], customerPoNumber: "Saved local PO" };
const legacy = { seed: 11, changes: { arrays: { projects: legacyProjectRefs, salesOrders: [0, editedSO, 2] } } };
storage.set(STATE_KEY, JSON.stringify(legacy));
assert(restoreState());
assert.equal((await api.salesOrderPlanningMonitors.list({ pageSize: 100 })).meta.total, confirmedPanelOrders.length);
assert.equal((await api.salesOrderPlanningMonitors.get(editedSO.id)).customerPoNumber, editedSO.customerPoNumber);
assert.equal(JSON.parse(storage.get(STATE_KEY)).seed, SEED_VERSION);
assert.equal((await api.salesOrderPlanningMonitors.get(splitOrder.id)).planningStatus, "FULL");
assert.equal((await api.productionPlannings.get(multi.id)).salesOrderCount, 5);

// The previous seven-plan seed loads the multi-SO sample exactly once without discarding user edits.
storage.set(STATE_KEY, JSON.stringify({ seed: 13, changes: { arrays: { projects: legacyProjectRefs } } }));
assert(restoreState());
assert.equal((await api.projects.get(savedProject.id)).maxLoadsPerOrder, 12);
assert.equal(production.plannings.filter(row => row.id === multi.id).length, 1);
assert.equal((await api.salesOrderPlanningMonitors.lines(editedSO.id)).data.find(row => row.displayOrder === 2).qtyProductionPlanned, 28);

// Existing browser saves may have confirmed accessory-only and panel orders without the document number.
auth.save(admin);
const savedConfirmed = [orderData.orders.find(row => row.status === "order_confirmed" && row.Items.every(item => item.category === "ACCESSORY")),
  orderData.orders.find(row => row.id === splitOrder.id)];
const savedNumbers = savedConfirmed.map(row => row.bcSalesOrderNo);
savedConfirmed.forEach(row => { row.bcSalesOrderNo = null; });
assert(saveNow());
assert(restoreState());
assert.deepEqual((await Promise.all(savedConfirmed.map(row => api.orders.get(row.id)))).map(row => row.bcSalesOrderNo), savedNumbers);
assert.equal((await api.salesOrderPlanningMonitors.list({ pageSize: 100 })).meta.total, confirmedPanelOrders.length);

// Migration keeps an edited draft and a used QR while grouping untouched samples.
const printedPlan = ungroupedPlanningSeed.plannings.find(row => row.code === "PP-20261212-004");
const printedBundleId = printedPlan.bundles[0].id;
const draftEdit = ungroupedPlanningSeed.plannings.map((row, i) => row.status === "DRAFT" ? { ...row, version: 2 } : i);
const printedQr = ungroupedPlanningSeed.bundles.map((row, i) => row.id === printedBundleId ? { ...row, qrPrintedAt: printedPlan.createdAt } : i);
storage.set(STATE_KEY, JSON.stringify({ seed: 14, changes: { arrays: { plannings: draftEdit, bundles: printedQr } } }));
assert(restoreState());
assert.equal((await api.productionPlannings.get(printedPlan.id)).salesOrderCount, 1);
assert.equal((await api.productionPlannings.get(draft.id)).version, 2);
assert.equal((await api.productionPlannings.get(grouped[0].id)).salesOrderCount, 3);

// A version-15 browser save keeps user activity and adds the linked progress to untouched plans.
const fullSample = unscannedPlanningSeed.plannings.find(row => row.id === grouped[0].id);
const userPrintedAt = "2026-12-07T08:12:30Z";
const savedBundles = unscannedPlanningSeed.bundles.map((row, index) => row.id === fullSample.bundles[0].id
  ? { ...row, qrPrintedAt: userPrintedAt } : index);
storage.set(STATE_KEY, JSON.stringify({ seed: 15, changes: { arrays: { bundles: savedBundles } } }));
assert(restoreState());
const keptReport = await api.productionPlanReports.get(fullSample.id);
assert.equal(keptReport.qrBundles[0].printedAt, userPrintedAt);
assert.equal(keptReport.stockInBundles, 0);
assert.equal((await api.productionPlanReports.get(multi.id)).stockInBundles, 11);
assert(restoreState());
assert.equal(production.inventoryMovements.filter(row => row.refId === multi.id).length, 11);
assert.equal((await api.productionPlanReports.get(multi.id)).lanes[1].returnedPcs, 6);

storage.set(STATE_KEY, JSON.stringify({ seed: 15, data: { arrays: { projects: [savedProject] } } }));
assert(restoreState());
assert.equal((await api.projects.get(savedProject.id)).maxLoadsPerOrder, 12);
assert.equal((await api.productionPlanReports.get(fullSample.id)).stockInBundles, 4);
assert.equal((await api.productionPlanReports.get(multi.id)).lanes[1].returnedPcs, 6);

// An old Free Use order may already use the first numeric ID needed by the additional sample orders.
const oldOrders = previousProductionSeed.arrays.orders;
const editedOrderId = Math.max(...oldOrders.map(row => row.id)) + 1;
const localOrder = { ...oldOrders[0], id: editedOrderId, orderCode: "ORD000064", status: "order_created" };
storage.set(STATE_KEY, JSON.stringify({ seed: 16, changes: { arrays: { orders: [...oldOrders.map((_, i) => i), localOrder] } } }));
assert(restoreState());
assert.equal((await api.orders.get(editedOrderId)).orderCode, localOrder.orderCode);
assert.equal((await api.productionPlannings.get(varied.id)).salesOrderCount, 5);
assert(restoreState());
assert.equal(production.plannings.filter(row => row.id === varied.id).length, 1);
assert.equal(orderData.orders.filter(row => row.id > editedOrderId).length, 54); // 5 varied + 5 BC Production + 8 + 11 + 24 Production List sample orders + 1 self-collection order (seed 23)

const oldProjects = beforeBcProductionSeed.arrays.projects;
const retainedProject = { ...oldProjects[0], maxLoadsPerOrder: 13 };
storage.set(STATE_KEY, JSON.stringify({ seed: 17, changes: { arrays: {
  projects: oldProjects.map((_, i) => i === 0 ? retainedProject : i),
} } }));
assert(restoreState());
assert.equal((await api.projects.get(retainedProject.id)).maxLoadsPerOrder, 13);
assert.equal((await api.productionPlannings.get(bcProductionPlan.id)).salesOrderCount, 5);
assert(restoreState());
assert.equal(production.plannings.filter(row => row.id === bcProductionPlan.id).length, 1);

// An older compact save may contain a G8T10 type and an imported PG Product Master.
const current = mockSnapshot();
const savedPgProduct = {
  id: crypto.randomUUID(), code: "PG2006414600XXXXN0A", name: "Joe Green Wall Panel - Lintel and Stiffener",
  panelType: "G8T10", category: "PANEL", externalKey: "PG20064146002800N0A",
};
const catalogueCount = current.arrays.panelTypes.length;
const legacyTypes = [...current.arrays.panelTypes.map((row, index) => row.code === "G2R1" ? { ...row, description: row.label } : index), catalogueCount];
const savedPgName = current.arrays.panelTypes.find(row => row.code === "G2R1").label;
storage.set(STATE_KEY, JSON.stringify({ seed: 18, changes: { arrays: {
  panelTypes: legacyTypes,
  products: [...current.arrays.products.map((_, index) => index), savedPgProduct],
}, objects: { bcMapping: { standardLengths: [3000, 3300, 4300, 5200, 6000], prefixes: { PG: "G8T10" } } } } }));
assert(restoreState());
assert.equal((await api.panelTypes.list()).length, catalogueCount);
assert.ok(!(await api.panelTypes.list()).some(row => row.code === "G8T10"));
assert.deepEqual(await api.settings.itemLengths(), { standardLengths: [3000, 3300, 4300, 5200, 6000] });
assert.deepEqual(mockSnapshot().objects.bcMapping, await api.settings.itemLengths());
const migratedPg = await api.products.get(savedPgProduct.id);
assert.deepEqual([migratedPg.panelType, migratedPg.code, migratedPg.externalKey],
  ["G2R1", savedPgProduct.code, savedPgProduct.externalKey]);
assert.deepEqual([migratedPg.name, migratedPg.bcProductName], [savedPgName, savedPgProduct.name]);
assert.equal(JSON.parse(storage.get(STATE_KEY)).seed, SEED_VERSION);

console.log("PASS linked staging sample, customer/project ownership, production, Self Collection, save upgrade and quota recovery");
