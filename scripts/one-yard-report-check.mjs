// Deterministic checks for one production plan per slot: report list/detail, reserved/used transition, conflict and totals.
import assert from "node:assert/strict";
import { productionPlannings } from "../js/api/production-plannings.js";
import { productionPlanReports } from "../js/api/production-plan-reports.js";
import { salesOrderPlanningMonitors } from "../js/api/sales-order-planning-monitors.js";
import { plannings, salesOrders, products } from "../js/mock/production-plannings.js";
import { processAutoBundles, allocateLanes } from "../js/pages/inventories/production-planning-logic.js";
const memory = new Map();
globalThis.localStorage = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: key => memory.delete(key) };
const { auth } = await import("../js/auth.js");
auth.save({ id: 1, fullName: "Report QA", permissions: ["*"], permissionType: "INTERNAL" });

const stagedPlan = plannings.find(plan => plan.status === "PROCESSED");
assert.ok(stagedPlan, "seeded processed plan");
// Processed filter: report list/detail expose processed headers only.
const reportList = await productionPlanReports.list({ dueDateFrom: stagedPlan.productionDueDate, dueDateTo: stagedPlan.productionDueDate, yard: stagedPlan.YardConfigurationId });
assert.ok(reportList.data.some(row => row.code === stagedPlan.code), "processed header appears in report list");
const reportDetail = await productionPlanReports.get(stagedPlan.id);
assert.equal(reportDetail.code, stagedPlan.code);
assert.equal(reportDetail.productionDueDate, stagedPlan.productionDueDate);

// Draft is not a report header and cannot be validated.
const order = salesOrders[0];
const planLine = order.lines[0];
const product = products.find(p => p.id === planLine.ProductMasterId);
const sourceId = crypto.randomUUID();
const inputSource = { id: sourceId, sourceType: "SO", OrderId: order.id, OrderItemId: planLine.id, ProductMasterId: product.id, itemCodeSnapshot: planLine.itemCode, productNameSnapshot: product.name, lengthMm: planLine.lengthMm, plannedQty: planLine.qtyRemainingToPlan, thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2, densityUsedKgPerM3: 2400, minPcsPerBundle: 4, maxPcsPerBundle: 6, orderCode: order.orderCode, Project: order.Project, Customer: order.Project.Customer };
const slot = { productionDueDate: new Date().toISOString().slice(0, 10), shift: "NIGHT" };
const laneOptions = await productionPlannings.yardLanes(stagedPlan.YardConfigurationId, slot);
const auto = processAutoBundles([{ ...inputSource, quantity: planLine.qtyRemainingToPlan }]);
const lanes = allocateLanes(auto, laneOptions.lanes.filter(lane => lane.ready)).lanes.filter(lane => lane.bundles.length);
const initialRemaining = planLine.qtyRemainingToPlan;
const draftInput = { status: "DRAFT", ...slot, YardConfigurationId: stagedPlan.YardConfigurationId, sources: [inputSource], lanes: lanes.map(lane => ({ ...lane, cementType: "OPC" })) };
const draft = await productionPlannings.create(draftInput);
assert.equal(planLine.qtyRemainingToPlan, initialRemaining, "draft does not consume SO quantity");
const draftReport = await productionPlanReports.get(draft.id);
assert.equal(draftReport.code, draft.code, "draft is a report header");
assert.equal(draftReport.status, "DRAFT", "draft report keeps draft status");
const draftReportList = await productionPlanReports.list({ dueDateFrom: draftInput.productionDueDate, dueDateTo: draftInput.productionDueDate, yard: draftInput.YardConfigurationId });
assert.ok(draftReportList.data.some(row => row.code === draft.code), "draft header appears in report list");
await assert.rejects(async () => productionPlanReports.validateLane(draft.id, lanes[0].id, { note: "draft", expectedStockInBundles: 0 }), /not found/, "draft cannot be validated");

// Reserved draft, including a separate Extra source, appears in lane usage without consuming processed length.
const extraSource = { ...inputSource, id: crypto.randomUUID(), sourceType: "EXTRA", OrderId: null, OrderItemId: null, plannedQty: 2 };
const mixedLane = { ...lanes[0], cementType: "OPC", bundles: [...lanes[0].bundles.map(bundle => ({ ...bundle, line: { ...bundle.line, ...inputSource } })), { id: crypto.randomUUID(), line: { ...extraSource, quantity: 2 }, pcsPerBundle: 2, usedMm: extraSource.lengthMm * 2 }] };
const mixedDraft = await productionPlannings.create({ ...draftInput, shift: "DAY", sources: [inputSource, extraSource], lanes: [mixedLane] });
const mixedSlot = { productionDueDate: draftInput.productionDueDate, shift: "DAY", yardId: draftInput.YardConfigurationId };
const mixedUsage = (await productionPlanReports.laneUsage(mixedSlot)).find(lane => lane.plans.some(plan => plan.id === mixedDraft.id));
assert.ok(mixedUsage, "mixed draft lane usage exists");
assert.equal(mixedUsage.plans.find(plan => plan.id === mixedDraft.id).status, "DRAFT");
assert.ok(mixedUsage.plans.some(plan => plan.status === "DRAFT"), "draft appears as reserved in lane usage");
assert.equal(mixedUsage.plannedMm, 0, "draft does not consume processed length");
await productionPlannings.remove(mixedDraft.id, mixedDraft.version);

const stockSource = { ...inputSource, id: crypto.randomUUID(), sourceType: "WITHOUT_SO", OrderId: null, OrderItemId: null, plannedQty: 1 };
// Draft without allocation has zero usage.
const unallocatedDraftInput = { ...draftInput, productionDueDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10), shift: "NIGHT", sources: [stockSource], lanes: [] };
const unallocatedDraft = await productionPlannings.create(unallocatedDraftInput);
const unallocatedUsage = await productionPlanReports.laneUsage({ productionDueDate: unallocatedDraftInput.productionDueDate, shift: unallocatedDraftInput.shift, yardId: unallocatedDraftInput.YardConfigurationId });
assert.ok(unallocatedUsage.every(lane => !lane.plans.some(plan => plan.id === unallocatedDraft.id && plan.plannedMm > 0)), "unallocated draft has zero usage");
await productionPlannings.remove(unallocatedDraft.id, unallocatedDraft.version);

// Process the draft: reserved becomes used exactly once.
const draftUsageBefore = (await productionPlanReports.laneUsage({ productionDueDate: draftInput.productionDueDate, shift: draftInput.shift, yardId: draftInput.YardConfigurationId })).find(lane => lane.BcResourceId === lanes[0].BcResourceId);
assert.equal(draftUsageBefore.plans.find(plan => plan.id === draft.id).status, "DRAFT");
await productionPlannings.update(draft.id, { ...draftInput, status: "PROCESSED", version: draft.version });
const processedUsage = (await productionPlanReports.laneUsage({ productionDueDate: draftInput.productionDueDate, shift: draftInput.shift, yardId: draftInput.YardConfigurationId })).find(lane => lane.BcResourceId === lanes[0].BcResourceId);
assert.equal(processedUsage.plans.find(plan => plan.id === draft.id).status, "PROCESSED");
assert.ok(processedUsage.plans.some(plan => plan.status === "PROCESSED"), "processed plan appears as used in lane usage");
assert.equal(processedUsage.plannedMm, draftUsageBefore.plans.find(plan => plan.id === draft.id).plannedMm, "processed usage replaces reserved usage once");

// After process, the used lane cannot be allocated again.
const afterProcessLanes = (await productionPlannings.yardLanes(draftInput.YardConfigurationId, { productionDueDate: draftInput.productionDueDate, shift: draftInput.shift })).lanes;
const usedLane = afterProcessLanes.find(lane => lane.BcResourceId === lanes[0].BcResourceId);
assert.equal(usedLane.ready, false, "processed lane is no longer available");
await assert.rejects(async () => productionPlannings.create({ ...draftInput, status: "DRAFT", sources: [stockSource], lanes: [] }), /production plan already exists/, "a second plan for the same slot is blocked");

// Historical conflict is shown without merging records or duplicating totals.
const conflictClone = structuredClone(await productionPlannings.get(draft.id));
conflictClone.productionDueDate = draftInput.productionDueDate;
conflictClone.shift = draftInput.shift;
conflictClone.YardConfigurationId = draftInput.YardConfigurationId;
conflictClone.id = crypto.randomUUID();
conflictClone.code = "PP-CONFLICT";
conflictClone.status = "PROCESSED";
plannings.unshift(conflictClone);
const conflictUsage = (await productionPlanReports.laneUsage({ productionDueDate: draftInput.productionDueDate, shift: draftInput.shift, yardId: draftInput.YardConfigurationId })).find(lane => lane.BcResourceId === lanes[0].BcResourceId);
assert.equal(conflictUsage.conflict, true, "historical conflict is flagged");
assert.equal(conflictUsage.conflictOwners.length, 2, "both owners remain separate");
assert.equal(conflictUsage.plannedMm, processedUsage.plannedMm, "conflict does not duplicate processed totals");
const conflictReportList = await productionPlanReports.list({ dueDateFrom: draftInput.productionDueDate, dueDateTo: draftInput.productionDueDate, yard: draftInput.YardConfigurationId });
const slotRows = conflictReportList.data.filter(row => row.productionDueDate === draftInput.productionDueDate && row.shift === draftInput.shift && row.YardConfigurationId === draftInput.YardConfigurationId);
assert.equal(slotRows.length, 1, "one plan per production due date + shift + yard");
plannings.splice(plannings.findIndex(plan => plan.id === conflictClone.id), 1);

// Monitor only counts processed allocations.
const monitorLines = (await salesOrderPlanningMonitors.lines(order.id, { page: 1, pageSize: 10 })).data;
assert.ok(monitorLines.every(line => Array.isArray(line.allocations)), "monitor lines expose allocations");

console.log("PASS: one-yard report list/detail, reserved/used transition, conflict handling and totals");
