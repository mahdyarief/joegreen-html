// PRD-07.1 browser acceptance. Run with the HTTP server on port 5599 (any static server serving the repo root; the Docker container on 5599 works too).
// A processed plan generates one bundle QR per bundle; the lane / plan QR status moves
// only forward Not Generated -> Generated -> Printed, and stock does not change before
// a scan. Fixtures are the shipped processed plans (js/mock/production-plannings.js via
// the staging samples): PP-20261230-010 (all bundles generated, nothing printed or
// stocked), PP-20261223-003 (all labels printed, awaiting Stock In). The Not Generated
// leg is a mock-only in-page tweak (bundleCode cleared for one page session) because
// every shipped processed bundle already carries a generated code.
import assert from "node:assert/strict";
import { launch } from "./cdp.mjs";

const OUT = process.env.JG_PRD07_SCREENSHOT_DIR ?? "/tmp";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const page = await launch({ width: 1440, height: 900 });
try {
  await page.login(); // admin@joegreen.test (js/mock/users.js)

  // Snapshot stock levels before any QR action, to prove printing changes no stock.
  const stockBefore = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const res = await api.stock.items({ pageSize: 100 });
    return { totalRows: res.meta.total, totalPcs: res.data.reduce((sum, row) => sum + (row.stockPcs ?? 0), 0) };
  });

  // ---- Not Generated -> Generated (in-page mock tweak) + one QR per bundle ----
  const generated = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { plannings } = await import("/js/mock/production-plannings.js");
    const plan = plannings.find((row) => row.code === "PP-20261230-010" && row.status === "PROCESSED");
    if (!plan) return { missing: true };
    // Mock only: simulate the pre-generation moment (QRs not issued yet).
    const saved = plan.bundles.map((bundle) => bundle.bundleCode);
    plan.bundles.forEach((bundle) => { bundle.bundleCode = null; });
    const notGenerated = await api.productionPlanReports.get(plan.id);
    const laneStatuses = notGenerated.lanes.map((lane) => lane.laneStatus);
    // Issue the QRs: exactly one bundle code per bundle.
    plan.bundles.forEach((bundle, index) => { bundle.bundleCode = saved[index]; });
    const after = await api.productionPlanReports.get(plan.id);
    const codes = after.qrBundles.map((bundle) => bundle.bundleCode);
    return {
      id: plan.id,
      notGeneratedLanes: laneStatuses,
      planStatusNotGenerated: notGenerated.status,
      planStatusGenerated: after.status,
      laneStatusesGenerated: after.lanes.map((lane) => lane.laneStatus),
      bundles: after.qrBundles.map((bundle) => ({ generated: bundle.generated, printable: bundle.printable, printedAt: bundle.printedAt })),
      uniqueCodes: new Set(codes).size,
      totalBundles: after.qrBundles.length,
      plannedBundles: after.plannedBundles,
    };
  });
  assert(!generated.missing, "processed plan PP-20261230-010 exists");
  assert.equal(generated.planStatusNotGenerated, "QR_NOT_GENERATED", "plan starts at QR Not Generated");
  assert(generated.notGeneratedLanes.every((status) => status === "QR_NOT_GENERATED"), "every lane starts at QR Not Generated");
  assert.equal(generated.planStatusGenerated, "QR_GENERATED", "plan moves to QR Generated once codes exist");
  assert(generated.laneStatusesGenerated.every((status) => status === "QR_GENERATED"), "every lane moves to QR Generated");
  assert.equal(generated.totalBundles, generated.plannedBundles, "one QR bundle row per planned bundle");
  assert.equal(generated.uniqueCodes, generated.totalBundles, "each bundle has its own QR code");
  assert(generated.bundles.every((bundle) => bundle.generated && bundle.printable && bundle.printedAt === null), "every bundle is generated and printable, none printed yet");

  // Same plan on screen: Stock In & Validation tab shows QR Generated lanes.
  await page.evaluate(`location.hash = "#/inventories/production-plan-report/${generated.id}?tab=stock-in"`);
  await page.waitForSelector("[data-bundle-qr]", 30000);
  await sleep(500);
  const generatedText = await page.text("main");
  assert.match(generatedText, /QR Generated/, "detail shows QR Generated lane status");
  assert.match(generatedText, /\d+\/\d+ Generated/, "bundle QR counts show generated labels");
  assert.match(generatedText, /Generated · 0\//, "no lane shows printed labels before printing");
  await page.screenshot(`${OUT}/prd071-generated.png`, { fullPage: false });
  console.log("PASS processed plan generates one QR per bundle; lanes move Not Generated -> Generated (PRD-07.1)");

  // ---- Generated -> Printed: mark one lane of PP-20261223-003 as printed, stock unchanged ----
  const beforePrint = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { plannings } = await import("/js/mock/production-plannings.js");
    const plan = plannings.find((row) => row.code === "PP-20261230-010" && row.status === "PROCESSED");
    const report = await api.productionPlanReports.get(plan.id);
    const lane = report.lanes[0];
    const ids = report.qrBundles.filter((bundle) => bundle.laneId === lane.id).map((bundle) => bundle.id);
    // Mock only: restore the shipped "nothing printed" state for this plan before the print action.
    plan.bundles.forEach((bundle) => { bundle.qrPrintedAt = null; });
    const fresh = await api.productionPlanReports.get(plan.id);
    return { id: plan.id, laneId: lane.id, laneCode: fresh.lanes[0].laneCode, bundleIds: ids, statusBefore: fresh.status,
      laneBefore: fresh.lanes[0].laneStatus, printedBefore: fresh.qrBundles.filter((b) => b.printedAt).length,
      stockInBefore: fresh.stockInBundles };
  });
  assert.equal(beforePrint.statusBefore, "QR_GENERATED", "plan is QR Generated before printing");
  assert.equal(beforePrint.laneBefore, "QR_GENERATED", "target lane is QR Generated before printing");
  assert.equal(beforePrint.printedBefore, 0, "no labels printed yet");
  assert.equal(beforePrint.stockInBefore, 0, "nothing stocked in before printing");

  const afterPrint = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { plannings } = await import("/js/mock/production-plannings.js");
    const plan = plannings.find((row) => row.code === "PP-20261230-010");
    const report = await api.productionPlanReports.get(plan.id);
    const lane = report.lanes[0];
    const ids = report.qrBundles.filter((bundle) => bundle.laneId === lane.id).map((bundle) => bundle.id);
    const res = await api.productionPlanReports.markQrPrinted(plan.id, ids);
    const after = await api.productionPlanReports.get(plan.id);
    const laneAfter = after.lanes.find((row) => row.id === lane.id);
    const others = after.lanes.filter((row) => row.id !== lane.id);
    return { resCount: res.count, planStatus: after.status, laneStatus: laneAfter.laneStatus,
      otherLaneStatuses: others.map((row) => row.laneStatus),
      printedInLane: after.qrBundles.filter((b) => b.laneId === lane.id && b.printedAt).length,
      laneBundles: ids.length, printedTotal: after.qrBundles.filter((b) => b.printedAt).length,
      stockInBundles: after.stockInBundles };
  });
  assert.equal(afterPrint.resCount, afterPrint.laneBundles, "markQrPrinted marks exactly the lane's labels");
  assert.equal(afterPrint.laneStatus, "QR_PRINTED", "printed lane moves to QR Printed");
  assert(afterPrint.otherLaneStatuses.every((status) => status === "QR_GENERATED"), "unprinted lanes stay QR Generated");
  assert.equal(afterPrint.printedInLane, afterPrint.laneBundles, "every label in the lane is marked printed");
  assert.equal(afterPrint.printedTotal, afterPrint.laneBundles, "no other lane gained a printed label");
  assert.equal(afterPrint.stockInBundles, 0, "printing does not stock anything in");

  // Stock levels are unchanged by generation + printing (no scan happened).
  const stockAfter = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const res = await api.stock.items({ pageSize: 100 });
    return { totalRows: res.meta.total, totalPcs: res.data.reduce((sum, row) => sum + (row.stockPcs ?? 0), 0) };
  });
  assert.deepEqual(stockAfter, stockBefore, "stock is unchanged before any scan");
  console.log("PASS printing moves only that lane Generated -> Printed; stock unchanged before scan (PRD-07.1)");

  // Reload the detail: the printed lane still shows QR Printed (forward-only, no regression).
  await page.evaluate(`location.reload()`);
  await sleep(1500);
  await page.evaluate(`location.hash = "#/inventories/production-plan-report/${beforePrint.id}?tab=stock-in"`);
  await page.waitForSelector("[data-bundle-qr]", 30000);
  await sleep(500);
  const printedText = await page.text("main");
  assert.match(printedText, /QR Printed/, "detail shows QR Printed after marking");
  await page.screenshot(`${OUT}/prd071-printed.png`, { fullPage: false });

  assert.deepEqual(page.errors, []);
  console.log("PASS PRD-07.1 browser check (one QR per bundle, Not Generated -> Generated -> Printed, no stock change before scan)");
} finally {
  await page.close();
}
