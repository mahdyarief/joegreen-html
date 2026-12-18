// Worker A: one production plan per production date + shift + yard.
// Run with: node scripts/one-yard-plan-check.mjs
import assert from "node:assert/strict";
import { plannings, salesOrders } from "../js/mock/production-plannings.js";
import { productionPlannings } from "../js/api/production-plannings.js";
import { planningYards } from "../js/api/planning-master-data.js";
import { auth } from "../js/auth.js";

const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
  removeItem: (key) => memory.delete(key),
};
auth.save({ id: 1, fullName: "One Yard QA", permissions: ["*"], permissionType: "INTERNAL" });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pass = (name) => console.log(`PASS ${name}`);

const basePlan = plannings[0];
const yards = await productionPlannings.yards();
const yardA = yards.find((yard) => yard.id === basePlan.YardConfigurationId) ?? yards[0];
const yardB = yards.find((yard) => yard.id !== yardA.id) ?? yardA;

function slot(date, shift = "DAY", yardId = yardA.id) {
  return { productionDueDate: date, shift, YardConfigurationId: yardId };
}

function cloneInput(slotValue, status = "DRAFT") {
  return {
    ...slotValue,
    status,
    sources: structuredClone(basePlan.sources),
    lanes: structuredClone(basePlan.lanes).map((lane) => ({ ...lane, cementType: "OPC" })),
    items: structuredClone(basePlan.items ?? []),
  };
}

function planCount(slotValue) {
  return plannings.filter((plan) =>
    plan.productionDueDate === slotValue.productionDueDate &&
    (plan.shift ?? "DAY") === slotValue.shift &&
    plan.YardConfigurationId === slotValue.YardConfigurationId).length;
}

try {
  // EMPTY lookup reads the whole in-memory collection without pagination.
  const emptySlot = slot("2099-01-01", "DAY", yardA.id);
  const empty = await productionPlannings.findBySlot(emptySlot);
  assert.equal(empty.state, "EMPTY");
  assert.equal(empty.plan, null);
  pass("findBySlot returns EMPTY for an unused slot");

  // Create stores one plan and lookup reports it as DRAFT.
  const draftSlot = slot("2099-01-02", "DAY", yardA.id);
  const created = await productionPlannings.create(cloneInput(draftSlot, "DRAFT"));
  assert.equal(created.status, "DRAFT");
  const foundDraft = await productionPlannings.findBySlot(draftSlot);
  assert.equal(foundDraft.state, "DRAFT");
  assert.deepEqual(foundDraft.plan, { id: created.id, code: created.code, status: "DRAFT", version: 1 });
  pass("create stores one plan and findBySlot reports DRAFT");

  // A second create for the same slot is rejected.
  const beforeDuplicate = planCount(draftSlot);
  await assert.rejects(async () => { await productionPlannings.create(cloneInput(draftSlot, "DRAFT")); }, /already exists/);
  assert.equal(planCount(draftSlot), beforeDuplicate);
  pass("duplicate create for the same slot is rejected");

  // The owner can update its own draft and keeps id and code.
  const detail = await productionPlannings.get(created.id);
  const updated = await productionPlannings.update(created.id, { ...cloneInput(draftSlot, "DRAFT"), version: detail.version });
  assert.equal(updated.id, created.id);
  assert.equal(updated.code, created.code);
  assert.equal(updated.version, 2);
  pass("own draft update keeps id and code");

  // Stale version is rejected before mutation.
  await assert.rejects(async () => { await productionPlannings.update(created.id, { ...cloneInput(draftSlot, "DRAFT"), version: 1 }); }, /changed/);
  pass("stale draft version is rejected");

  // Moving to an occupied slot fails and leaves both plans untouched.
  const occupiedSlot = slot("2099-01-03", "DAY", yardA.id);
  const occupied = await productionPlannings.create(cloneInput(occupiedSlot, "DRAFT"));
  const beforeMove = { source: await productionPlannings.get(created.id), target: await productionPlannings.get(occupied.id) };
  const createdVersion = (await productionPlannings.get(created.id)).version;
  await assert.rejects(async () => { await productionPlannings.update(created.id, {
    ...cloneInput(occupiedSlot, "DRAFT"),
    version: createdVersion,
  }); }, /already exists/);
  const afterMove = { source: await productionPlannings.get(created.id), target: await productionPlannings.get(occupied.id) };
  assert.equal(afterMove.source.productionDueDate, draftSlot.productionDueDate);
  assert.equal(afterMove.target.productionDueDate, occupiedSlot.productionDueDate);
  pass("move to an occupied slot fails without changing either plan");

  // Deleting a draft releases the slot.
  const deletableSlot = slot("2099-01-04", "DAY", yardA.id);
  const deletable = await productionPlannings.create(cloneInput(deletableSlot, "DRAFT"));
  await productionPlannings.remove(deletable.id, deletable.version);
  const afterDelete = await productionPlannings.findBySlot(deletableSlot);
  assert.equal(afterDelete.state, "EMPTY");
  assert.equal(afterDelete.plan, null);
  pass("delete releases the slot");

  // Processing a draft changes lookup state to PROCESSED and blocks edits.
  const processSlot = slot("2099-01-05", "DAY", yardA.id);
  const processedDraft = await productionPlannings.create(cloneInput(processSlot, "DRAFT"));
  const processedDetail = await productionPlannings.get(processedDraft.id);
  const processed = await productionPlannings.update(processedDraft.id, {
    ...cloneInput(processSlot, "PROCESSED"),
    unallocated: 0,
    version: processedDetail.version,
  });
  assert.equal(processed.status, "PROCESSED");
  const foundProcessed = await productionPlannings.findBySlot(processSlot);
  assert.equal(foundProcessed.state, "PROCESSED");
  assert.equal(foundProcessed.plan.status, "PROCESSED");
  await assert.rejects(async () => { await productionPlannings.update(processed.id, { ...cloneInput(processSlot, "DRAFT"), version: processed.version }); }, /processed/);
  pass("process changes state to PROCESSED and blocks later edits");

  // Direct process creates one plan; a second for the same slot is rejected.
  const directSlot = slot("2099-01-06", "DAY", yardA.id);
  const direct = await productionPlannings.create(cloneInput(directSlot, "PROCESSED"));
  assert.equal(direct.status, "PROCESSED");
  await assert.rejects(async () => { await productionPlannings.create(cloneInput(directSlot, "DRAFT")); }, /already exists/);
  pass("direct process occupies the slot");

  // All lanes and quantities are validated before mutation.
  const invalidSlot = slot("2099-01-07", "DAY", yardA.id);
  const beforeInvalid = plannings.length;
  const invalidInput = cloneInput(invalidSlot, "DRAFT");
  invalidInput.lanes[0].bundles[0].pcsPerBundle = 100000;
  await assert.rejects(async () => { await productionPlannings.create(invalidInput); }, /capacity|available/i);
  assert.equal(plannings.length, beforeInvalid);
  pass("invalid lane allocation is rejected before mutation");

  // Concurrent creates on the same collection leave exactly one plan.
  const concurrentSlot = slot("2099-01-08", "DAY", yardA.id);
  const concurrentInput = cloneInput(concurrentSlot, "DRAFT");
  const results = await Promise.allSettled([
    (async () => productionPlannings.create(concurrentInput))(),
    (async () => productionPlannings.create(concurrentInput))(),
  ]);
  const fulfilled = results.filter((result) => result.status === "fulfilled");
  const rejected = results.filter((result) => result.status === "rejected");
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);
  assert.equal(planCount(concurrentSlot), 1);
  pass("concurrent creates leave exactly one plan");

  // Different date, shift and yard create separate plans with distinct codes.
  const firstCode = (await productionPlannings.create(cloneInput(slot("2099-01-09", "DAY", yardA.id), "DRAFT"))).code;
  const secondCode = (await productionPlannings.create(cloneInput(slot("2099-01-09", "NIGHT", yardA.id), "DRAFT"))).code;
  const yardBLanes = (await productionPlannings.yardLanes(yardB.id, { productionDueDate: "2099-01-09", shift: "DAY" })).lanes;
  const yardBInput = cloneInput(slot("2099-01-09", "DAY", yardB.id), "DRAFT");
  yardBInput.lanes = yardBLanes.slice(0, 1).map((lane) => ({
    ...structuredClone(basePlan.lanes[0]),
    id: lane.id ?? lane.BcResourceId,
    BcResourceId: lane.BcResourceId,
    laneCode: lane.laneCode,
    capacityMm: lane.capacityMm,
    cementType: "OPC",
  }));
  const thirdCode = (await productionPlannings.create(yardBInput)).code;
  assert.notEqual(firstCode, secondCode);
  assert.notEqual(firstCode, thirdCode);
  pass("different date, shift or yard create distinct plans");

  // Historical duplicate rows are reported as CONFLICT without merging.
  const conflictSlot = slot("2099-01-10", "DAY", yardA.id);
  const conflictPlan = await productionPlannings.create(cloneInput(conflictSlot, "DRAFT"));
  const conflictDetail = await productionPlannings.get(conflictPlan.id);
  const duplicate = structuredClone(conflictDetail);
  duplicate.id = crypto.randomUUID();
  duplicate.code = `${conflictPlan.code}-LEGACY`;
  duplicate.version = conflictPlan.version;
  duplicate.productionDueDate = conflictSlot.productionDueDate;
  duplicate.shift = conflictSlot.shift;
  duplicate.YardConfigurationId = conflictSlot.YardConfigurationId;
  plannings.unshift(duplicate);
  const conflict = await productionPlannings.findBySlot(conflictSlot);
  assert.equal(conflict.state, "CONFLICT");
  assert.equal(conflict.plan, null);
  const duplicateIndex = plannings.findIndex((plan) => plan.id === duplicate.id);
  if (duplicateIndex >= 0) plannings.splice(duplicateIndex, 1);
  pass("historical duplicates are reported as CONFLICT");

  // Missing read permission hides plan details while state remains available.
  const previousSession = globalThis.localStorage.getItem("jg.session.staging-2026-12-07");
  auth.save({ id: 2, fullName: "Reader", permissions: [], permissionType: "EXTERNAL" });
  const hidden = await productionPlannings.findBySlot(draftSlot);
  assert.equal(hidden.state, "DRAFT");
  assert.equal(hidden.plan, null);
  if (previousSession) globalThis.localStorage.setItem("jg.session.staging-2026-12-07", previousSession);
  else globalThis.localStorage.removeItem("jg.session.staging-2026-12-07");
  auth.save({ id: 1, fullName: "One Yard QA", permissions: ["*"], permissionType: "INTERNAL" });
  pass("lookup hides unreadable plan details");

  console.log("PASS one-yard-plan-check (all scenarios)");
} catch (error) {
  console.error("FAIL one-yard-plan-check:", error?.stack ?? error);
  process.exitCode = 1;
}
