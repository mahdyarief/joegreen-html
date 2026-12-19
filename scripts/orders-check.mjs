import assert from "node:assert/strict";
import { auth } from "../js/auth.js";
import { api } from "../js/api.js";
import { master, orderData } from "../js/mock/staging-data.js";
import { users } from "../js/mock/users.js";
import { shippingDefaults } from "../js/pages/projects/create-order.js";

const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) };
const [admin, creator] = users;
const approver = await api.auth.demoUser(master.roles.find(role => role.name === "Customer Approver").id);
const order = orderData.orders[0], projectId = order.ProjectId, orderLine = order.Items[0];
const orders = api.orders;
auth.save(creator, projectId);
assert.equal((await orders.list({ pageSize: 100 })).meta.total, 1);
assert.equal((await orders.get(order.id)).bcSalesOrderNo, order.bcSalesOrderNo);
await assert.rejects(orders.get(-1), /Order not found/);
assert.equal((await orders.listReplacementClaims({ pageSize: 100 })).meta.total, 0);
const config = await orders.config();
assert.equal(config.deliveryLeadTimeDays, 30);
assert.equal(config.collectionLeadTimeDays, 0);
assert.deepEqual(config.BlackoutDates, []);
const body = {
  ProjectId: projectId, fulfillmentMethod: "DELIVERY", TruckId: order.TruckId, truckCount: 3, orderCreationMode: "SPLIT",
  deliveryStartDate: config.earliestDeliveryDate, deliveryEndDate: config.earliestDeliveryDate,
  items: [{ ProductMasterId: orderLine.ProductMasterId, lengthMm: orderLine.lengthMm, quantity: orderLine.quantity }],
  customerPoBase: order.Project.code,
};
await assert.rejects(orders.create({ ...body, customerPoBase: "" }), /Customer PO Number is required/);
const project = master.projects.find(row => row.id === projectId);
await assert.rejects(orders.create({ ...body, truckCount: (project.maxLoadsPerOrder ?? 20) + 1 }), /Maximum/);
const before = (await orders.list({ pageSize: 100 })).meta.total;
const created = await orders.create(body);
assert.equal(created.orders.length, body.truckCount);
const id = created.orders[0].id;
for (const row of created.orders) {
  const result = await orders.get(row.id);
  assert.equal(result.truckCount, 1);
  assert.equal(result.status, "order_created");
  assert.equal(result.Items[0].quantity, orderLine.quantity);
}
// ORD-02.5: duplicate PO input in the same project is rejected before any suffix/row is created.
await assert.rejects(orders.create({ ...body }), /Duplicate Customer PO Number/);
assert.equal((await orders.list({ pageSize: 100 })).meta.total, before + body.truckCount);
const similar = await orders.create({ ...body, customerPoBase: `${body.customerPoBase}-ALT`, truckCount: 1, orderCreationMode: "COMBINE" });
assert.equal(similar.orders.length, 1);
const updated = await orders.update(id, { customerPoBase: "UPDATED" });
assert(updated.customerPoNumber.startsWith("UPDATED-PID"));
const claim = await orders.createReplacementClaim({ OrderId: order.id, type: "PHYSICAL_REPLACEMENT",
  items: [{ OrderItemId: orderLine.id, claimQty: 1, reasonCode: "CRACK_BROKEN_PANEL", Photos: [] }] });
assert.equal(claim.status, "SUBMITTED");
auth.save(approver, projectId);
assert.equal((await orders.get(id)).permissions.canReview, true);
assert.equal((await orders.approval(id, { action: "approve" })).status, "order_sent");
auth.save(admin);
await assert.rejects(orders.allowCustomerEdit(order.id), /Order cannot be edited/);
await assert.rejects(orders.cancel(order.id), /confirmed order cannot be cancelled/);
await orders.approval(id, { action: "approve" });
assert((await orders.bcSoStagingStatus(id)).isProcessing);
assert((await orders.bcSoStagingStatus(id)).isProcessing);
assert((await orders.bcSoStagingStatus(id)).isSuccess);
const confirmed = await orders.get(id);
assert.equal(confirmed.status, "order_confirmed");
assert.equal(confirmed.bcSalesOrderNo, `SO-${confirmed.orderCode}`);
assert.equal((await api.salesOrderPlanningMonitors.get(id)).orderCode, confirmed.bcSalesOrderNo);

const accessory = (await orders.availableProducts({ projectId })).data.find(row => row.category === "ACCESSORY");
const accessoryId = (await orders.create({ ...body, truckCount: 1, orderCreationMode: "COMBINE",
  customerPoBase: "QA-ACCESSORY", items: [{ ProductMasterId: accessory.id, quantity: 1 }],
})).orders[0].id;
await orders.approval(accessoryId, { action: "approve" });
assert((await orders.bcSoStagingStatus(accessoryId)).isProcessing);
assert((await orders.bcSoStagingStatus(accessoryId)).isProcessing);
assert((await orders.bcSoStagingStatus(accessoryId)).isSuccess);
const confirmedAccessory = await orders.get(accessoryId);
assert.equal(confirmedAccessory.status, "order_confirmed");
assert.equal(confirmedAccessory.bcSalesOrderNo, `SO-${confirmedAccessory.orderCode}`);
assert.equal(confirmedAccessory.planningSalesOrderId, null);
const detail = await orders.getReplacementClaim(claim.id);
await assert.rejects(orders.reviewReplacementClaim(claim.id, { action: "approve",
  items: detail.items.map(row => ({ id: row.id, approvedQty: row.claimQty + 1 })) }), /Approved quantity/);
assert.equal((await orders.reviewReplacementClaim(claim.id, { action: "under_review" })).status, "UNDER_REVIEW");
assert.equal((await orders.reviewReplacementClaim(claim.id, { action: "approve",
  items: detail.items.map(row => ({ id: row.id, approvedQty: 1 })) })).status, "APPROVED");
assert((await orders.listLogs(id)).data.some(row => row.toStatus === "order_confirmed"));
// ORD-10: a delivery order can be created and edited without a postal code.
const noPostalCode = await orders.create({ ...body, orderCreationMode: "REPEAT", postalCode: null, customerPoBase: "QA-NO-POSTAL" });
assert.equal(noPostalCode.orders.length, 1);
assert.equal((await orders.get(noPostalCode.orders[0].id)).postalCode, null);
assert.equal((await orders.update(noPostalCode.orders[0].id, { postalCode: "518900" })).postalCode, "518900");
assert.equal((await orders.update(noPostalCode.orders[0].id, { postalCode: null })).postalCode, null);
// ORD-10: Create Order takes the postal code from the project only, never from the customer.
const bareProject = await api.projects.get(master.projects.find(row => !row.postalCode?.trim() && row.CustomerId).id);
assert(bareProject.Customer.postalCode, "the customer has a postal code that must not be used");
for (const postalCode of [null, undefined, "", "  "]) assert.equal(shippingDefaults({ ...bareProject, postalCode }).postalCode, "");
assert.equal(shippingDefaults({ ...bareProject, postalCode: "518900" }).postalCode, "518900");
console.log("PASS: staged order and catalog, split order, approval and BC simulation, claim and review");
