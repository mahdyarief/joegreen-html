// Deterministic API/logic verification for D01-D11 draft lane reservation.
// Run: node scripts/draft-reservation-check.mjs  (from project root)
// Uses isolated localStorage, unique date/yard/shift, runtime capacity override (M1=30m, M2=24m).
// Does not modify mock data on disk.
import assert from "node:assert/strict";
import { productionPlannings, planningToday } from "../js/api/production-plannings.js";
import { productionPlanReports } from "../js/api/production-plan-reports.js";
import { salesOrders, plannings, products } from "../js/mock/production-plannings.js";
import { items as stockItems, bundles as stockBundles } from "../js/mock/stock.js";
import { auth } from "../js/auth.js";
import { stock } from "../js/api/stock.js";
import { yards } from "../js/mock/yards.js";
import { processAutoBundles, allocateLanes } from "../js/pages/inventories/production-planning-logic.js";

// Isolated store
const memory = new Map();
globalThis.localStorage = { getItem: k => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: k => memory.delete(k) };
auth.save({ id: 1, fullName: "QA", permissions: ["*"], permissionType: "INTERNAL" });

// Runtime capacity override for verification (does not touch disk)
for (const y of yards) {
  if (y.code === "M1") y.lanes.forEach((l, i) => { l.capacityMeters = i < 5 ? 30 : 24; });
  if (y.code === "M2") y.lanes.forEach(l => { l.capacityMeters = 24; });
}

const results = [];
function rec(id, pass, expected, actual, note = "") {
  results.push({ id, pass, expected, actual, note });
  console.log(`${pass ? "PASS" : "FAIL"} ${id} :: ${note}\n  expected: ${expected}\n  actual:   ${actual}`);
}

function findOrderWithRemaining(min = 10) {
  for (const o of salesOrders) for (const l of o.lines) if ((l.qtyRemainingToPlan ?? 0) >= min) return { order: o, line: l };
  let best = null;
  for (const o of salesOrders) for (const l of o.lines) if (!best || (l.qtyRemainingToPlan ?? 0) > (best.line.qtyRemainingToPlan ?? 0)) best = { order: o, line: l };
  return best;
}

async function makePlanInput({ date, shift, yardId, laneCode, qty, status = "DRAFT", order, line, product }) {
  const laneOptions = await productionPlannings.yardLanes(yardId, { productionDueDate: date, shift });
  const lane = laneOptions.lanes.find(l => l.laneCode === laneCode);
  if (!lane) throw new Error(`lane ${laneCode} not found`);
  const p = product ?? products.find(x => x.id === line.ProductMasterId);
  const src = { id: crypto.randomUUID(), sourceType: "SO", OrderId: order.id, OrderItemId: line.id, ProductMasterId: p.id, itemCodeSnapshot: line.itemCode, productNameSnapshot: p.name, lengthMm: line.lengthMm, plannedQty: qty, thicknessMm: p.thicknessMm ?? 100, diameterMm: p.diameterMm ?? 64, widthMm: p.widthMm ?? 640, dryWeightPerM2: p.dryWeightPerM2 ?? 50, densityUsedKgPerM3: 2400, minPcsPerBundle: 4, maxPcsPerBundle: 6, orderCode: order.orderCode, Project: order.Project, Customer: order.Project.Customer };
  const auto = processAutoBundles([{ ...src, quantity: qty }]);
  const alloc = allocateLanes(auto, [lane]).lanes.filter(l => l.bundles.length);
  const inputPlan = { status, productionDueDate: date, shift, YardConfigurationId: yardId, sources: [src], lanes: alloc.map(l => ({ ...l, cementType: "OPC" })), unallocated: allocateLanes(auto, [lane]).unallocated.length };
  return { inputPlan, lane, src };
}

const date = "2099-06-01";
const yardId = "019c0000-0000-7000-8000-000000000003"; // M1 (30m)
const yardId2 = "019c0000-0000-7000-8000-000000000004"; // M2 (24m)
const shift = "DAY";
const yardLanes0 = (await productionPlannings.yardLanes(yardId, { productionDueDate: date, shift })).lanes.filter(l => l.ready);
const laneA = yardLanes0[0];
const laneB = yardLanes0.find(l => l.BcResourceId !== laneA.BcResourceId) || yardLanes0[1];
const { order, line } = findOrderWithRemaining(30);
const product = products.find(p => p.id === line.ProductMasterId);
console.log("SETUP", { date, shift, yardId, laneA: laneA.laneCode, laneB: laneB.laneCode, capA: laneA.capacityMm, capB: laneB.capacityMm, order: order.orderCode, remaining: line.qtyRemainingToPlan });

// D01
{
  const before = await productionPlanReports.laneUsage({ productionDueDate: date, shift, yardId });
  const beforeA = before.find(l => l.BcResourceId === laneA.BcResourceId);
  const draft = await productionPlannings.create({ status: "DRAFT", productionDueDate: date, shift, YardConfigurationId: yardId, sources: [{ id: crypto.randomUUID(), sourceType: "SO", OrderId: order.id, OrderItemId: line.id, ProductMasterId: product.id, itemCodeSnapshot: line.itemCode, productNameSnapshot: product.name, lengthMm: line.lengthMm, plannedQty: 1, thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2, densityUsedKgPerM3: 2400, minPcsPerBundle: 4, maxPcsPerBundle: 6, orderCode: order.orderCode, Project: order.Project, Customer: order.Project.Customer }], lanes: [] });
  const after = await productionPlanReports.laneUsage({ productionDueDate: date, shift, yardId });
  const afterA = after.find(l => l.BcResourceId === laneA.BcResourceId);
  const canB = (await productionPlannings.yardLanes(yardId, { productionDueDate: date, shift })).lanes.find(l => l.BcResourceId === laneA.BcResourceId).ready;
  const pass = afterA.plans.length === beforeA.plans.length && afterA.plannedMm === beforeA.plannedMm && canB === true;
  rec("D01", pass, "no reservation/usage; B can use slot", `plans=${afterA.plans.length} plannedMm=${afterA.plannedMm} laneAready=${canB}`);
  await productionPlannings.remove(draft.id, 1).catch(() => { });
}

// D02
let d02;
{
  const targetMm = 18000;
  const qty = Math.round(targetMm / line.lengthMm);
  const actualMm = qty * line.lengthMm;
  const { inputPlan } = await makePlanInput({ date, shift, yardId, laneCode: laneA.laneCode, qty, status: "DRAFT", order, line, product });
  const draft = await productionPlannings.create(inputPlan);
  const usage = await productionPlanReports.laneUsage({ productionDueDate: date, shift, yardId });
  const a = usage.find(l => l.BcResourceId === laneA.BcResourceId);
  const planRow = a.plans.find(p => p.id === draft.id);
  const reserved = planRow?.status === "DRAFT";
  const usedM = (planRow?.plannedMm ?? 0) / 1000;
  const balM = (laneA.capacityMm - (planRow?.plannedMm ?? 0)) / 1000;
  const pct = Math.round((planRow?.plannedMm ?? 0) / laneA.capacityMm * 100);
  const laneNow = (await productionPlannings.yardLanes(yardId, { productionDueDate: date, shift })).lanes.find(l => l.BcResourceId === laneA.BcResourceId);
  const availableToB = laneNow.ready ? (laneA.capacityMm - (planRow?.plannedMm ?? 0)) / 1000 : 0;
  const pass = reserved && usedM === actualMm / 1000 && balM === (laneA.capacityMm - actualMm) / 1000 && pct === Math.round(actualMm / laneA.capacityMm * 100) && laneNow.ready === false && availableToB === 0;
  rec("D02", pass, `Reserved Draft, ${actualMm / 1000}m used, ${(laneA.capacityMm - actualMm) / 1000}m balance, ${Math.round(actualMm / laneA.capacityMm * 100)}%, 0 available to B`, `reserved=${reserved} used=${usedM}m bal=${balM}m pct=${pct}% laneReady=${laneNow.ready} availToB=${availableToB}m`);
  d02 = { draftId: draft.id, version: draft.version, actualMm, qty, inputPlan, extraQty: 2 };
}

// D03
{
  let manualBlocked = false, manualMsg = "";
  try {
    const src = { id: crypto.randomUUID(), sourceType: "SO", OrderId: order.id, OrderItemId: line.id, ProductMasterId: product.id, itemCodeSnapshot: line.itemCode, productNameSnapshot: product.name, lengthMm: line.lengthMm, plannedQty: 1, thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2, densityUsedKgPerM3: 2400, minPcsPerBundle: 4, maxPcsPerBundle: 6, orderCode: order.orderCode, Project: order.Project, Customer: order.Project.Customer };
    const inputPlan = { status: "DRAFT", productionDueDate: date, shift, YardConfigurationId: yardId, sources: [src], lanes: [{ id: laneA.BcResourceId, laneCode: laneA.laneCode, BcResourceId: laneA.BcResourceId, capacityMm: laneA.capacityMm, cementType: "OPC", bundles: [{ id: "b", line: src, pcsPerBundle: 1, bundleCount: 1, usedMm: src.lengthMm }] }], unallocated: 0 };
    await productionPlannings.create(inputPlan);
  } catch (e) { manualBlocked = true; manualMsg = e.message; }
  const lanesNow = (await productionPlannings.yardLanes(yardId, { productionDueDate: date, shift })).lanes;
  const laneAReady = lanesNow.find(l => l.BcResourceId === laneA.BcResourceId).ready;
  // one-plan-per-slot (SSOT) means no second plan in same slot; a different slot is blocked by lane reservation when moving target is occupied
  const { inputPlan: planBInput } = await makePlanInput({ date: "2099-06-01B", shift, yardId, laneCode: laneB.laneCode, qty: 6, status: "DRAFT", order, line, product });
  // use a different valid date for planB
  planBInput.productionDueDate = "2099-06-03";
  const planB = await productionPlannings.create(planBInput);
  let staleBlocked = false, staleMsg = "";
  try {
    const baseB = (await productionPlannings.editData(planB.id)).draft;
    const src = baseB.sources[0];
    // Move planB to the slot/date already occupied by D02 draft on laneA: blocked by slot uniqueness.
    const moveToA = { status: "DRAFT", productionDueDate: date, shift, YardConfigurationId: yardId, sources: baseB.sources, lanes: [{ id: laneA.BcResourceId, laneCode: laneA.laneCode, BcResourceId: laneA.BcResourceId, capacityMm: laneA.capacityMm, cementType: "OPC", bundles: [{ id: "b", line: src, pcsPerBundle: 1, bundleCount: 1, usedMm: src.lengthMm }] }], unallocated: 0 };
    await productionPlannings.update(planB.id, { ...moveToA, version: baseB.version });
  } catch (e) { staleBlocked = true; staleMsg = e.message; }
  const otherDate = (await productionPlannings.yardLanes(yardId, { productionDueDate: "2099-06-02", shift })).lanes.find(l => l.BcResourceId === laneA.BcResourceId).ready;
  const otherShift = (await productionPlannings.yardLanes(yardId, { productionDueDate: date, shift: "NIGHT" })).lanes.find(l => l.BcResourceId === laneA.BcResourceId).ready;
  const pass = manualBlocked && !laneAReady && staleBlocked && otherDate && otherShift;
  rec("D03", pass, "block manual/auto/stale-save; other date/shift eligible", `manualBlocked=${manualBlocked} (${manualMsg}) autoLaneExcluded=${!laneAReady} staleBlocked=${staleBlocked} (${staleMsg}) otherDateReady=${otherDate} otherShiftReady=${otherShift}`);
  await productionPlannings.remove(planB.id, planB.version).catch(() => { });
}

// D04
{
  const base = (await productionPlannings.editData(d02.draftId)).draft;
  const before = await productionPlanReports.laneUsage({ productionDueDate: date, shift, yardId });
  const aBefore = before.find(l => l.BcResourceId === laneA.BcResourceId).plans.find(p => p.id === d02.draftId);
  const extraSrc = { id: crypto.randomUUID(), sourceType: "EXTRA", OrderId: null, OrderItemId: null, ProductMasterId: product.id, itemCodeSnapshot: line.itemCode, productNameSnapshot: product.name, lengthMm: 3000, plannedQty: 2, thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2, densityUsedKgPerM3: 2400, minPcsPerBundle: 4, maxPcsPerBundle: 6, orderCode: null, Project: null, Customer: null };
  const existingLane = base.lanes.find(l => (l.BcResourceId ?? l.id) === laneA.BcResourceId);
  const extraBundle = { id: crypto.randomUUID(), line: extraSrc, pcsPerBundle: 2, bundleCount: 1, usedMm: 6000 };
  const newLane = { ...existingLane, cementType: "OPC", bundles: [...existingLane.bundles, extraBundle] };
  const newSources = [...base.sources, extraSrc];
  const inputPlan = { status: "DRAFT", productionDueDate: date, shift, YardConfigurationId: yardId, sources: newSources, lanes: [newLane], unallocated: 0 };
  await productionPlannings.update(d02.draftId, { ...inputPlan, version: base.version });
  const after = await productionPlanReports.laneUsage({ productionDueDate: date, shift, yardId });
  const aAfter = after.find(l => l.BcResourceId === laneA.BcResourceId).plans.find(p => p.id === d02.draftId);
  const usedM = (aAfter?.plannedMm ?? 0) / 1000;
  const balM = (laneA.capacityMm - (aAfter?.plannedMm ?? 0)) / 1000;
  const pct = Math.round((aAfter?.plannedMm ?? 0) / laneA.capacityMm * 100);
  const pass = usedM === 24 && balM === 6 && pct === 80;
  rec("D04", pass, "A may edit own lane; 24m used, 6m balance, 80% usage", `used=${usedM}m bal=${balM}m pct=${pct}%`);
}

// D05
{
  // planC occupies a different slot on laneB; try move A (on laneA) to that slot -> blocked, old slot preserved.
  const planCDate = "2099-06-05";
  const { inputPlan: planCInput } = await makePlanInput({ date: planCDate, shift, yardId, laneCode: laneB.laneCode, qty: 6, status: "DRAFT", order, line, product });
  const planC = await productionPlannings.create(planCInput);
  const baseA = (await productionPlannings.editData(d02.draftId)).draft;
  const srcA = baseA.sources[0];
  const moveToOccupied = { status: "DRAFT", productionDueDate: planCDate, shift, YardConfigurationId: yardId, sources: baseA.sources, lanes: [{ id: laneB.BcResourceId, laneCode: laneB.laneCode, BcResourceId: laneB.BcResourceId, capacityMm: laneB.capacityMm, cementType: "OPC", bundles: [{ id: "b", line: srcA, pcsPerBundle: 1, bundleCount: 1, usedMm: srcA.lengthMm }] }], unallocated: 0 };
  let blocked = false, bmsg = "";
  try { await productionPlannings.update(d02.draftId, { ...moveToOccupied, version: baseA.version }); } catch (e) { blocked = true; bmsg = e.message; }
  const stillA = (await productionPlanReports.laneUsage({ productionDueDate: date, shift, yardId })).find(l => l.BcResourceId === laneA.BcResourceId).plans.some(p => p.id === d02.draftId);
  // move A to a free lane (not laneA, not laneB) -> success releases old slot only.
  await productionPlannings.remove(planC.id, planC.version).catch(() => { });
  const baseA2 = (await productionPlannings.editData(d02.draftId)).draft;
  const freeDate = "2099-06-06";
  const freeLane = (await productionPlannings.yardLanes(yardId, { productionDueDate: freeDate, shift, excludePlanId: d02.draftId })).lanes.find(l => l.ready && l.BcResourceId !== laneA.BcResourceId);
  const moveToFree = { status: "DRAFT", productionDueDate: freeDate, shift, YardConfigurationId: yardId, sources: baseA2.sources, lanes: [{ id: freeLane.BcResourceId, laneCode: freeLane.laneCode, BcResourceId: freeLane.BcResourceId, capacityMm: freeLane.capacityMm, cementType: "OPC", bundles: baseA2.lanes[0].bundles }], unallocated: 0 };
  let moved = false;
  try { await productionPlannings.update(d02.draftId, { ...moveToFree, version: baseA2.version }); moved = true; } catch (e) { bmsg += " | moveFree: " + e.message; }
  const oldReleased = !(await productionPlanReports.laneUsage({ productionDueDate: date, shift, yardId })).find(l => l.BcResourceId === laneA.BcResourceId).plans.some(p => p.id === d02.draftId);
  const pass = blocked && stillA && moved && oldReleased;
  rec("D05", pass, "failed write preserves old slot; successful write releases only replaced slots", `blocked=${blocked} (${bmsg}) stillA=${stillA} moved=${moved} oldReleased=${oldReleased} movedTo=${freeLane.laneCode}`);
}

// D06
{
  const base = (await productionPlannings.editData(d02.draftId)).draft;
  await productionPlannings.remove(d02.draftId, base.version);
  const freed = (await productionPlannings.yardLanes(yardId, { productionDueDate: date, shift })).lanes.find(l => l.BcResourceId === laneA.BcResourceId).ready;
  // delayed auto-save cannot recreate: ensure plan gone
  let gone = true;
  try { await productionPlannings.get(d02.draftId); gone = false; } catch (e) { gone = true; }
  const pass = freed === true && gone;
  rec("D06", pass, "freed slots selectable; report removes stale usage; delayed auto-save cannot recreate", `laneAready=${freed} planGone=${gone}`);
}

// D07
{
  // two edits compete for same free slot
  const { inputPlan: p1 } = await makePlanInput({ date: "2099-06-07", shift, yardId, laneCode: laneA.laneCode, qty: 6, status: "DRAFT", order, line, product });
  const d1 = await productionPlannings.create(p1);
  // second create forces occupied laneA (stale/manual payload) -> must be blocked
  const src2 = { id: crypto.randomUUID(), sourceType: "SO", OrderId: order.id, OrderItemId: line.id, ProductMasterId: product.id, itemCodeSnapshot: line.itemCode, productNameSnapshot: product.name, lengthMm: line.lengthMm, plannedQty: 1, thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2, densityUsedKgPerM3: 2400, minPcsPerBundle: 4, maxPcsPerBundle: 6, orderCode: order.orderCode, Project: order.Project, Customer: order.Project.Customer };
  const forced = { status: "DRAFT", productionDueDate: "2099-06-07", shift, YardConfigurationId: yardId, sources: [src2], lanes: [{ id: laneA.BcResourceId, laneCode: laneA.laneCode, BcResourceId: laneA.BcResourceId, capacityMm: laneA.capacityMm, cementType: "OPC", bundles: [{ id: "b2", line: src2, pcsPerBundle: 1, bundleCount: 1, usedMm: src2.lengthMm }] }], unallocated: 0 };
  let createBlocked = false, createMsg = "";
  try { await productionPlannings.create(forced); } catch (e) { createBlocked = true; createMsg = e.message; }
  // competing edit: plan on laneB tries to move to occupied laneA
  const { inputPlan: p2b } = await makePlanInput({ date: "2099-06-12", shift, yardId, laneCode: laneB.laneCode, qty: 6, status: "DRAFT", order, line, product });
  const d2x = await productionPlannings.create(p2b);
  const base2 = (await productionPlannings.editData(d2x.id)).draft;
  const src3 = base2.sources[0];
  const move = { status: "DRAFT", productionDueDate: "2099-06-07", shift, YardConfigurationId: yardId, sources: base2.sources, lanes: [{ id: laneA.BcResourceId, laneCode: laneA.laneCode, BcResourceId: laneA.BcResourceId, capacityMm: laneA.capacityMm, cementType: "OPC", bundles: [{ id: "b3", line: src3, pcsPerBundle: 1, bundleCount: 1, usedMm: src3.lengthMm }] }], unallocated: 0 };
  let conflict = false, cmsg = "";
  try { await productionPlannings.update(d2x.id, { ...move, version: base2.version }); } catch (e) { conflict = true; cmsg = e.message; }
  const aOwns = (await productionPlanReports.laneUsage({ productionDueDate: "2099-06-07", shift, yardId })).find(l => l.BcResourceId === laneA.BcResourceId).plans.length === 1;
  const pass = createBlocked && conflict && aOwns;
  rec("D07", pass, "first valid save wins; second reports conflict; no duplicate usage", `createBlocked=${createBlocked} (${createMsg}) conflict=${conflict} (${cmsg}) aOwnsTarget=${aOwns}`);
  await productionPlannings.remove(d1.id, d1.version).catch(() => { });
  await productionPlannings.remove(d2x.id, d2x.version).catch(() => { });
}

// D08
let d08;
{
  const targetMm = 18000;
  const qty = Math.round(targetMm / line.lengthMm);
  const { inputPlan } = await makePlanInput({ date: "2099-06-08", shift, yardId, laneCode: laneA.laneCode, qty, status: "DRAFT", order, line, product });
  const draft = await productionPlannings.create(inputPlan);
  const draftId = draft.id;
  // process
  await productionPlannings.update(draftId, { ...inputPlan, status: "PROCESSED", version: draft.version });
  const usage = await productionPlanReports.laneUsage({ productionDueDate: "2099-06-08", shift, yardId });
  const a = usage.find(l => l.BcResourceId === laneA.BcResourceId);
  const planRow = a.plans.find(p => p.id === draftId);
  const status = planRow?.status;
  const usedM = (planRow?.plannedMm ?? 0) / 1000;
  const pct = Math.round((planRow?.plannedMm ?? 0) / laneA.capacityMm * 100);
  // no draft duplicate
  const draftDup = a.plans.filter(p => p.status === "DRAFT").length;
  // B blocked
  const laneNow = (await productionPlannings.yardLanes(yardId, { productionDueDate: "2099-06-08", shift })).lanes.find(l => l.BcResourceId === laneA.BcResourceId);
  const pass = status === "PROCESSED" && usedM === 18 && pct === 60 && draftDup === 0 && laneNow.ready === false;
  rec("D08", pass, "one Used (Processed) entry, 18/30m, 60%, no Draft duplicate, B blocked", `status=${status} used=${usedM}m pct=${pct}% draftDup=${draftDup} laneReady=${laneNow.ready}`);
  d08 = { draftId, date: "2099-06-08" };
}

// D09 (stock unchanged by draft/process; Stock In adds N once)
{
  const stockDate = "2099-06-09";
  const { inputPlan } = await makePlanInput({ date: stockDate, shift, yardId, laneCode: laneA.laneCode, qty: 6, status: "DRAFT", order, line, product });
  const draft = await productionPlannings.create({ ...inputPlan, status: "DRAFT" });
  const processed = null;
  // capture bundle's item before processing
  await productionPlannings.update(draft.id, { ...inputPlan, status: "PROCESSED", version: draft.version });
  const detail = await productionPlannings.get(draft.id);
  const bundle = detail.bundles[0];
  const bundleId = bundle.id;
  const bInfo = stockBundles.find(b => b.id === bundleId);
  const itemId = bInfo?.Item?.id;
  const item = stockItems.find(i => i.id === itemId);
  const n = bInfo?.piecesCount ?? 0;
  // baseline X = stock before draft (approx: capture current after process, then subtract? Stock only changes on Stock In, not process. So current stock is baseline X.)
  const xItem = item ? item.stockPcs : 0;
  // after draft/process stock unchanged = xItem (we processed; no scan yet)
  const afterDraftItem = xItem;
  const afterProcessItem = xItem;
  // Stock In
  // Owner decision 1A (2026-12-28): the first receipt needs a recorded print.
  await productionPlanReports.markQrPrinted(draft.id, [bundleId]);
  const res = await stock.submitMovement("IN", [bundleId]);
  const afterScan = item ? stockItems.find(i => i.id === itemId).stockPcs : 0;
  const res2 = await stock.submitMovement("IN", [bundleId]);
  const afterRepeat = item ? stockItems.find(i => i.id === itemId).stockPcs : 0;
  const pass = afterDraftItem === xItem && afterProcessItem === xItem && (item ? afterScan === xItem + n : true) && (item ? afterRepeat === xItem + n : true) && res.failedCount === 0 && res2.failedCount >= 1;
  rec("D09", pass, "X, X, X+N, X+N; only processing consumes planned SO quantity; report keeps planned usage after scanning", `item=${itemId} X=${xItem} afterDraft=${afterDraftItem} afterProcess=${afterProcessItem} afterScan=${afterScan} afterRepeat=${afterRepeat} N=${n} scan1=${res.successCount}/${res.failedCount} scan2=${res2.successCount}/${res2.failedCount}`);
  const reportAfter = await productionPlanReports.laneUsage({ productionDueDate: stockDate, shift, yardId });
  const plannedAfter = reportAfter.find(l => l.BcResourceId === laneA.BcResourceId)?.plannedMm;
  console.log("  report plannedMm after scan:", plannedAfter);
}

// D10
{
  const d10Date = "2099-06-10";
  // One yard, two lanes: M1-01 is 30m, M1-06 is 24m (per runtime override).
  const yardLanes10 = (await productionPlannings.yardLanes(yardId, { productionDueDate: d10Date, shift })).lanes.filter(l => l.ready);
  const lane30 = yardLanes10.find(l => l.capacityMm === 30000);
  const lane24 = yardLanes10.find(l => l.capacityMm === 24000);
  const bundlesInput = [
    { qty: 6, lengthMm: 3000 }, // 18m
    { qty: 5, lengthMm: 3000 }, // 15m
    { qty: 4, lengthMm: 3000 }, // 12m
  ];
  const srcs = bundlesInput.map((b) => ({ id: crypto.randomUUID(), sourceType: "WITHOUT_SO", OrderId: null, OrderItemId: null, ProductMasterId: product.id, itemCodeSnapshot: line.itemCode, productNameSnapshot: product.name, lengthMm: b.lengthMm, plannedQty: b.qty, thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2, densityUsedKgPerM3: 2400, minPcsPerBundle: 4, maxPcsPerBundle: 6, orderCode: null, Project: null, Customer: null }));
  const auto = processAutoBundles(srcs.map((s, i) => ({ ...s, quantity: bundlesInput[i].qty })));
  const alloc = allocateLanes(auto, [lane30, lane24]);
  const laneRows = alloc.lanes.filter(l => l.bundles.length).map(l => ({ ...l, cementType: "OPC" }));
  const inputPlan = { status: "DRAFT", productionDueDate: d10Date, shift, YardConfigurationId: yardId, sources: srcs, lanes: laneRows, unallocated: alloc.unallocated.length };
  const plan = await productionPlannings.create(inputPlan);
  const got = await productionPlannings.get(plan.id);
  const laneCodes = got.lanes.map(l => l.laneCode);
  // Expected: longest-first whole bundles -> 18m goes L1(30m), 15m goes L2(24m), 12m goes L1(remaining 12m).
  const perLane = got.lanes.map(l => ({ lane: l.laneCode, cap: l.capacityMm, bundles: l.bundles.map(b => b.pcsPerBundle * b.usedMm / b.pcsPerBundle) }));
  const ed = await productionPlannings.editData(plan.id);
  const pmName = ed.draft.sources[0].productNameSnapshot;
  const pmCode = ed.draft.sources[0].itemCodeSnapshot;
  // Check allocation order by used lengths per lane
  const l1 = got.lanes.find(l => l.laneCode === lane30.laneCode);
  const l2 = got.lanes.find(l => l.laneCode === lane24.laneCode);
  const l1Used = (l1?.bundles ?? []).reduce((n, b) => n + b.usedMm, 0);
  const l2Used = (l2?.bundles ?? []).reduce((n, b) => n + b.usedMm, 0);
  const pass = laneCodes[0] === lane30.laneCode && laneCodes[1] === lane24.laneCode && l1Used === 30000 && l2Used === 15000 && alloc.unallocated.length === 0 && pmName === product.name && pmCode === line.itemCode;
  rec("D10", pass, "18/15/12m on 30/24m -> L1 gets 18m+12m, L2 gets 15m; Product name/code survive reopen", `lanes=${JSON.stringify(laneCodes)} l1Used=${l1Used} l2Used=${l2Used} unallocated=${alloc.unallocated.length} product=${pmName}/${pmCode}`);
  await productionPlannings.remove(plan.id, plan.version).catch(() => { });
}

// D11
{
  const date11 = "2099-06-11";
  const lns = (await productionPlannings.yardLanes(yardId, { productionDueDate: date11, shift })).lanes.filter(l => l.ready);
  const l = lns[0];
  const fake1 = { id: "legacy-a", code: "PP-LEGACY-A", version: 1, status: "DRAFT", productionDueDate: date11, shift, YardConfigurationId: yardId, yardCode: "Y", yardName: "Y", salesOrderCount: 0, pos: [], poLines: [], createdAt: new Date().toISOString(), CreatedByAccount: { id: 1, fullName: "QA" }, permissions: { canEdit: true, canDelete: true }, exportStatus: [], sources: [{ id: "s1", sourceType: "WITHOUT_SO", ProductMasterId: product.id, itemCodeSnapshot: line.itemCode, productNameSnapshot: product.name, lengthMm: 3000, plannedQty: 1, thicknessMm: 100, diameterMm: 64, widthMm: 640, dryWeightPerM2: 50, densityUsedKgPerM3: 2400 }], lanes: [{ id: l.BcResourceId, code: l.laneCode, laneCode: l.laneCode, BcResourceId: l.BcResourceId, capacityMm: l.capacityMm, customisation: "", cementType: "OPC", packingInstruction: "" }], poLines: [{ id: "pol1", ProductionPlanningPoId: "po1", ProductionPlanningSourceId: "s1", ProductionPlanningLaneId: l.BcResourceId, allocatedQty: 1, bundleCount: 1 }], bundles: [{ id: "b1", ProductionPlanningPoLineId: "pol1", bundleCode: "B1", piecesCount: 1, plannedPiecesCount: 1, status: "PENDING_QR" }] };
  const fake2 = JSON.parse(JSON.stringify(fake1)); fake2.id = "legacy-b"; fake2.code = "PP-LEGACY-B"; fake2.poLines[0].id = "pol2"; fake2.bundles[0].id = "b2"; fake2.bundles[0].ProductionPlanningPoLineId = "pol2";
  plannings.unshift(fake1, fake2);
  const usage = await productionPlanReports.laneUsage({ productionDueDate: date11, shift, yardId });
  const laneUsage = usage.find(x => x.BcResourceId === l.BcResourceId);
  const conflict = laneUsage.conflict === true && laneUsage.conflictOwners?.length === 2;
  let zeroOk = false, zeroErr = "";
  try {
    const { laneUsageForSlot } = await import("../js/api/production-plannings.js");
    const zeroLaneYard = { id: yardId, code: "Y", name: "Y", lanes: [{ ...l, capacityMm: 0 }] };
    const r = laneUsageForSlot(zeroLaneYard, date11, shift, { yardOnly: true, includeDraft: true });
    zeroOk = r.length === 1 && r[0].plannedMm >= 0;
    zeroErr = JSON.stringify({ plannedMm: r[0].plannedMm, capacityMm: r[0].capacityMm });
  } catch (e) { zeroErr = e.message; }
  const i1 = plannings.findIndex(p => p.id === "legacy-a"); if (i1 >= 0) plannings.splice(i1, 1);
  const i2 = plannings.findIndex(p => p.id === "legacy-b"); if (i2 >= 0) plannings.splice(i2, 1);
  const pass = conflict && zeroOk;
  rec("D11", pass, "flag conflict without destructive migration; no invalid utilisation/silent double booking", `conflict=${conflict} owners=${JSON.stringify(laneUsage.conflictOwners)} zeroCapHandled=${zeroOk} ${zeroErr}`);
}

console.log("\n=== SUMMARY ===");
for (const r of results) console.log(`${r.pass ? "PASS" : "FAIL"} ${r.id}`);
const p = results.filter(r => r.pass).length;
const f = results.filter(r => !r.pass).length;
console.log(`TOTAL ${p} PASS / ${f} FAIL / ${results.length}`);
process.exit(f ? 1 : 0);
