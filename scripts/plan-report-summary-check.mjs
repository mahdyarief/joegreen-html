// Isolated renderer regression check for Production Plan Report summary identity.
// Drives the real page renderer over the mock API with a minimal fake DOM; not browser visual QA.
import assert from "node:assert/strict";

const memory = new Map();
globalThis.localStorage = {
  getItem: key => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
  removeItem: key => memory.delete(key),
};
globalThis.sessionStorage = { getItem: () => null, setItem() {} };
class FakeEl {
  constructor() { this.isConnected = true; this.dataset = {}; }
  addEventListener() {}
  removeEventListener() {}
  querySelector(selector) {
    if (selector === "#lane-usage") return this.target ??= new FakeEl();
    if (selector === 'input[type="date"]') return this.date ??= {};
    return new FakeEl();
  }
  querySelectorAll() { return []; }
  closest() { return null; }
}
globalThis.document = {
  title: "",
  body: { append() {} },
  getElementById: () => null,
  createElement: () => new FakeEl(),
};

const { auth } = await import("../js/auth.js");
const { api } = await import("../js/api.js");
const { default: PlanReports } = await import("../js/pages/inventories/production-plan-report-list.js");

const YARD = { id: "yard-1", code: "YRD", name: "Yard 1" };
const DUE = "2026-12-31";
const SHIFT = "DAY";
const laneOf = ({ bc, code, status = "CONFIGURED", ready = true, capacityMm = 100000, plannedMm = 0, plans = [] }) => ({
  BcResourceId: bc, laneCode: code, status, ready, capacityMm, plannedMm, plans,
});
const planOf = ({ id, code, status, plannedMm = 50000, laneCode = "L1", thicknessMm = 100, diameterMm = 64 }) => ({
  id, code, status, plannedMm, thicknessMm, diameterMm,
  items: [{ itemCode: "PS10064076003000W30", productName: "Panel", lengthMm: 3000, pcs: 10 }],
  orders: [{ type: "SO", code: "SO-1", customerPO: "PO-1", project: "Project", customer: "Customer", plannedMm, pieces: 10, bundles: 2, products: ["Panel"] }],
});

async function render({ rows, permissions }) {
  auth.save({ id: 1, fullName: "Plan Report QA", permissions, permissionType: "INTERNAL" });
  api.productionPlannings.latestProcessedSlot = () => null;
  api.productionPlannings.yards = async () => [YARD];
  api.productionPlannings.cuttingList = async () => ({ rows: [], totalM3: 0 });
  api.productionPlanReports.laneUsage = async () => rows;
  const el = new FakeEl();
  const ctx = {
    path: "/inventories/production-plan-report",
    query: new URLSearchParams({ productionDueDate: DUE, shift: SHIFT, yard: YARD.id }),
    navigate() {},
  };
  await PlanReports(el, ctx);
  return String(el.target.innerHTML);
}

function extractElement(markup, attr) {
  const open = new RegExp(`<([a-zA-Z0-9]+)\\b[^>]*\\b${attr}\\b[^>]*>`, "i");
  const match = open.exec(markup);
  if (!match) return null;
  const tag = match[1];
  const start = match.index;
  const scan = new RegExp(`</?${tag}\\b[^>]*>`, "gi");
  scan.lastIndex = start;
  let depth = 0, token;
  while ((token = scan.exec(markup))) {
    if (token[0].startsWith("</")) depth--;
    else if (!token[0].endsWith("/>")) depth++;
    if (depth === 0) return markup.slice(start, scan.lastIndex);
  }
  return markup.slice(start);
}

const anchors = markup => [...markup.matchAll(/<a\b[^>]*>/gi)].map(m => m[0]);
const tourLinks = (markup, tour) => anchors(markup).filter(a => new RegExp(`\\bdata-tour="${tour}"`).test(a));
const failures = [];

async function check(name, fn) {
  try { await fn(); console.log(`PASS ${name}`); }
  catch (error) { failures.push({ name, message: error.message }); console.log(`FAIL ${name}: ${error.message}`); }
}

await check("one plan ID across multiple lanes appears once in summary", async () => {
  const plan = planOf({ id: "plan-1", code: "PP-001", status: "PROCESSED" });
  const markup = await render({
    rows: [laneOf({ bc: "bc-1", code: "L1", plannedMm: 50000, plans: [plan] }), laneOf({ bc: "bc-2", code: "L2", plannedMm: 50000, plans: [plan] })],
    permissions: ["inventory.production_plan_report.read"],
  });
  const summary = extractElement(markup, "data-report-summary");
  assert.ok(summary, "data-report-summary missing");
  assert.match(summary, /PP-001/, "summary must show plan code");
  assert.match(summary, /Processed/, "summary must show Processed status badge");
  const links = tourLinks(summary, "plan-report-plan-plan-1");
  assert.equal(links.length, 1, "summary must have one plan-report-plan-ID link");
  const href = links[0].match(/href="([^"]*)"/)?.[1] ?? "";
  assert.ok(href.includes("/production-plan-report/plan-1?"));
  assert.equal(markup.split("PP-001").length - 1, 1);
  const query = new URLSearchParams(href.replaceAll("&amp;", "&").split("?")[1] ?? "");
  if (query.get("tab") !== "stock-in") assert.ok(false, "summary link missing tab=stock-in: current UI still puts plan link in PLAN / STATUS column only");
  assert.equal(query.get("productionDueDate"), DUE, "link keeps original due date");
  assert.equal(query.get("shift"), SHIFT, "link keeps original shift");
  assert.equal(query.get("yard"), YARD.id, "link keeps original yard");
  assert.equal(query.get("lane"), null, "multi-lane plan link must not pick an arbitrary lane");
});

await check("draft with update permission links to edit", async () => {
  const draft = planOf({ id: "plan-draft", code: "PP-DRAFT", status: "DRAFT", plannedMm: 30000 });
  const markup = await render({
    rows: [laneOf({ bc: "bc-1", code: "L1", plannedMm: 0, plans: [draft] })],
    permissions: ["inventory.production_plan_report.read", "inventory.production_planning.update"],
  });
  const summary = extractElement(markup, "data-report-summary");
  assert.ok(summary, "data-report-summary missing");
  assert.match(summary, /PP-DRAFT/, "summary shows draft code");
  assert.match(summary, /Draft/, "summary shows Draft badge");
  const links = tourLinks(summary, "plan-report-plan-plan-draft");
  assert.equal(links.length, 1);
  assert.ok(links[0].includes('href="#/inventories/production-planning/plan-draft/edit"'));
  assert.ok(markup.includes("edit?reportLane=bc-1"), "draft item targets the specific lane");

});

await check("draft without update permission is plain text", async () => {
  const draft = planOf({ id: "plan-draft", code: "PP-DRAFT", status: "DRAFT", plannedMm: 30000 });
  const markup = await render({
    rows: [laneOf({ bc: "bc-1", code: "L1", plannedMm: 0, plans: [draft] })],
    permissions: ["inventory.production_plan_report.read"],
  });
  const summary = extractElement(markup, "data-report-summary");
  assert.ok(summary, "data-report-summary missing");
  assert.match(summary, /PP-DRAFT/, "summary shows draft code without edit permission");
  assert.match(summary, /Draft/, "summary shows Draft badge without edit permission");
  assert.equal(tourLinks(summary, "plan-report-plan-plan-draft").length, 0, "no plan link without update permission");
  assert.doesNotMatch(markup, /data-report-draft-item/, "no draft item edit links without update permission");
  assert.doesNotMatch(markup, /\/production-planning\/plan-draft\/edit/, "no draft edit href without update permission");
});

await check("empty allocations omit plan identity", async () => {
  const markup = await render({
    rows: [laneOf({ bc: "bc-1", code: "L1", plannedMm: 0, plans: [] }), laneOf({ bc: "bc-2", code: "L2", plannedMm: 0, plans: [] })],
    permissions: ["inventory.production_plan_report.read"],
  });
  const summary = extractElement(markup, "data-report-summary");
  assert.ok(summary);
  assert.doesNotMatch(summary, /PP-/);
  assert.doesNotMatch(markup, /data-tour="plan-report-plan-/, "empty allocations show no plan identity link");
  assert.doesNotMatch(markup, /PLAN \/ STATUS/, "empty allocations omit PLAN / STATUS column");
});

await check("conflict with two plan IDs keeps PLAN / STATUS column", async () => {
  const first = planOf({ id: "plan-a", code: "PP-A", status: "PROCESSED" });
  const second = planOf({ id: "plan-b", code: "PP-B", status: "DRAFT", plannedMm: 20000 });
  const markup = await render({
    rows: [laneOf({ bc: "bc-1", code: "L1", plannedMm: 50000, plans: [first, second] })],
    permissions: ["inventory.production_plan_report.read", "inventory.production_planning.update"],
  });
  assert.match(markup, /PLAN \/ STATUS/, "conflict must keep PLAN / STATUS column");
  assert.match(markup, /PP-A/, "first plan code visible");
  assert.match(markup, /PP-B/, "second plan code visible");
  const links = anchors(markup).filter(a => /data-tour="plan-report-plan-plan-(a|b)/.test(a));
  assert.ok(links.some(a => /plan-report-plan-plan-a/.test(a)), "first plan link exists");
  assert.ok(links.some(a => /plan-report-plan-plan-b/.test(a)), "second plan link exists");
});

if (failures.length) {
  console.log(`\n${failures.length} regression case(s) failed:`);
  for (const failure of failures) console.log(`- ${failure.name}: ${failure.message}`);
  process.exitCode = 1;
} else {
  console.log("\nAll plan report summary regression cases passed.");
}
