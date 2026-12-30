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

// Owner decision 2026-12-30: new Adjustments start In Stock only. The scenarios below that adjust a QR Generated
// original are records saved before that rule, built with createLegacyAdjustment; they must still read, stock in and validate.
const { adjustments, createLegacyAdjustment } = await import("../js/api/adjustments.js");
const origin = batch[0];
const lengthMm = origin.Item.lengthMm;
const group = { ProductMasterId: origin.ProductMaster.id, sourceBundleIds: [origin.id], sourceLengthMm: lengthMm,
  results: [{ lengthMm: lengthMm - 1000, bundles: [{ qty: 1, piecesCount: 2 }] },
    { lengthMm, bundles: [{ qty: 1, piecesCount: 3 }] }] };
await assert.rejects(createLegacyAdjustment({groups:[group]}), /reason/);
const mixed = await createLegacyAdjustment({groups:[{...group,reason:"Two cut shorter, one crushed"}]});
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

// Owner decisions 2026-12-29, PM-INV-03 / 04 / 06. Six lanes of one item: M2-13..16 are four SO lines, M2-17/18 are Without SO.
{
  const { salesOrders } = await import("../js/mock/production-plannings.js");
  const { bundles: stockBundles } = await import("../js/mock/stock.js");
  const { adjustments: records } = await import("../js/mock/adjustments.js");
  const { adjustmentLabels } = await import("../js/lib/adjustment-types.js");
  const { bundleQrSheet } = await import("../js/lib/bundle-qr-sheet.js");
  const p = plannings.find(row => row.code === "PP-20261227-013");
  const at = code => {
    const laneRow = p.lanes.find(row => row.laneCode === code);
    const poLine = p.poLines.find(row => row.ProductionPlanningLaneId === laneRow.id);
    const src = p.sources.find(row => row.id === poLine.ProductionPlanningSourceId);
    const [b6, b5, b4] = p.bundles.filter(b => b.ProductionPlanningPoLineId === poLine.id).sort((a, b) => b.piecesCount - a.piecesCount);
    const soLine = salesOrders.find(order => order.id === src.OrderId)?.lines.find(row => row.id === src.OrderItemId);
    return { id: laneRow.id, src, b6, b5, b4, soLine, report: () => deriveReport(p).lanes.find(row => row.id === laneRow.id) };
  };
  const [a, b, c, d, w1, w2] = ["M2-13", "M2-14", "M2-15", "M2-16", "M2-17", "M2-18"].map(at);
  assert.deepEqual([a, b, c, d, w1, w2].map(l => l.src.sourceType), ["SO", "SO", "SO", "SO", "WITHOUT_SO", "WITHOUT_SO"]);
  assert.deepEqual([a.b6, a.b5, a.b4].map(x => x.piecesCount), [6, 5, 4]);
  const L = a.b6.Item.lengthMm, ProductMasterId = a.b6.ProductMaster.id;
  const RECUT_X = 1200; // a valid step below the 2,450 mm panels on M2-07
  const make = (sources, results, reason) => createLegacyAdjustment({ groups: [{ ProductMasterId, sourceLengthMm: L,
    sourceBundleIds: sources.map(x => x.id), results, reason }] });
  const same = (...sizes) => [{ lengthMm: L, bundles: sizes.map(piecesCount => ({ qty: 1, piecesCount })) }];
  const planned = l => l.soLine.qtyProductionPlanned;
  const receive = async ids => assert.equal((await stock.submitMovement("IN", ids)).successCount, ids.length);
  const close = (l, extra = {}) => { const r = l.report(); return productionPlanReports.validateLane(p.id, l.id, {
    expectedKey: r.validationKey, expectedStockInBundles: r.stockInBundles, note: "Adjusted, nothing more to receive", ...extra }); };
  await productionPlanReports.markQrPrinted(p.id, [d, w1, w2].flatMap(l => [l.b5.id, l.b4.id]));

  // PM-INV-03: original-length results never mix two SO lines; nothing is written on rejection.
  const before = [records.length, stockBundles.length, planned(b), planned(c)];
  await assert.rejects(make([b.b6, c.b6], same(6, 6)), /Repack each Sales Order separately\. Take replacement pieces from stock without a Sales Order\./);
  await assert.rejects(make([b.b6, c.b6], same(6, 5), "One broken"), /Repack each Sales Order separately/);
  assert.deepEqual([records.length, stockBundles.length, planned(b), planned(c)], before);
  assert.deepEqual([b.b6.status, c.b6.status, b.b6.adjustedBy, b.b6.adjustmentReturnedPcs], ["QR_GENERATED", "QR_GENERATED", undefined, undefined]);
  // Crushing only and recutting only across SO lines stay allowed; each line gets its own pieces back.
  const [planA, planB, planC] = [a, b, c].map(planned);
  await make([a.b6, a.b5, a.b4, b.b4], [], "Lane damaged");
  assert.deepEqual([planned(a), planned(b)], [planA - 15, planB - 4]);
  const recut = await make([b.b5, c.b5], [{ lengthMm: L / 2, bundles: [{ qty: 4, piecesCount: 5 }] }], "Cut to half length");
  assert.deepEqual([planned(b), planned(c)], [planB - 9, planC - 5]);
  console.log("PASS PM-INV-03 two SO lines rejected without writes when original-length pieces are kept; crushing or recutting only allowed");

  // Owner example: SO-A 6 PCS + Without SO 6 PCS, one broken, results 6 + 5. SO-A keeps 6, nothing returns.
  const example = await adjustments.get((await make([c.b6, w1.b6], same(6, 5), "One piece broken")).id);
  assert.deepEqual([example.groups[0].returnedPcs, example.groups[0].returnedTo.length, planned(c)], [0, 0, planC - 5]);
  const [full, short] = example.generatedBundles;
  assert.deepEqual(full.adjustmentAllocations, [{ bundleId: c.b6.id, pieces: 6 }]);
  assert.deepEqual(short.adjustmentAllocations, [{ bundleId: w1.b6.id, pieces: 5 }]);
  await receive([full.id]);
  const soSource = c.report().sources[0];
  assert.deepEqual([soSource.stockInBundles, soSource.stockInPcs, soSource.adjustmentReturn], [1, 6, 5]);
  console.log("PASS PM-INV-03 SO 6 + Without SO 6 -> 6 + 5 accepted, the SO keeps 6 and the loss stays outside the SO");

  // PM-INV-04: 6 -> 3 + 3 of the same length. One received is not complete, both received completes the lane.
  for (const [l, name] of [[d, "SO"], [w2, "Without SO"]]) {
    const start = l.soLine && planned(l);
    const split = await make([l.b6], [{ lengthMm: L, bundles: [{ qty: 2, piecesCount: 3 }] }]);
    await receive([l.b5.id, l.b4.id]);
    let r = l.report();
    // The unscanned replacements show as one pending bundle (the original they replace) and their pieces.
    assert.deepEqual([r.stockInBundles, r.stockInPcs, r.pendingCodes.length, r.pendingBundles, r.pendingPcs, r.laneStatus, r.canValidate], [2, 9, 0, 1, 6, "ON_CHECKING", true]);
    await receive([split.generatedBundles[0].id]);
    r = l.report();
    assert.deepEqual([r.stockInBundles, r.stockInPcs, r.gapBundles, r.pendingBundles, r.pendingPcs, r.laneStatus, r.canValidate], [2, 12, 1, 1, 3, "ON_CHECKING", true]);
    await receive([split.generatedBundles[1].id]);
    r = l.report();
    assert.deepEqual([r.stockInBundles, r.stockInPcs, r.gapBundles, r.gapPcs, r.pendingBundles, r.pendingPcs, r.laneStatus, r.canValidate], [3, 15, 0, 0, 0, 0, "COMPLETED", false]);
    if (l.soLine) assert.deepEqual([planned(l), r.returnedPcs], [start, 0]);
    console.log(`PASS PM-INV-04 ${name} 6 -> 3 + 3: one replacement received is not complete, both complete the lane`);
  }
  const whole = deriveReport(p);
  assert.equal(whole.percentageStockIn, whole.stockInBundles / whole.plannedBundles * 100);
  assert.equal(whole.stockInBundles, whole.lanes.reduce((n, row) => n + row.stockInBundles, 0));
  assert.equal(whole.completed, 2);

  // Extra source: the same trace, checked on its source row (the lane also holds other sources).
  const extraSource = p.sources.find(row => row.sourceType === "EXTRA");
  const extraLine = p.poLines.find(row => row.ProductionPlanningSourceId === extraSource.id);
  const extra = p.bundles.find(row => row.ProductionPlanningPoLineId === extraLine.id);
  const extraRow = () => deriveReport(p).lanes.flatMap(row => row.sources).find(row => row.poLineId === extraLine.id);
  assert.equal(extra.piecesCount, 3);
  const extraSplit = await createLegacyAdjustment({ groups: [{ ProductMasterId: extra.ProductMaster.id, sourceLengthMm: extra.Item.lengthMm,
    sourceBundleIds: [extra.id], results: [{ lengthMm: extra.Item.lengthMm, bundles: [{ qty: 1, piecesCount: 2 }, { qty: 1, piecesCount: 1 }] }] }] });
  await receive([extraSplit.generatedBundles[0].id]);
  assert.deepEqual([extraRow().stockInBundles, extraRow().stockInPcs, extraRow().gapBundles], [0, 2, 1]);
  await receive([extraSplit.generatedBundles[1].id]);
  assert.deepEqual([extraRow().stockInBundles, extraRow().stockInPcs, extraRow().gapBundles], [1, 3, 0]);
  console.log("PASS PM-INV-04 Extra source counts as received through its replacements");

  // Crushed lane: nothing pending, nothing received. Validate is offered, closes it Not Completed, returns nothing twice.
  let r = a.report();
  assert.deepEqual([r.stockInBundles, r.pendingCodes.length, r.pendingPcs, r.returnedPcs, r.canValidate], [0, 0, 0, 15, true]);
  await assert.rejects(close(a), /Confirm closing/);
  await close(a, { confirmEmpty: true });
  r = a.report();
  assert.deepEqual([r.laneStatus, r.canValidate, r.returnedPcs, r.sources[0].validationReturn, planned(a)], ["NOT_COMPLETED", false, 15, 0, planA - 15]);
  // Recut lane: the shorter bundles are received as their own item and do not close the lane.
  const lastRecut = await make([b.b6], [{ lengthMm: L / 2, bundles: [{ qty: 2, piecesCount: 6 }] }], "Cut to half length");
  await receive(lastRecut.generatedBundles.map(row => row.id));
  r = b.report();
  assert.deepEqual([r.stockInBundles, r.stockInPcs, r.pendingCodes.length, r.laneStatus, r.canValidate], [0, 0, 0, "QR_GENERATED", true]);
  assert.notEqual(r.laneStatus, "COMPLETED");
  await close(b, { confirmEmpty: true });
  r = b.report();
  assert.deepEqual([r.laneStatus, r.returnedPcs, r.sources[0].validationReturn, planned(b)], ["NOT_COMPLETED", 15, 0, planB - 15]);
  console.log("PASS PM-INV-04 crushed and recut lanes are closed by Validate as Not Completed with no second return");

  // Owner decision 2026-12-29: a result QR still unscanned when the lane is validated is void, like any unused QR.
  const live = row => stockBundles.find(b => b.id === row.id);
  const failIn = async id => assert.deepEqual((({ status, reason }) => [status, reason])((await stock.submitMovement("IN", [id])).results[0]), ["FAILED", "INVALID_STATUS"]);
  // Without SO (6 -> 5): the QR is void and nothing returns to a Sales Order.
  await receive([w1.b5.id, w1.b4.id]);
  r = w1.report();
  assert.deepEqual([r.pendingBundles, r.pendingPcs, r.resultCodes, r.resultReturns, r.canValidate], [1, 5, [short.bundleCode], [], true]);
  const orderTotals = () => JSON.stringify(salesOrders.flatMap(order => order.lines.map(row => [row.qtyProductionPlanned, row.qtyRemainingToPlan])));
  const totalsBefore = orderTotals();
  await close(w1);
  assert.deepEqual([live(short).status, live(short).validationLocked, orderTotals() === totalsBefore], ["INVALID", true, true]);
  await failIn(short.id);
  r = w1.report();
  assert.deepEqual([r.laneStatus, r.stockInBundles, r.stockInPcs, r.pendingBundles, r.pendingPcs, r.canValidate], ["NOT_COMPLETED", 2, 9, 0, 0, false]);
  console.log("PASS PM-INV-04 Without SO: unscanned result QR is void after Validate, rejected at scan, nothing returns to an SO");

  // SO lane M2-07 (6, 6, 6): short repack 6 -> 5, recut 6 -> 12 shorter, split 6 -> 3 + 3 with one half received.
  const x = at("M2-07"), XL = x.b6.Item.lengthMm, xProduct = x.b6.ProductMaster.id;
  const makeX = (source, results, reason) => createLegacyAdjustment({ groups: [{ ProductMasterId: xProduct, sourceLengthMm: XL, sourceBundleIds: [source.id], results, reason }] });
  const planX = planned(x);
  const [shortX] = (await makeX(x.b6, [{ lengthMm: XL, bundles: [{ qty: 1, piecesCount: 5 }] }], "One piece broken")).generatedBundles;
  const [cutX] = (await makeX(x.b5, [{ lengthMm: RECUT_X, bundles: [{ qty: 1, piecesCount: 6 }] }], "Cut shorter")).generatedBundles;
  assert.equal(planned(x), planX - 7);
  const staleKey = x.report().validationKey;
  const [halfA, halfB] = (await makeX(x.b4, [{ lengthMm: XL, bundles: [{ qty: 2, piecesCount: 3 }] }])).generatedBundles;
  const state = () => JSON.stringify([planned(x), x.soLine.qtyRemainingToPlan, [shortX, cutX, halfA, halfB].map(row => stockBundles.find(b => b.id === row.id).status)]);
  const untouched = state();
  // Stale confirm: an adjustment (then a scan) happened after the dialog was opened. Rejected, nothing written.
  await assert.rejects(close(x, { expectedKey: staleKey, confirmEmpty: true }), { status: 409 });
  const beforeScan = x.report();
  await receive([halfA.id]);
  await assert.rejects(close(x, { expectedKey: beforeScan.validationKey, expectedStockInBundles: beforeScan.stockInBundles, confirmEmpty: true }), { status: 409 });
  assert.equal(state(), untouched.replace('"QR_GENERATED","QR_GENERATED","QR_GENERATED","QR_GENERATED"', '"QR_GENERATED","QR_GENERATED","IN_STOCK","QR_GENERATED"'));
  r = x.report();
  assert.deepEqual([r.stockInBundles, r.stockInPcs, r.pendingBundles, r.pendingPcs, r.resultCodes, r.returnedPcs],
    [0, 3, 2, 8, [shortX.bundleCode, halfB.bundleCode], 7]);
  assert.deepEqual(r.resultReturns.map(row => [row.resultCode, row.pcs, row.inLane]), [[shortX.bundleCode, 5, true], [halfB.bundleCode, 3, true]]);
  await close(x);
  assert.deepEqual([shortX, halfB, halfA, cutX].map(row => live(row).status), ["INVALID", "INVALID", "IN_STOCK", "QR_GENERATED"]);
  assert.equal(planned(x), planX - 15);
  r = x.report();
  assert.deepEqual([r.laneStatus, r.canValidate, r.pendingBundles, r.pendingPcs, r.resultCodes, r.returnedPcs, r.stockInPcs], ["NOT_COMPLETED", false, 0, 0, [], 15, 3]);
  await assert.rejects(close(x), { status: 409 });
  assert.equal(planned(x), planX - 15);
  await failIn(shortX.id);
  await failIn(halfB.id);
  // A received result of the validated lane cannot be received again; the shorter recut result is separate stock.
  assert.equal((await stock.submitMovement("OUT", [halfA.id])).successCount, 1);
  await failIn(halfA.id);
  await receive([cutX.id]);
  assert.equal(x.report().laneStatus, "NOT_COMPLETED");
  console.log("PASS PM-INV-04 SO lane: stale confirm rejected without writes; unscanned result QR void, SO pieces returned once; recut result stays valid; no re-IN");

  // One result QR over two lanes of the same SO line (3 + 3 -> 2, 2, 2). Validating either lane voids the whole QR.
  {
    const p2 = plannings.find(row => row.code === "PP-20261230-010");
    const lane2 = code => {
      const laneRow = p2.lanes.find(row => row.laneCode === code);
      const src = p2.sources.find(row => row.OrderItemId === "bc-prod-71-1");
      const poLine = p2.poLines.find(row => row.ProductionPlanningLaneId === laneRow.id && row.ProductionPlanningSourceId === src.id);
      const row = () => deriveReport(p2).lanes.find(l => l.id === laneRow.id).sources.find(source => source.poLineId === poLine.id);
      return { id: laneRow.id, row, first: p2.bundles.find(b => b.ProductionPlanningPoLineId === poLine.id), src,
        report: () => deriveReport(p2).lanes.find(row => row.id === laneRow.id) };
    };
    const [y, z] = [lane2("M2-01"), lane2("M2-02")];
    assert.deepEqual([y.first.piecesCount, z.first.piecesCount, y.row().plannedPcs, z.row().plannedPcs], [3, 3, 9, 9]);
    const soLine = salesOrders.find(order => order.id === y.src.OrderId).lines.find(row => row.id === y.src.OrderItemId);
    const start = soLine.qtyProductionPlanned;
    const [r1, r2, r3] = (await createLegacyAdjustment({ groups: [{ ProductMasterId: y.first.ProductMaster.id, sourceLengthMm: y.first.Item.lengthMm,
      sourceBundleIds: [y.first.id, z.first.id], results: [{ lengthMm: y.first.Item.lengthMm, bundles: [{ qty: 3, piecesCount: 2 }] }] }] })).generatedBundles;
    let ry = y.report();
    assert.deepEqual([ry.resultCodes, ry.resultReturns.map(row => [row.resultCode, row.pcs, row.inLane]), y.row().pendingPcs],
      [[r1.bundleCode, r2.bundleCode], [[r1.bundleCode, 2, true], [r2.bundleCode, 1, true], [r2.bundleCode, 1, false]], 9]);
    await productionPlanReports.validateLane(p2.id, y.id, { expectedKey: ry.validationKey, expectedStockInBundles: 0, confirmEmpty: true, note: "Lane not produced" });
    assert.deepEqual([r1, r2, r3].map(row => live(row).status), ["INVALID", "INVALID", "QR_GENERATED"]);
    assert.equal(soLine.qtyProductionPlanned, start - 10);
    ry = y.report();
    let rz = z.report();
    // The other lane shows its piece of the voided QR as returned and can still be closed.
    assert.deepEqual([ry.laneStatus, y.row().returnedPcs, rz.returnedPcs, rz.canValidate, rz.resultCodes, rz.resultReturns.map(row => row.pcs), rz.pendingPcs],
      ["NOT_COMPLETED", 9, 1, true, [r3.bundleCode], [2], 8]);
    await productionPlanReports.validateLane(p2.id, z.id, { expectedKey: rz.validationKey, expectedStockInBundles: 0, confirmEmpty: true, note: "Lane not produced" });
    rz = z.report();
    assert.deepEqual([live(r3).status, soLine.qtyProductionPlanned, rz.laneStatus, rz.returnedPcs, rz.canValidate], ["INVALID", start - 18, "NOT_COMPLETED", 9, false]);
    console.log("PASS PM-INV-04 one result QR over two lanes: voided whole by the first validation, the other lane shows its piece returned and closes without a second return");
  }

  // PM-INV-06: result labels print the type where planning labels print the lane.
  const sheet = async id => { const record = await adjustments.get(id); return [record, bundleQrSheet(record.code, adjustmentLabels(record))]; };
  const headings = text => [...text.matchAll(/<h2>([^<]*)<\/h2>/g)].map(match => match[1]);
  const [repackRecord, repackSheet] = await sheet(example.id);
  assert.deepEqual(headings(repackSheet), ["REPACKING"]);
  assert.deepEqual(repackRecord.groups[0].sourceBundles.map(row => row.laneCode), ["M2-15", "M2-17"]);
  assert.deepEqual(headings((await sheet(recut.id))[1]), ["RECUTTING"]);
  const both = await make([c.b4], [{ lengthMm: L / 2, bundles: [{ qty: 1, piecesCount: 2 }] }, { lengthMm: L, bundles: [{ qty: 1, piecesCount: 3 }] }], "One cut shorter");
  const [bothRecord, bothSheet] = await sheet(both.id);
  assert.deepEqual(headings(bothSheet).sort(), ["RECUTTING", "REPACKING"]);
  assert.deepEqual(adjustmentLabels(bothRecord).map(row => row.laneCode).sort(), ["RECUTTING", "REPACKING"]);
  assert.doesNotMatch(bothSheet + repackSheet, /M2-1\d/);
  console.log("PASS PM-INV-06 result labels print REPACKING or RECUTTING per bundle, source lanes stay in Adjustment Detail");

  // PM-INV-07 / PM-INV-08 through the API, on SO lanes M2-08 and M2-09 (6, 6, 6 of 2,450 mm; product 100 - max mm, step 50, maximum 6).
  {
    const [m, n] = [at("M2-08"), at("M2-09")], ML = m.b6.Item.lengthMm, product = m.b6.ProductMaster.id;
    const adjust = (sources, results, reason) => createLegacyAdjustment({ groups: [{ ProductMasterId: product, sourceLengthMm: ML, sourceBundleIds: sources.map(row => row.id), results, reason }] });
    const sizes = (lengthMm, ...rows) => [{ lengthMm, bundles: rows.map(([qty, piecesCount]) => ({ qty, piecesCount })) }];
    const snapshot = () => JSON.stringify([records.length, stockBundles.length, planned(m), planned(n), [m.b6, m.b5, n.b6, n.b5].map(row => row.status)]);
    const start = snapshot();
    for (const lengthMm of [50, 1225, 2425]) await assert.rejects(adjust([m.b6], sizes(lengthMm, [1, 6]), "Cut shorter"), /Recut length must be 100 - \d+ mm, in steps of 50 mm from 100 mm/);
    await assert.rejects(adjust([m.b6, m.b5], sizes(ML, [1, 8], [1, 4])), /A bundle of this product holds at most 6 pieces/);
    await assert.rejects(adjust([m.b6], sizes(100, [1, 7]), "Cut shorter"), /at most 6 pieces/);
    assert.equal(snapshot(), start);
    await adjust([m.b6, m.b5], sizes(ML, [2, 6]));
    await adjust([n.b6, n.b5], sizes(ML, [3, 4]));
    await adjust([m.b4], sizes(100, [1, 6]), "Cut to the minimum length");
    await adjust([n.b4], sizes(1200, [2, 6]), "Cut shorter");
    console.log("PASS PM-INV-07 / PM-INV-08 API: off-range and off-step recuts and 8 + 4 at maximum 6 rejected without writes; 6 + 6, 3 x 4, the exact minimum and a valid step accepted");
  }

  // Owner decision 2026-12-29, PM-INV-09: the historical shortfall measures the first receipt from production.
  // SO lanes M2-28 and M2-29 (6, 5, 4, 4 of one item).
  {
    const all = l => p.bundles.filter(row => row.ProductionPlanningPoLineId === l.b6.ProductionPlanningPoLineId);
    const [m, n] = [at("M2-28"), at("M2-29")], ML = m.b6.Item.lengthMm, product = m.b6.ProductMaster.id;
    assert.deepEqual([m, n].map(l => all(l).map(row => row.piecesCount).sort().join()), ["4,4,5,6", "4,4,5,6"]);
    const repack = (source, sizes, reason) => (source.status === "IN_STOCK" ? adjustments.create : createLegacyAdjustment)({ groups: [{ ProductMasterId: product, sourceLengthMm: ML, sourceBundleIds: [source.id],
      results: [{ lengthMm: ML, bundles: sizes.map(piecesCount => ({ qty: 1, piecesCount })) }], reason }] });
    const numbers = l => { const r = l.report(), s = r.sources[0]; return [r.gapPcs, s.stockInPcs, s.customReturn, s.adjustmentReturn, s.validationReturn, r.returnedPcs, r.laneStatus, r.canValidate]; };
    await productionPlanReports.markQrPrinted(p.id, [m, n].flatMap(l => all(l).map(row => row.id)));
    // Owner example: planned 6, received 6, then an Adjustment returns 2 to the SO. Shortfall stays 0.
    const [planM, planN] = [m, n].map(planned);
    await receive(all(m).map(row => row.id));
    assert.deepEqual(numbers(m), [0, 19, 0, 0, 0, 0, "COMPLETED", false]);
    await repack(m.b6, [4], "Two pieces broken in the yard");
    assert.deepEqual(numbers(m), [0, 19, 0, 2, 0, 2, "COMPLETED", false]);
    assert.equal(planned(m), planM - 2);
    console.log("PASS PM-INV-09 planned 6, received 6, Adjustment returns 2: shortfall 0, Adjustment Return 2, Returned to SO 2, lane stays Completed");

    // Received short through Adjust quantity (6 -> 5) is a shortfall of 1; a later Adjustment returning 1 more does not add to it.
    assert.equal((await stock.submitMovement("IN", [n.b6.id], auth.user, { [n.b6.id]: { piecesCount: 5, reason: "One piece short" } })).successCount, 1);
    assert.deepEqual(numbers(n).slice(0, 6), [14, 5, 1, 0, 0, 1]);
    await repack(n.b6, [4], "One piece broken in the yard");
    assert.deepEqual(numbers(n).slice(0, 6), [14, 5, 1, 1, 0, 2]);
    // Adjusted before Stock In (PM-INV-04): 4 -> 2 + 2 received covers the original, a short repack 4 -> 3 leaves 1 short.
    const [four, other] = all(n).filter(row => row.piecesCount === 4);
    const halves = await repack(four, [2, 2]);
    const shortResult = await repack(other, [3], "One piece broken");
    await receive([n.b5.id, ...halves.generatedBundles.map(row => row.id), shortResult.generatedBundles[0].id]);
    assert.deepEqual(numbers(n), [2, 17, 1, 2, 0, 3, "ON_CHECKING", true]);
    // Validate Lane closes it Not Completed. The unscanned 4 PCS result of the first bundle is void (PM-INV-04) and its
    // SO pieces return as Adjustment Return; the shortfall does not move.
    await close(n);
    assert.deepEqual(numbers(n), [2, 17, 1, 6, 0, 7, "NOT_COMPLETED", false]);
    assert.equal(planned(n), planN - 7);
    console.log("PASS PM-INV-09 received short 6 -> 5 then Adjustment returns 1 more: shortfall stays 1; adjusted before Stock In follows PM-INV-04 (covered 4 -> 2 + 2, short 4 -> 3)");
  }  // Owner decision 2026-12-30: a new Adjustment starts only from bundles that are In Stock.
  // SO lanes M2-19 and M2-20 (8, 6, 5 of one item, two SO lines); Without SO lanes M2-17 and M2-18 from above.
  {
    const [g, h] = [at("M2-19"), at("M2-20")], GL = g.b6.Item.lengthMm, gItem = items.find(row => row.id === g.b6.Item.id);
    assert.deepEqual([g, h].map(l => [l.b6, l.b5, l.b4].map(row => row.piecesCount).join()), ["8,6,5", "8,6,5"]);
    const create = (sources, results, reason) => adjustments.create({ groups: [{ ProductMasterId: sources[0].ProductMaster.id,
      sourceLengthMm: sources[0].Item.lengthMm, sourceBundleIds: sources.map(row => row.id), results, reason }] });
    const sizes = (...rows) => [{ lengthMm: GL, bundles: rows.map(([qty, piecesCount]) => ({ qty, piecesCount })) }];
    const notInStock = /This bundle is not in stock yet\. Stock In it first\.$/;
    const live = row => stockBundles.find(b => b.id === row.id);
    const snapshot = () => JSON.stringify([records.length, stockBundles.length, gItem.stockPcs, planned(g), planned(h), [g.b6, g.b5, h.b5].map(row => [row.status, row.adjustedBy])]);
    await productionPlanReports.markQrPrinted(p.id, [g, h].flatMap(l => [l.b6.id, l.b5.id, l.b4.id]));

    // A planned QR Generated bundle: repack, recut-free crushing, and next to an In Stock bundle. Nothing is written.
    let start = snapshot();
    await assert.rejects(create([g.b6], sizes([2, 4])), notInStock);
    await assert.rejects(create([g.b6], [], "Crushed in the yard"), notInStock);
    await receive([g.b6.id]);
    start = snapshot();
    await assert.rejects(create([g.b6, g.b5], sizes([2, 7])), notInStock);
    assert.equal(snapshot(), start);
    assert.deepEqual([g.b6.status, g.b5.status], ["IN_STOCK", "QR_GENERATED"]);
    console.log("PASS INV-04 In Stock only: a planned QR Generated bundle is rejected, alone and beside an In Stock bundle, without writes");

    // An Adjustment result that is not stocked in yet is rejected too; after its Stock In it can be adjusted.
    const [half, otherHalf] = (await create([g.b6], sizes([2, 4]))).generatedBundles.map(live);
    assert.deepEqual([g.b6.status, half.status, otherHalf.status], ["INVALID", "QR_GENERATED", "QR_GENERATED"]);
    start = snapshot();
    await assert.rejects(create([half], sizes([2, 2])), notInStock);
    assert.equal(snapshot(), start);
    await receive([half.id]);
    const again = await create([half], sizes([2, 2]));
    assert.deepEqual([half.status, again.generatedBundles.length], ["INVALID", 2]);
    console.log("PASS INV-04 In Stock only: an unscanned Adjustment result is rejected; once stocked in it is accepted");

    // In Stock bundles from two lanes. Two SO lines still follow PM-INV-03; crushing them together is allowed.
    await receive([g.b5.id, h.b5.id]);
    start = snapshot();
    await assert.rejects(create([g.b5, h.b5], sizes([2, 6])), /Repack each Sales Order separately/);
    assert.equal(snapshot(), start);
    const stockBefore = gItem.stockPcs;
    const crushed = await adjustments.get((await create([g.b5, h.b5], [], "Both damaged in the yard")).id);
    assert.deepEqual(crushed.groups[0].sourceBundles.map(row => [row.laneCode, row.previousStatus, row.isStockDeducted]),
      [["M2-19", "IN_STOCK", true], ["M2-20", "IN_STOCK", true]]);
    assert.deepEqual([g.b5.status, h.b5.status, gItem.stockPcs], ["INVALID", "INVALID", stockBefore - 12]);
    // Without SO, lanes M2-17 and M2-18 (both closed above): 5 + 5 In Stock become 6 + 4.
    const wItem = items.find(row => row.id === w1.b5.Item.id), wStock = wItem.stockPcs;
    assert.deepEqual([w1.b5.status, w2.b5.status, w1.b5.piecesCount, w2.b5.piecesCount], ["IN_STOCK", "IN_STOCK", 5, 5]);
    const joined = await adjustments.get((await create([w1.b5, w2.b5], same(6, 4))).id);
    assert.deepEqual(joined.groups[0].sourceBundles.map(row => row.laneCode), ["M2-17", "M2-18"]);
    assert.deepEqual([w1.b5.status, w2.b5.status, wItem.stockPcs, joined.generatedBundles.map(row => row.status).join()], ["INVALID", "INVALID", wStock - 10, "QR_GENERATED,QR_GENERATED"]);
    await receive(joined.generatedBundles.map(row => row.id));
    assert.equal(wItem.stockPcs, wStock);
    console.log("PASS INV-04 In Stock only: In Stock bundles from two lanes are accepted (PM-INV-03 still applies to two SO lines); stock leaves and returns with the results");
  }
}
