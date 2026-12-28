// Deterministic in-memory checks for WP5/WP6; no browser or real backend writes.
import assert from "node:assert/strict";
import { stock } from "../js/api/stock.js";
import { salesOrderPlanningMonitors } from "../js/api/sales-order-planning-monitors.js";
import { deriveReport, productionPlanReports } from "../js/api/production-plan-reports.js";
import { items } from "../js/mock/stock.js";
import { plannings } from "../js/mock/production-plannings.js";
const memory = new Map(); globalThis.localStorage={getItem:key=>memory.get(key)??null,setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)};
const { auth }=await import("../js/auth.js");auth.save({id:1,fullName:"Inventory QA",permissions:["*"],permissionType:"INTERNAL"});

// Internal review #2, 16 December DAY. The same SO line also has 15 PCS on NIGHT.
const plan = plannings.find(p => p.code === "PP-20261213-005");
const source = plan.sources.find(s => s.orderCode?.includes("C032"));
const row = plan.poLines.find(r => r.ProductionPlanningSourceId === source.id);
const batch = plan.bundles.filter(b => b.ProductionPlanningPoLineId === row.id);
assert.deepEqual(batch.map(b => b.piecesCount), [6,6,6,6,6,6,4]);
const item = items.find(i => i.id === batch[0].Item.id);
const opening = item.stockPcs;
const lane = () => deriveReport(plan).lanes.find(l => l.id === row.ProductionPlanningLaneId);
async function check(expected) {
  const s = lane().sources.find(s => s.poLineId === row.id);
  const line = (await salesOrderPlanningMonitors.lines(source.OrderId)).data.find(l => l.id === source.OrderItemId);
  const day = line.allocations.find(a => a.id === row.id);
  assert.deepEqual([s.stockInPcs, s.customReturn, s.pendingPcs, s.validationReturn, s.returnedPcs], expected);
  assert.equal(item.stockPcs - opening, s.stockInPcs);
  assert.equal(day.returnedPcs, s.returnedPcs);
  assert.equal(day.currentPlannedPcs, 40 - s.returnedPcs);
  assert.equal(line.qtyProductionPlanned, day.currentPlannedPcs + 15);
  assert.equal(line.qtyRemainingToPlan, s.returnedPcs);
}
await check([0,0,40,0,0]);
assert.equal((await stock.submitMovement("IN", [batch[0].id])).results[0].reason, "QR_NOT_PRINTED");
await check([0,0,40,0,0]);
await productionPlanReports.markQrPrinted(plan.id, batch.map(b => b.id));
const edits = Object.fromEntries(batch.slice(1,3).map(b => [b.id, { piecesCount: 3, reason: "Broken during production" }]));
const receipt = await stock.submitMovement("IN", [0,1,2,6].map(i => batch[i].id), auth.user, edits);
assert.equal(receipt.successCount, 4);
assert.equal(receipt.results[1].quantityChange.returnedPcs, 3);
const history = await stock.inventoryMovements({ itemId: item.id, search: batch[1].bundleCode });
assert.equal(history.count, 1);
assert.equal(history.records[0].quantityChange.returnedPcs, 3);
await check([16,6,18,0,6]);
const validate = expectedKey => productionPlanReports.validateLane(plan.id, lane().id, {
  expectedKey, expectedStockInBundles: 4, note: "Remaining bundles not found",
});
await assert.rejects(validate("stale"), { status: 409 });
await validate(lane().validationKey);
await assert.rejects(validate(lane().validationKey), { status: 409 });
await check([16,6,0,18,24]);
assert.equal(batch[3].status, "INVALID");
assert.equal(batch[1].status, "IN_STOCK");
console.log("PASS C032 DAY 40 = 16 received + 6 custom + 18 validation, NIGHT 15 unchanged");

const { productionPlannings } = await import("../js/api/production-plannings.js");
const { allocateLanes, processAutoBundles } = await import("../js/pages/inventories/production-planning-logic.js");
const slot = { productionDueDate: "2027-01-18", shift: "DAY" };
const yard = await productionPlannings.yardLanes(plan.YardConfigurationId, slot);
const replacement = { ...source, id: crypto.randomUUID(), plannedQty: 24 };
const allocation = allocateLanes(processAutoBundles([{ ...replacement, quantity: 24 }]), yard.lanes);
assert.equal(allocation.unallocated.length, 0);
await productionPlannings.create({ ...slot, status: "PROCESSED", YardConfigurationId: plan.YardConfigurationId,
  sources: [replacement], lanes: allocation.lanes, unallocated: 0 });
const replanned = (await salesOrderPlanningMonitors.lines(source.OrderId)).data.find(l => l.id === source.OrderItemId);
assert.equal(replanned.qtyRemainingToPlan, 0);
assert.equal(replanned.qtyProductionPlanned, 55);
assert.equal(replanned.allocations.find(a => a.id === row.id).returnedPcs, 24);
assert.equal(replanned.allocations.reduce((n,a) => n + a.currentPlannedPcs, 0), 55);
console.log("PASS C032 replanned 24 PCS, original return preserved");

// Owner decisions 1A–3A. Use the additional processed allocation above.
const next = plannings.find(p => p.productionDueDate === slot.productionDueDate && p.shift === slot.shift && p.YardConfigurationId === plan.YardConfigurationId);
const empty = deriveReport(next).lanes.find(l => l.pendingPcs);
const closeEmpty = (confirmEmpty, note) => productionPlanReports.validateLane(next.id, empty.id, {
  expectedKey: empty.validationKey, expectedStockInBundles: 0, confirmEmpty, note,
});
await assert.rejects(closeEmpty(false, "All damaged"), /Confirm closing/);
await assert.rejects(closeEmpty(true, " "), /Required/);
assert.equal(deriveReport(next).lanes.find(l => l.id === empty.id).returnedPcs, 0);
await closeEmpty(true, "All damaged");
const closed = deriveReport(next).lanes.find(l => l.id === empty.id);
assert.deepEqual([closed.pendingPcs, closed.returnedPcs, closed.canValidate], [0, empty.pendingPcs, false]);
await assert.rejects(closeEmpty(true, "All damaged"), { status: 409 });
console.log("PASS zero scans require a reason, confirmation and current lane state");

const { adjustments } = await import("../js/api/adjustments.js");
const origin = batch[0];
const lengthMm = origin.Item.lengthMm;
const group = { ProductMasterId: origin.ProductMaster.id, sourceBundleIds: [origin.id], sourceLengthMm: lengthMm,
  results: [{ lengthMm: lengthMm - 1000, bundles: [{ qty: 1, piecesCount: 2 }] },
    { lengthMm, bundles: [{ qty: 1, piecesCount: 3 }] }] };
await assert.rejects(adjustments.create({groups:[group]}), /reason/);
const mixed = await adjustments.create({groups:[{...group,reason:"Two cut shorter, one crushed"}]});
const detail = await adjustments.get(mixed.id);
assert.equal(detail.groups[0].returnedPcs, 3);
const [shorter, retained] = detail.generatedBundles;
assert.equal(shorter.adjustmentAllocations.length, 0);
assert.equal(retained.adjustmentAllocations[0].pieces, 3);
assert.equal(item.stockPcs, opening + 10);
assert.equal((await stock.submitMovement("IN", [shorter.id,retained.id])).successCount, 2);
assert.equal(item.stockPcs, opening + 13);
assert.equal(lane().sources.find(s => s.poLineId === row.id).returnedPcs, 27);
console.log("PASS mixed adjustment preserves 3 original PCS, returns 3 and separates recut stock");
