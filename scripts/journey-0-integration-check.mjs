// Journey 0 acceptance through the same APIs used by the browser. No live BC connection.
import assert from "node:assert/strict";
import { api } from "../js/api.js";
import { auth } from "../js/auth.js";
import { on } from "../js/tour/events.js";
import { master, orderData } from "../js/mock/staging-data.js";
import { plannings } from "../js/mock/production-plannings.js";
import { mockSnapshot, restoreMockSnapshot, restoreState, saveNow } from "../js/mock/persist.js";
import { generateItemCode } from "../js/pages/inventories/item-code-logic.js";
import { generatePanelCode } from "../js/pages/master-data/product-logic.js";
import { calculateLineVolume } from "../js/pages/inventories/production-planning-volume.js";
import { bcItems } from "../js/mock/bc-items.js";
import { evaluateBcMapping } from "../js/api/bc-mapping.js";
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

const itemNo = "PG10064076003000N00";
const readItem = async () => (await api.products.bcSearch({ no: itemNo })).items[0];
const preview = no => evaluateBcMapping(bcItems.find(item => item.no === no));
const lintel = bcItems.find(item => item.no === itemNo);
const pg = (await api.panelTypes.list()).find(row => row.code === "G2R1");
await api.panelTypes.update(pg.code, { ...pg, active: false });
assert.match((await readItem()).localStatus.skipReason, /requires an active panel type/);
await api.panelTypes.update(pg.code, pg);
assert.deepEqual([(await readItem()).localStatus.status, (await readItem()).panelType], ["NEW", "G2R1"]);
const rearItem = "PC10040022000100F30";
await api.wireTypes.update("REAR", { label: "Rear", active: false });
const blockedRear = preview(rearItem);
assert.deepEqual([blockedRear.status, blockedRear.rule, blockedRear.fix.key], ["SKIPPED", "R2", "F30"]);
assert.equal((await api.products.bcSearch({ no: rearItem })).items[0].localStatus.status, "IMPORTED");
await api.wireTypes.update("REAR", { label: "Rear", active: true });
const mappedRear = preview(rearItem), groove = preview("PC10040046000100N0B");
assert.deepEqual([mappedRear.panelType, mappedRear.wireType, mappedRear.wiredCode], ["XS", "REAR", "30"]);
assert.deepEqual([groove.status, groove.grooveCount, preview("PC15000006000100W30").rule], ["NEW", 4, "R5"]);
const customItem = "XS10040054504300W30";
assert.equal(preview(customItem).normalizedItemCode, "XC10040054504300W30");
const { standardLengths } = await api.settings.itemLengths();
await assert.rejects(api.settings.updateItemLengths({ standardLengths: [3300.5] }), /whole millimetres/);
await api.settings.updateItemLengths({ standardLengths: [...standardLengths, 4300] });
assert.equal(preview(customItem).normalizedItemCode, "XS10040054504300W30");
await api.settings.updateItemLengths({ standardLengths });
const grooveName = bcItems.find(item => item.no === "PC10040046000100N0B").description;
const draftType = {
  code: "test_panel", label: "Test panel", description: `  ${lintel.description}  `,
  productPrefix: "qa", standardPrefix: "qb", customPrefix: "qd",
};
await assert.rejects(api.panelTypes.create({ ...draftType, productPrefix: "PS" }), /already belongs to XS/);
await assert.rejects(api.panelTypes.create({ ...draftType, standardPrefix: "px" }), /Prefix PX already belongs to XS/);
await assert.rejects(api.panelTypes.create({ ...draftType, customPrefix: "ps" }), /Prefix PS already belongs to XS/);
await assert.rejects(api.panelTypes.create({ ...draftType, customPrefix: "pg" }), /Prefix PG already belongs/);
await assert.rejects(api.panelTypes.create({ ...draftType, customPrefix: draftType.productPrefix }), /different prefix/);
await assert.rejects(api.panelTypes.create({ ...draftType, customPrefix: "" }), /both/);
const type = await api.panelTypes.create(draftType);
assert.equal(type.code, "TEST_PANEL");
assert.equal(type.productPrefix, "QA");
assert.equal(type.description, lintel.description);
await assert.rejects(api.panelTypes.create(draftType), /already exists/);
const newPrefixItem = { ...lintel, no: itemNo.replace(/^PG/, "QB"), panel: null };
assert.equal(evaluateBcMapping(newPrefixItem).normalizedProductCode.slice(0, 2), "QA");
const pausedType = await api.panelTypes.update(type.code, { label: "Test panel renamed", description: grooveName, active: false });
assert.equal(pausedType.description, grooveName);
await assert.rejects(api.panelTypes.create({ ...draftType, code: "test_panel_duplicate", productPrefix: "qz" }), /Prefix QB already belongs to TEST_PANEL/);
assert.match(evaluateBcMapping(newPrefixItem).reason, /requires an active panel type/);
assert.equal((await api.panelTypes.update(type.code, { label: "Test panel renamed", active: true })).description, grooveName);
const { jobId: namedImport } = await api.products.bcImport({ itemNos: [itemNo] });
assert.equal((await api.products.bcImportStatus(namedImport)).result.summary.synced, 1);
const namedProductId = (await readItem()).localStatus.productMasterId;
await api.panelTypes.update(pg.code, { ...pg, description: grooveName });
assert.equal((await api.products.get(namedProductId)).name, grooveName);
await api.panelTypes.update(pg.code, { ...pg, description: "" });
assert.equal((await api.products.get(namedProductId)).name, lintel.description);
await api.panelTypes.update(pg.code, pg);
assert.equal((await api.panelTypes.list()).find(row => row.code === pg.code).seeded, true);
await assert.rejects(api.panelTypes.remove(pg.code), /Built-in panel types/);

const stagedOrder = orderData.orders[0];
const project = await api.projects.get(stagedOrder.ProjectId);
const customer = project.Customer;
const productId = stagedOrder.Items[0].ProductMasterId;
const bsoNo = project.bcBlanketOrderNo;
assert.equal((await api.products.get(productId)).status, "PUBLISHED");
const failed = await pull("ITEM", api.products.bcSync, { incomplete: true });
assert.equal(failed.run.status, "FAILED");
assert.equal((await api.products.get(productId)).status, "PUBLISHED");
const itemPull = await pull("ITEM", api.products.bcSync);
assert(["SUCCESS", "PARTIAL_SUCCESS"].includes(itemPull.run.status));
assert.equal((await api.products.get(productId)).status, "PUBLISHED");
const rearProductId = (await api.products.bcSearch({ no: rearItem })).items[0].localStatus.productMasterId;
assert.equal((await api.products.get(rearProductId)).status, "PUBLISHED");
const omittedPull = await pull("ITEM", api.products.bcSync, { itemNos: [rearItem], omitItemNo: rearItem });
assert.equal(omittedPull.run.status, "SUCCESS");
assert.match(omittedPull.details.syncLogs[0].message, /PUBLISHED → INACTIVE/);
assert.equal((await api.products.get(rearProductId)).status, "INACTIVE");
const returnedPull = await pull("ITEM", api.products.bcSync, { itemNos: [rearItem] });
assert.equal(returnedPull.run.status, "SUCCESS");
assert.equal(returnedPull.details.syncLogs[0].message, "INACTIVE → PUBLISHED");
assert.equal((await api.products.get(rearProductId)).status, "PUBLISHED");

await api.projects.update(project.id, { maxLoadsPerOrder: 30 });
await api.projects.updateSelfCollection(project.id, { items: [{ ProductMasterId: productId, selfCollectionEnabled: true }] });
const scope = { customerNo: customer.registrationNumber };
assert((await api.projects.bcSearch({ bsoNoPrefix: bsoNo }, scope)).items.some(row => row.localStatus.projectId === project.id));
const candidate = master.bcProjects.find(row => !row.linkedProjectId && row.bsoStatus === "IN_PROGRESS"
  && master.customers.some(company => company.registrationNumber === row.sellToCustomerNo));
const job = await api.projects.bcImport({ bsoNos: [candidate.no] });
await api.projects.bcImportStatus(job.jobId);
assert.equal((await api.projects.bcImportStatus(job.jobId)).result.summary.imported, 1);
const account = await api.customers.createUser({ CustomerId: customer.id, fullName: customer.name || customer.company, email: "journey-qa@joegreen.test",
  RoleId: roles.find(role => role.name === "Customer Creator").id, ProjectIds: [], status: "ACTIVE" });
await api.projects.assignAccounts(project.id, { AccountIds: [account.id] });
auth.save(await api.auth.demoAccount(account.id), project.id);
await assert.rejects(api.projects.update(project.id, { maxLoadsPerOrder: 31 }), /permission/);
await assert.rejects(api.panelTypes.create(draftType), /permission/);
assert.deepEqual((await api.orders.availableProducts({ fulfillmentMethod: "SELF_COLLECTION" })).data.map(row => row.id), [productId]);
const deliveryDate = firstAvailableCollectionDate(await api.orders.config(), false);
const order = { ProjectId: project.id, fulfillmentMethod: "DELIVERY", TruckId: stagedOrder.TruckId, customerPoBase: "JOURNEY-0-QA",
  deliveryStartDate: deliveryDate, deliveryEndDate: deliveryDate, orderCreationMode: "COMBINE",
  items: [{ ProductMasterId: productId, lengthMm: stagedOrder.Items[0].lengthMm, quantity: 1 }] };
await assert.rejects(api.orders.create({ ...order, truckCount: 31 }), /Maximum 30 loads/);
assert((await api.orders.create({ ...order, truckCount: 30 })).orders[0].id);
auth.save(admin);

const [configuredYard] = master.yards;
const yardId = configuredYard.id;
const { no: laneNo, capacityMeters } = configuredYard.lanes[0];
await api.yards.demoBeforeLaneSync(yardId, laneNo);
await pull("RESOURCE", api.yards.enqueueResourceSync);
const yard = await api.yards.get(yardId);
assert.equal(yard.lanes.find(lane => lane.no === laneNo).laneStatus, "NEW");
await api.yards.update(yardId, { ...yard, lanes: yard.lanes.map(lane => ({
  BcResourceId: lane.BcResourceId, capacityMeters: lane.capacityMeters ?? capacityMeters,
})) });
const plannedLane = async () => (await api.productionPlannings.yardLanes(yardId)).lanes.find(lane => lane.laneCode === laneNo);
assert.equal((await plannedLane()).capacityMm, capacityMeters * 1000);
assert.equal((await plannedLane()).ready, true);
await pull("RESOURCE", api.yards.enqueueResourceSync, { omitLaneNo: laneNo });
assert.equal(await plannedLane(), undefined);
assert.equal((await api.yards.get(yardId)).lanes.find(lane => lane.no === laneNo).laneStatus, "MISSING_FROM_BC");
await pull("RESOURCE", api.yards.enqueueResourceSync);
assert.equal((await api.yards.get(yardId)).lanes.find(lane => lane.no === laneNo).laneStatus, "NEEDS_CONFIGURATION");
assert.equal((await plannedLane()).ready, false);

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
const catalog = await api.panelTypes.list();
const waterproof = catalog.find(row => row.code === "XS_WATERPROOF");
const x2 = catalog.find(row => row.code === "X2");
const originalX2 = (await api.productionPlannings.products()).find(product => product.panelType === x2.code);
await assert.rejects(api.panelTypes.update(x2.code, { ...x2, dryWeightPerM2: 0 }), /positive Dry Weight/);
await api.panelTypes.update(waterproof.code, { ...waterproof, densityKgPerM3: 2370 });
const dryWeightReference = originalX2.dryWeightPerM2;
await api.panelTypes.update(x2.code, { ...x2, dryWeightPerM2: dryWeightReference, densityKgPerM3: 1350 });
await api.settings.updateConcreteDensity({ fallback: 1100, shiftVolumeLimitM3 });
await api.settings.updateConcreteDensity({ fallback: 1100 });
const cuttingAfter = await listForSnapshot();
assert.equal(cuttingAfter.totalM3, cuttingBefore.totalM3);
assert.equal(cuttingAfter.shiftVolumeLimitM3, shiftVolumeLimitM3);
assert.equal(cuttingAfter.overShiftVolumeLimit, true);
const planningX2 = (await api.productionPlannings.products()).find(product => product.id === originalX2.id);
assert.equal(planningX2.concreteDensityKgPerM3, 1350);
assert.equal(planningX2.dryWeightPerM2, originalX2.dryWeightPerM2);
assert.equal((await api.panelTypes.list()).find(row => row.code === x2.code).dryWeightPerM2, dryWeightReference);
assert.equal((await api.productionPlannings.get(snapshot.id)).sources[0].densityUsedKgPerM3, initial);
const estimated = calculateLineVolume({ quantity: 1, lengthMm: 3000, widthMm: 600, dryWeightPerM2: 100, concreteDensityKgPerM3: null }, true);
assert.equal(estimated.isDensityEstimated, true);
assert.match(estimated.error, /1,100 kg/);
assert.equal(generateItemCode("PX0706407600XXXXW30", 3000), "PS07064076003000W30");

// Products come only from BC (decided 2026-12-07); the staged PG item is already imported by the pull above, so check
// the codes a BC item mapped to the new type would get, and that its density survives deactivation.
const catalogCode = generatePanelCode({ panelType: type.code, thicknessMm: 100, diameterMm: 64, hollowCount: 7, widthMm: 600, wireType: "NON_WIRE" });
assert.equal(catalogCode, "QA1006407600XXXXN00");
assert.equal(generateItemCode(catalogCode, 3100), "QD10064076003100N00");
assert.equal(generateItemCode(catalogCode, 3000), "QB10064076003000N00");
const newDensity = [...rows, { panelType: type.code, density: 2370 }];
await api.settings.updateConcreteDensity({ fallback: 1100, rows: newDensity });
await api.panelTypes.update(type.code, { label: "Test panel renamed", active: false });
assert.ok(!(await api.panelTypes.options()).some(option => option.value === type.code));
assert.deepEqual((await api.panelTypes.options({ include: [type.code] })).find(option => option.value === type.code),
  { value: type.code, label: "Test panel renamed (Inactive)", active: false });
await api.settings.updateConcreteDensity({ fallback: 1100, rows: newDensity });
assert.equal((await api.settings.concreteDensity()).byPanelType[type.code], 2370);
await api.panelTypes.update(type.code, { label: type.label, active: true });
assert.ok((await api.panelTypes.options()).some(option => option.value === type.code));

// Wire Types catalog (MD-11) and staged product catalog invariants.
assert.equal(api.products.create, undefined);
const wireDraft = { code: "qa_wire", label: "QA Wire", usesWireCode: true, tail: "k" };
await assert.rejects(api.wireTypes.create({ ...wireDraft, tail: "F" }), /already belongs to REAR/);
const wireType = await api.wireTypes.create(wireDraft);
assert.equal(wireType.code, "QA_WIRE");
assert.equal(wireType.tail, "K");
assert.equal(wireType.seeded, false);
assert.equal((await api.wireTypes.list()).find(row => row.code === "REAR").seeded, true);
await assert.rejects(api.wireTypes.remove("REAR"), /Built-in wire types/);
await api.wireTypes.update(wireType.code, { label: "QA Wire renamed", active: false });
assert.ok(!(await api.wireTypes.options()).some(option => option.value === wireType.code));
assert.deepEqual((await api.wireTypes.options({ include: [wireType.code] })).find(option => option.value === wireType.code),
  { value: wireType.code, label: "QA Wire renamed (Inactive)", active: false });
await api.wireTypes.update(wireType.code, { label: wireType.label, active: true });
assert.ok((await api.wireTypes.options()).some(option => option.value === wireType.code));
const literalTail = preview("PC10040046000100N0B");
assert.deepEqual([literalTail.panelType, literalTail.wireType, literalTail.wiredCode, literalTail.grooveCount, literalTail.wireTail],
  ["XS", "NON_WIRE", "00", 4, "N0B"]);

const unused = await api.panelTypes.create({ code: "test_panel_delete", label: "Test unused panel", productPrefix: "qz" });
assert.equal(unused.seeded, false);
await api.settings.updateConcreteDensity({ fallback: 1100, rows: [...newDensity, { panelType: unused.code, density: 2370 }] });
assert.deepEqual(await api.panelTypes.remove(unused.code), { code: unused.code });
assert.ok(!(await api.panelTypes.list()).some(row => row.code === unused.code));
assert.equal((await api.settings.concreteDensity()).byPanelType[unused.code], undefined);
const unusedWire = await api.wireTypes.create({ code: "test_wire_delete", label: "Test unused wire", tail: "Z", usesWireCode: true });
assert.deepEqual(await api.wireTypes.remove(unusedWire.code), { code: unusedWire.code });
assert.ok(!(await api.wireTypes.list()).some(row => row.code === unusedWire.code));

assert.equal(saveNow(), true);
assert(restoreState());
const saved = mockSnapshot();
assert.equal(saved.objects.concreteDensity.shiftVolumeLimitM3, shiftVolumeLimitM3);
assert.equal(saved.arrays.panelTypes.find(row => row.code === x2.code).dryWeightPerM2, dryWeightReference);
assert.ok(saved.arrays.panelTypes.some(row => row.code === type.code && row.description === grooveName && row.active));
assert.ok(saved.arrays.wireTypes.some(row => row.code === wireType.code && row.active));
assert.equal((await api.wireTypes.list()).find(row => row.code === wireType.code).seeded, false);
console.log("PASS Journey 0: pull audit, mappings, BSO onboarding, staged catalog, planning, density snapshots, Panel Types and Wire Types catalogs");
