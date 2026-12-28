// Undo rules in js/api/stock-movement-actions.js: stock, SO return, BC output and lane validation. In memory only.
import assert from "node:assert/strict";
import { stock } from "../js/api/stock.js";
import { deriveReport, productionPlanReports } from "../js/api/production-plan-reports.js";
import { bcIntegrationLogs } from "../js/mock/settings.js";
import { items, inventoryMovements } from "../js/mock/stock.js";
import { plannings, salesOrders } from "../js/mock/production-plannings.js";
import { stagedProductionOutputFailures } from "../js/mock/bc-production-output.js";
const memory = new Map(); globalThis.localStorage = { getItem: k => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: k => memory.delete(k) };
const { auth } = await import("../js/auth.js");
const admin = { id: 1, fullName: "Inventory QA", permissions: ["*"], permissionType: "INTERNAL" };
auth.save(admin);
// The mock posts to BC 600 ms after a scan; a manual clock keeps "pending" and "posted" deterministic.
let clock = Date.now(); Date.now = () => clock;
const postToBc = () => { clock += 1000; };

const plan = plannings.find(p => p.code === "PP-20261213-005");
const source = plan.sources.find(s => s.orderCode?.includes("C032"));
const row = plan.poLines.find(r => r.ProductionPlanningSourceId === source.id);
const batch = plan.bundles.filter(b => b.ProductionPlanningPoLineId === row.id);
const item = items.find(i => i.id === batch[0].Item.id), opening = item.stockPcs;
const line = salesOrders.find(o => o.id === source.OrderId).lines.find(l => l.id === source.OrderItemId);
const lane = () => deriveReport(plan).lanes.find(l => l.id === row.ProductionPlanningLaneId);
const state = () => { const s = lane().sources.find(s => s.poLineId === row.id);
  return [item.stockPcs - opening, s.pendingPcs, s.returnedPcs, line.qtyRemainingToPlan]; };
const latest = bundle => inventoryMovements.find(m => m.BundleId === bundle.id);
async function scan(direction, bundle, piecesCount) {
  const edits = piecesCount ? { [bundle.id]: { piecesCount, reason: "Broken" } } : {};
  assert.equal((await stock.submitMovement(direction, [bundle.id], auth.user, edits)).successCount, 1);
  return latest(bundle);
}
const undo = movement => stock.undoStockMovement({ stockMovementId: movement.id, reasonCode: "WRONG_QUANTITY" });
async function blocked(movement, reason) {
  const before = state();
  assert.match((await stock.undoPreview(movement.id)).eligibility.blockedReasonMessage, reason);
  await assert.rejects(async () => undo(movement), reason);
  assert.deepEqual(state(), before);
}
await productionPlanReports.markQrPrinted(plan.id, batch.map(b => b.id));
const start = state();

const short = await scan("IN", batch[0], 3);
assert.deepEqual(state(), [3, 34, 3, 3]);
await undo(short);
assert.deepEqual(state(), start);
assert.equal(batch[0].piecesCount, 6);
assert.equal(short.bcProductionEntryOutbox.status, "CANCELLED");
assert.equal(bcIntegrationLogs.find(r => r.id === short.bcProductionEntryOutbox.runId).status, "CANCELLED");
await blocked(short, /latest eligible/);
const rescan = await scan("IN", batch[0]);
assert.equal(rescan.bcProductionEntryOutbox.status, "PENDING");
console.log("PASS pending Stock In 6 -> 3 is undone once; stock, SO and BC output are released, rescan posts again");

postToBc();
await blocked(rescan, /Business Central/);
assert.equal(rescan.bcProductionEntryOutbox.status, "SUCCESS");
stagedProductionOutputFailures.add(batch[1].id);
const failed = await scan("IN", batch[1]);
postToBc();
await blocked(failed, /Business Central/);
assert.equal(failed.bcProductionEntryOutbox.status, "FAILED");
await stock.retryBcProductionEntry(failed.id);
await blocked(failed, /Business Central/);
console.log("PASS posted, failed and retried BC output each block undo without changing stock");

const out = await scan("OUT", batch[0]);
await blocked(rescan, /latest eligible/);
await undo(out);
assert.equal(batch[0].status, "IN_STOCK");
assert.equal(state()[0], 12);
console.log("PASS mistaken Stock Out is undone and the original receipt is kept");

const replanned = await scan("IN", batch[2], 3);
line.qtyRemainingToPlan -= 3; line.qtyProductionPlanned += 3;
await blocked(replanned, /already been planned/);
line.qtyRemainingToPlan += 3; line.qtyProductionPlanned -= 3;
auth.save({ ...admin, permissions: ["inventory.stock_movement.read"] });
await blocked(replanned, /permission/);
auth.save(admin);
const current = lane();
await productionPlanReports.validateLane(plan.id, current.id, { expectedKey: current.validationKey, expectedStockInBundles: current.stockInBundles, note: "Remaining bundles not found" });
await blocked(replanned, /already been validated/);
console.log("PASS replanned shortage, missing permission and validated lane block undo");
