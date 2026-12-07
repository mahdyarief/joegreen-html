// Journey 0 acceptance through the same APIs used by the browser. No live BC connection.
import assert from "node:assert/strict";
import { api } from "../js/api.js";
import { auth } from "../js/auth.js";
import { on } from "../js/tour/events.js";
import { bcProjects } from "../js/mock/projects.js";
import { plannings } from "../js/mock/production-plannings.js";
import { restoreMockSnapshot, saveNow, STATE_KEY } from "../js/mock/persist.js";
import { generateItemCode } from "../js/pages/inventories/item-code-logic.js";
import { calculateLineVolume } from "../js/pages/inventories/production-planning-volume.js";
import { firstAvailableCollectionDate } from "../js/pages/projects/order-logic.js";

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
// Values below are entered by the test to exercise registration of a type outside the seed.
const draftType = { code: "test_panel", label: "Test panel", productPrefix: "qa", standardPrefix: "qb", customPrefix: "qd" };
await assert.rejects(api.panelTypes.create({ ...draftType, productPrefix: "PS" }), /already belongs to XS/);
await assert.rejects(api.panelTypes.create({ ...draftType, customPrefix: "" }), /both/);
const type = await api.panelTypes.create(draftType);
assert.equal(type.code, "TEST_PANEL");
assert.equal(type.productPrefix, "QA");
await assert.rejects(api.panelTypes.create(draftType), /already exists/);
await api.bcMapping.save({ ...mapping, prefixes: { ...mapping.prefixes, QX: type.code } });
assert.equal((await qx()).panelType, type.code);
assert.equal((await qx()).normalizedProductCode.slice(0, 2), "QA");
assert.equal((await qx()).normalizedItemCode.slice(0, 2), "QB");
await api.panelTypes.update(type.code, { label: "Test panel renamed", active: false });
assert.match((await qx()).localStatus.skipReason, /requires an active panel type/);
await api.bcMapping.save(await api.bcMapping.get()); // Preserve a mapping that already references it.
await api.panelTypes.update(type.code, { label: "Test panel renamed", active: true });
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
await assert.rejects(api.panelTypes.create(draftType), /permission/);
await assert.rejects(api.panelTypes.update(type.code, { label: type.label, active: false }), /permission/);
assert.deepEqual((await api.orders.availableProducts({ fulfillmentMethod: "SELF_COLLECTION" })).data.map(row => row.id), [productId]);
const truck = (await api.trucks.list({ status: "ACTIVE" })).data.find(row => row.status === "ACTIVE");
const config = await api.orders.config();
const deliveryDate = firstAvailableCollectionDate(config, false);
const order = { ProjectId: project.id, fulfillmentMethod: "DELIVERY", TruckId: truck.id, customerPoBase: bsoNo,
  deliveryStartDate: deliveryDate, deliveryEndDate: deliveryDate, orderCreationMode: "COMBINE",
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
assert.equal(await plannedLane(), undefined);
assert.equal((await api.yards.get(yardId)).lanes.find(lane => lane.no === laneNo).laneStatus, "MISSING_FROM_BC");
await pull("RESOURCE", api.yards.enqueueResourceSync);
assert.equal((await api.yards.get(yardId)).lanes.find(lane => lane.no === laneNo).laneStatus, "NEEDS_CONFIGURATION");
assert.equal((await plannedLane()).ready, false);
assert.deepEqual(await api.productionPlannings.yards({ search: "YRD-A" }), []);
assert.equal((await api.productionPlannings.historicalYards({ search: "YRD-A" }))[0].id, "yard-1");
await assert.rejects(api.productionPlannings.yardLanes("yard-1"), /Unable to load Yard or lane options/);

const snapshot = plannings.find(plan => plan.status === "PROCESSED");
const initial = snapshot.sources[0].densityUsedKgPerM3;
const density = await api.settings.concreteDensity();
const rows = Object.entries({ ...density.byPanelType, XS_WATERPROOF: 2370, X2: 1350 }).map(([panelType, density]) => ({ panelType, density }));
restoreMockSnapshot({ objects: { concreteDensity: { fallback: density.fallback, byPanelType: density.byPanelType } } });
assert.equal((await api.settings.concreteDensity()).shiftVolumeLimitM3, 80);
const listForSnapshot = () => api.productionPlannings.cuttingList({ date: snapshot.productionDueDate, yardId: snapshot.YardConfigurationId, shift: snapshot.shift });
const cuttingBefore = await listForSnapshot();
assert.equal(cuttingBefore.shiftVolumeLimitM3, 80);
assert.ok(cuttingBefore.totalM3 > 0);
const shiftVolumeLimitM3 = cuttingBefore.totalM3 / 2;
await assert.rejects(api.settings.updateConcreteDensity({ fallback: 1100, rows, shiftVolumeLimitM3: 0 }), /greater than 0/);
await assert.rejects(api.settings.updateConcreteDensity({ fallback: 1100, rows: [...rows, rows[0]] }), /once/);
await api.settings.updateConcreteDensity({ fallback: 1100, rows, shiftVolumeLimitM3 });
await api.settings.updateConcreteDensity({ fallback: 1100, rows });
const cuttingAfter = await listForSnapshot();
assert.equal(cuttingAfter.totalM3, cuttingBefore.totalM3);
assert.equal(cuttingAfter.shiftVolumeLimitM3, shiftVolumeLimitM3);
assert.equal(cuttingAfter.overShiftVolumeLimit, true);
assert.equal((await api.productionPlannings.products()).find(product => product.panelType === "X2").concreteDensityKgPerM3, 1350);
assert.equal((await api.productionPlannings.get(snapshot.id)).sources[0].densityUsedKgPerM3, initial);
const estimated = calculateLineVolume({ quantity: 1, lengthMm: 3000, widthMm: 600, dryWeightPerM2: 100, concreteDensityKgPerM3: null }, true);
assert.equal(estimated.isDensityEstimated, true);
assert.match(estimated.error, /1,100 kg/);
assert.equal(generateItemCode("PX0706407600XXXXW30", 3000), "PS07064076003000W30");

const newProduct = { category: "PANEL", panelType: type.code, status: "DRAFT", name: type.label,
  thicknessMm: 70, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "WIRED", wiredCode: "30" };
const catalogProduct = await api.products.create(newProduct);
assert.equal(catalogProduct.code, "QA0706407600XXXXW30");
assert.equal(generateItemCode(catalogProduct.code, 3100), "QD07064076003100W30");
const newDensity = [...rows, { panelType: type.code, density: 2370 }];
await api.settings.updateConcreteDensity({ fallback: 1100, rows: newDensity });
await api.panelTypes.update(type.code, { label: "Test panel renamed", active: false });
assert.ok(!(await api.panelTypes.options()).some(option => option.value === type.code));
assert.deepEqual((await api.panelTypes.options({ include: [type.code] })).find(option => option.value === type.code),
  { value: type.code, label: "Test panel renamed (Inactive)", active: false });
await assert.rejects(api.products.create(newProduct), /active panel type/);
await assert.rejects(api.products.update(catalogProduct.id, { panelType: "UNKNOWN", name: "Invalid" }), /active panel type/);
await assert.rejects(api.bcMapping.save({ ...mapping, prefixes: { ...mapping.prefixes, QX: type.code } }), /Panel type/);
await api.settings.updateConcreteDensity({ fallback: 1100, rows: newDensity });
const existing = await api.products.get(catalogProduct.id);
assert.equal(existing.concreteDensityKgPerM3, 2370);
assert.equal(existing.name, newProduct.name);
assert.equal(generateItemCode(existing.code, 3000), "QB07064076003000W30");
await api.products.update(catalogProduct.id, { panelType: type.code, name: "Existing panel" });
await api.panelTypes.update(type.code, { label: type.label, active: true });
assert.ok((await api.panelTypes.options()).some(option => option.value === type.code));
assert.equal(saveNow(), true);
assert.equal(JSON.parse(storage.get(STATE_KEY)).data.objects.concreteDensity.shiftVolumeLimitM3, shiftVolumeLimitM3);
assert.ok(JSON.parse(storage.get(STATE_KEY)).data.arrays.panelTypes.some(row => row.code === type.code && row.active));
console.log("PASS Journey 0: pull audit, mappings, BSO onboarding, lifecycle, planning, density snapshots and the Panel Types catalog");
