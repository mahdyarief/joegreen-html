import assert from "node:assert/strict";
import { auth } from "../js/auth.js";
import { api } from "../js/api.js";
import { master, orderData, production, activity } from "../js/mock/staging-data.js";
import { read } from "../js/mock/staging-preview.js";
import { users } from "../js/mock/users.js";
import { mockSnapshot, restoreState, STATE_KEY } from "../js/mock/persist.js";
import { journeys } from "../js/tour/journeys.js";

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key),
};
const source = (table, key, id) => read(table).find(row => row[key] === String(id));
const admin = users.find(user => user.roleName === "Admin");
const customer = users.find(user => user.roleName === "Customer Creator");
const order = orderData.orders[0], plan = production.plannings[0];
auth.save(admin);

for (const [rows, table, key] of [
  [master.products, "tb_product_master", "id"], [master.customers, "tb_customer", "stagingId"],
  [master.projects, "tb_project", "stagingId"], [master.trucks, "tb_truck", "id"],
  [master.roles, "tb_role", "id"], [master.accounts, "tb_account", "id"],
  [orderData.orders.filter(row => !row.Items.every(item => item.id.startsWith("vol-"))), "tb_order", "id"], [production.plannings, "tb_production_planning", "id"],
  [production.bundles, "tb_production_planning_bundle", "id"], [production.items, "tb_item", "id"],
  [activity.bcIntegrationLogs, "tb_bc_integration_runs", "id"],
]) {
  const stagedIds = new Set(read(table).map(row => row.id));
  assert(rows.length > 0 && rows.every(row => stagedIds.has(String(row[key]))), table);
}
assert.equal(master.products.length, read("tb_product_master").filter(row => !row.deletedAt).length);
// Sample orders: every item is a staging BSO line with delivered quantity, never more than BC delivered, all in December.
const deliveredLines = new Map(read("bsoDeliveredLines").map(line => [line.id, line]));
const samples = orderData.orders.filter(row => row.Items.every(item => item.id.startsWith("vol-")));
assert(samples.length === 62 && new Set(samples.map(row => row.Project.Customer.id)).size === 62);
for (const row of samples) {
  assert(row.createdAt.startsWith("2026-12") && row.deliveryStartDate.startsWith("2026-12") && row.deliveryStartDate >= row.createdAt.slice(0, 10), row.orderCode);
  for (const item of row.Items) {
    const line = deliveredLines.get(item.BcBlanketSalesOrderLineId), delivered = line.quantity - line.outstandingQuantity;
    assert(line && item.itemCode === line.itemNo && item.ProductMasterId === line.ProductMasterId, item.id);
    assert(item.quantity <= (item.category === "PANEL" ? delivered / (item.snapWidthMm * item.lengthMm / 1e6) : delivered), item.id);
  }
}
const owners = new Set(master.projects.map(project => project.CustomerId));
assert.deepEqual(new Set(master.customers.map(customer => customer.id)), owners);
assert.deepEqual(new Set(master.bcCustomers.map(customer => customer.no)), new Set(master.customers.map(customer => customer.registrationNumber)));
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
assert.equal(order.bcSalesOrderNo, source("tb_bc_integration_outbox", "sourceId", order.id).bcDocumentNo);

const slot = api.productionPlannings.latestProcessedSlot();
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
assert.equal((await api.orders.listReplacementClaims({ pageSize: 100 })).meta.total, 0);

const firstMovement = production.inventoryMovements[0];
const stock = await api.stock.item(firstMovement.ItemId);
const movementPage = await api.stock.inventoryMovements({ itemId: stock.id });
assert.equal(movementPage.records[0].BundleId, firstMovement.BundleId);
assert.equal(firstMovement.qtyAfter, stock.stockPcs);
const stagedBundle = await api.stock.lookupBundle(plan.bundles[0].bundleCode);
assert.equal(stagedBundle.id, plan.bundles[0].id);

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
assert(Buffer.byteLength(JSON.stringify(mockSnapshot())) < 5_000_000, "the free-use snapshot fits browser storage");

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

console.log("PASS staging provenance, customer/project ownership and save upgrade, linked production, packing bundles, and staged Self Collection");
