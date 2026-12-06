// Journey 0 acceptance through the same APIs used by the browser. No live BC connection.
import assert from "node:assert/strict";
import { api } from "../js/api.js";
import { auth } from "../js/auth.js";
import { on } from "../js/tour/events.js";
import { bcProjects } from "../js/mock/projects.js";
import { plannings } from "../js/mock/production-plannings.js";
import { generateItemCode } from "../js/pages/inventories/item-code-logic.js";
import { calculateLineVolume } from "../js/pages/inventories/production-planning-volume.js";

const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
const roles = await api.auth.roles();
const admin = await api.auth.demoUser(roles.find(role => role.name === "Admin").id);
auth.save(admin);

async function pull(domain, enqueue, options) {
  let stop;
  const finished = new Promise(resolve => {
    stop = on("bc:pull-finished", result => { if (result.domain === domain) resolve(result); });
  });
  try {
    const queued = await enqueue(options);
    const result = await finished;
    assert.equal(result.runId, queued.runId);
    return await api.settings.bcLogDetail(queued.runId);
  } finally { stop(); }
}

const itemNo = "QX07064076003000W30";
const qx = async () => (await api.products.bcSearch({ no: itemNo })).items[0];
const firstLog = await pull("ITEM", api.products.bcSync);
const initialSkip = firstLog.details.syncLogs.find(row => row.externalNo === itemNo);
assert.equal(initialSkip.message, "R1: prefix QX not mapped");
assert.deepEqual(initialSkip.skipFix, { group: "prefixes", key: "QX" });
const mapping = await api.bcMapping.get();
await api.bcMapping.save({ ...mapping, prefixes: { ...mapping.prefixes, QX: "XS" }, standardLengths: [5200] });
assert.equal((await qx()).normalizedItemCode.slice(0, 2), "PC");
await api.bcMapping.save({ ...mapping, prefixes: { ...mapping.prefixes, QX: "XS" } });
assert.equal((await qx()).normalizedItemCode.slice(0, 2), "PS");
const recovery = await pull("ITEM", api.products.bcSync);
const productId = (await qx()).localStatus.productMasterId;
assert.equal((await api.products.get(productId)).status, "DRAFT");
assert.equal(recovery.details.syncLogs.find(row => row.externalNo === itemNo).status, "SYNCED");
await api.products.update(productId, { status: "PUBLISHED" });

await pull("CUSTOMER", api.customers.syncFromBc);
const customer = (await api.customers.list({ search: "C-00015" })).data[0];
assert.ok(customer);
const bsoNo = "BSO-25002", scope = { customerNo: customer.registrationNumber };
assert.deepEqual((await api.projects.bcSearch({ bsoNoPrefix: bsoNo }, { customerNo: "C-00001" })).items, []);
await api.projects.bcImport({ bsoNos: [bsoNo] }, scope);
const project = (await api.projects.listByCustomer(customer.id)).data.find(row => row.externalKey === bsoNo);
assert.equal(project.allowedProductCount, 1);
await api.projects.update(project.id, { maxLoadsPerOrder: 30 });
await api.projects.updateSelfCollection(project.id, { items: [{ ProductMasterId: productId, selfCollectionEnabled: true }] });
await pull("BLANKET_SALES_ORDER", api.projects.bcSync, { customerId: customer.id });
assert.equal((await api.projects.get(project.id)).maxLoadsPerOrder, 30);
assert.equal((await api.projects.listAllowedProducts(project.id, { isAllowed: "true" })).data[0].selfCollectionEnabled, true);
const bcLine = bcProjects.find(row => row.no === bsoNo).lines[0];
bcLine.status = "INACTIVE";
await pull("BLANKET_SALES_ORDER", api.projects.bcSync, { customerId: customer.id });
assert.equal((await api.orders.availableProducts({ projectId: project.id })).meta.total, 0);
bcLine.status = "ACTIVE";
await pull("BLANKET_SALES_ORDER", api.projects.bcSync, { customerId: customer.id });
assert.equal((await api.orders.availableProducts({ projectId: project.id })).meta.total, 1);

const account = await api.customers.createUser({ CustomerId: customer.id, fullName: customer.name, email: customer.email,
  RoleId: roles.find(role => role.name === "Customer Creator").id, ProjectIds: [], status: "ACTIVE" });
await api.projects.assignAccounts(project.id, { AccountIds: [account.id] });
auth.save(await api.auth.demoAccount(account.id), project.id);
await assert.rejects(api.projects.update(project.id, { maxLoadsPerOrder: 31 }), /permission/);
assert.deepEqual((await api.orders.availableProducts({ fulfillmentMethod: "SELF_COLLECTION" })).data.map(row => row.id), [productId]);
const truck = (await api.trucks.list({ status: "ACTIVE" })).data.find(row => row.status === "ACTIVE");
const config = await api.orders.config();
const order = { ProjectId: project.id, fulfillmentMethod: "DELIVERY", TruckId: truck.id, customerPoBase: bsoNo,
  deliveryStartDate: config.earliestDeliveryDate, deliveryEndDate: config.earliestDeliveryDate, orderCreationMode: "COMBINE",
  items: [{ ProductMasterId: productId, lengthMm: 3000, quantity: 1 }] };
await assert.rejects(api.orders.create({ ...order, truckCount: 31 }), /Maximum 30 loads/);
const { orders: [created] } = await api.orders.create({ ...order, truckCount: 30 });
assert.ok(created.id);
await assert.rejects(api.orders.create({ ...order, ProjectId: 2, truckCount: 1 }), /not available/);
auth.save(admin);

const failed = await pull("ITEM", api.products.bcSync, { omitItemNo: itemNo, incomplete: true });
assert.equal(failed.run.status, "FAILED");
assert.equal((await api.products.get(productId)).status, "PUBLISHED");
const removed = await pull("ITEM", api.products.bcSync, { omitItemNo: itemNo });
assert.match(removed.details.syncLogs.find(row => row.externalNo === itemNo).message, /PUBLISHED → INACTIVE/);
assert.equal((await api.orders.availableProducts({ projectId: project.id })).meta.total, 0);
assert.deepEqual(await api.productionPlannings.products({ search: "BC panel with prefix QX" }), []);
assert.equal((await api.orders.get(created.id)).Items[0].ProductMasterId, productId);
await pull("ITEM", api.products.bcSync);
assert.equal((await api.products.get(productId)).status, "PUBLISHED");
await api.products.update(productId, { status: "INACTIVE" });
await pull("ITEM", api.products.bcSync, { omitItemNo: itemNo });
await pull("ITEM", api.products.bcSync);
assert.equal((await api.products.get(productId)).status, "INACTIVE");

const yardId = "yard-2", laneNo = "YRD-B-L01";
await api.yards.demoBeforeLaneSync(yardId, laneNo);
await pull("RESOURCE", api.yards.enqueueResourceSync);
const yard = await api.yards.get(yardId);
assert.equal(yard.lanes.find(lane => lane.no === laneNo).laneStatus, "NEW");
await api.yards.update(yardId, { ...yard, lanes: yard.lanes.filter(lane => lane.laneStatus !== "MISSING_FROM_BC").map(lane => ({
  BcResourceId: lane.BcResourceId, capacityMeters: lane.capacityMeters ?? 12.345,
})) });
const plannedLane = async () => (await api.productionPlannings.yardLanes(yardId)).lanes.find(lane => lane.laneCode === laneNo);
assert.equal((await plannedLane()).capacityMm, 12345);
assert.equal((await plannedLane()).ready, true);
await pull("RESOURCE", api.yards.enqueueResourceSync, { omitLaneNo: laneNo });
assert.equal((await plannedLane()).ready, false);
await pull("RESOURCE", api.yards.enqueueResourceSync);
assert.equal((await api.yards.get(yardId)).lanes.find(lane => lane.no === laneNo).laneStatus, "NEEDS_CONFIGURATION");
assert.equal((await plannedLane()).ready, false);

const snapshot = plannings.find(plan => plan.status === "PROCESSED");
const initial = snapshot.sources[0].densityUsedKgPerM3;
const density = await api.settings.concreteDensity();
const rows = Object.entries({ ...density.byPanelType, XS_WATERPROOF: 2370, X2: 1350 }).map(([panelType, density]) => ({ panelType, density }));
await assert.rejects(api.settings.updateConcreteDensity({ fallback: 1100, rows: [...rows, rows[0]] }), /once/);
await api.settings.updateConcreteDensity({ fallback: 1100, rows });
assert.equal((await api.productionPlannings.products()).find(product => product.panelType === "X2").concreteDensityKgPerM3, 1350);
assert.equal((await api.productionPlannings.get(snapshot.id)).sources[0].densityUsedKgPerM3, initial);
const estimated = calculateLineVolume({ quantity: 1, lengthMm: 3000, widthMm: 600, dryWeightPerM2: 100, concreteDensityKgPerM3: null }, true);
assert.equal(estimated.isDensityEstimated, true);
assert.match(estimated.error, /1,100 kg/);
assert.equal(generateItemCode("PX0706407600XXXXW30", 3000), "PS07064076003000W30");
console.log("PASS Journey 0: pull audit, mapping recovery, BSO onboarding, customer cap, product lifecycle, yard-to-planning handoff and density snapshots");
