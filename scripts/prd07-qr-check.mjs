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

  // ---- Print buttons: lane row prints the lane, the SO · Bundles dialog prints only that source ----
  const target = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { plannings } = await import("/js/mock/production-plannings.js");
    const plan = plannings.find((row) => row.code === "PP-20261229-009");
    const report = await api.productionPlanReports.get(plan.id);
    // This lane holds two items of one SO plus another SO.
    const lane = report.lanes.find((row) => row.sources.length > 2 && new Set(row.sources.map((source) => source.orderCode)).size < row.sources.length);
    const source = lane.sources.find((row) => lane.sources.filter((other) => other.orderCode === row.orderCode).length > 1);
    // Capture instead of opening the native print dialog; keep the download name and sheet.
    window.__sheets = [];
    window.__downloads = [];
    Object.defineProperty(HTMLIFrameElement.prototype, "srcdoc", { configurable: true,
      get() { return this.getAttribute("srcdoc"); },
      set(value) { window.__sheets.push(value); this.setAttribute("srcdoc", value.replace("<h1>", "<script>window.print = () => {};</" + "script><h1>")); } });
    HTMLAnchorElement.prototype.click = function () { window.__downloads.push(this.download); };
    location.hash = `#/inventories/production-plan-report/${plan.id}?tab=stock-in`;
    return { id: plan.id, laneId: lane.id, resourceId: lane.BcResourceId ?? lane.id, poLineId: source.poLineId, orderCode: source.orderCode, itemCode: source.itemCode,
      sources: lane.sources.length, lanes: report.lanes.length };
  });
  const bundlesOf = () => page.evaluate(`(async () => {
    const { api } = await import("/js/api.js");
    return (await api.productionPlanReports.get(${JSON.stringify(target.id)})).qrBundles;
  })()`);
  const rowPrint = `[data-lane-qr="${target.laneId}"] [data-print-qr]`;
  const confirmPrint = async (answer) => {
    await page.waitForSelector(`dialog.alert-dialog button[value="${answer}"]`);
    await page.click(`dialog.alert-dialog button[value="${answer}"]`);
    await sleep(800);
  };
  // Owner decision 2026-12-28: a lane row offers Print QR only while its status is QR Generated or QR Printed.
  const rowButtons = () => page.evaluate(`[...document.querySelectorAll("[data-lane-qr]")].map((cell) => {
    const print = cell.querySelector("[data-print-qr]");
    return [cell.closest("tr").querySelector("[data-expand]").textContent.trim(), cell.closest("tr").cells[5].innerText.trim(),
      print ? (print.disabled ? "disabled" : "enabled") : "none", Boolean(cell.querySelector("[data-bundle-qr]"))];
  })`);
  await page.waitForSelector(rowPrint, 30000);
  const freshRows = await rowButtons();
  assert.equal(freshRows.length, target.lanes);
  assert(freshRows.every(([, status, print]) => status === "QR Generated" && print === "enabled"), "every QR Generated lane row has Print QR");
  const row = await page.evaluate(`(() => { const button = document.querySelector('${rowPrint}');
    return { text: button.textContent.trim(), aria: button.getAttribute("aria-label"), lane: button.closest("tr").querySelector("[data-expand]").textContent.trim() }; })()`);
  assert.equal(row.text, "Print QR");
  assert.equal(row.aria, `Print QR for lane ${row.lane}`, "row button names its lane");
  await page.screenshot(`${OUT}/print-qr-rows-1440.png`, { fullPage: false });

  const before = await bundlesOf();
  assert(before.every((bundle) => !bundle.printedAt), "plan starts with nothing printed");
  const inSource = before.filter((bundle) => bundle.poLineId === target.poLineId);
  const inLane = before.filter((bundle) => bundle.laneId === target.laneId);
  assert(inSource.length > 0 && inSource.length < inLane.length, "lane has bundles from other sources");

  await page.click(`[data-expand="${target.laneId}"]`);
  await page.click(`[data-source-qr="${target.poLineId}"]`);
  await page.waitForSelector("dialog.dialog [data-print-qr]");
  const label = `${target.orderCode} · ${target.itemCode}`;
  assert.equal((await page.text("dialog.dialog [data-print-qr]")).trim(), `Print ${label} QR`, "SO print names its scope");
  assert.equal((await page.text("dialog.dialog [data-download-qr]")).trim(), `Download ${label} QR`, "SO download names its scope");
  await page.screenshot(`${OUT}/print-qr-so-dialog-1440.png`, { fullPage: false });
  await page.click("dialog.dialog [data-print-qr]");
  await confirmPrint("no");
  assert((await bundlesOf()).every((bundle) => !bundle.printedAt), "declining the confirmation marks nothing");
  await page.click("dialog.dialog [data-print-qr]");
  await confirmPrint("yes");
  const sheetCodes = async (sheet) => before.filter((bundle) => sheet.includes(`<strong>${bundle.bundleCode}</strong>`)).map((bundle) => bundle.id).sort();
  const printedIds = async () => (await bundlesOf()).filter((bundle) => bundle.printedAt).map((bundle) => bundle.id).sort();
  const sourceIds = inSource.map((bundle) => bundle.id).sort();
  assert.deepEqual(await sheetCodes(await page.evaluate("window.__sheets.at(-1)")), sourceIds, "SO sheet holds only that source");
  assert.deepEqual(await printedIds(), sourceIds, "only that source is Printed; the rest of the lane stays Not Printed");

  await page.click(`[data-expand="${target.laneId}"]`);
  await page.click(`[data-source-qr="${target.poLineId}"]`);
  await page.waitForSelector("dialog.dialog [data-download-qr]");
  await page.click("dialog.dialog [data-download-qr]");
  await sleep(800);
  const fileName = await page.evaluate("window.__downloads.at(-1)");
  assert(fileName.includes(target.itemCode) && fileName.includes(target.orderCode.replaceAll("/", "-")) && !fileName.includes("/"), `download name carries the SO scope: ${fileName}`);
  assert.deepEqual(await printedIds(), sourceIds, "SO download marks no other source");

  await page.click(rowPrint);
  await confirmPrint("yes");
  const laneIds = inLane.filter((bundle) => bundle.printable).map((bundle) => bundle.id).sort();
  assert.deepEqual(await sheetCodes(await page.evaluate("window.__sheets.at(-1)")), laneIds, "row button prints every printable bundle in the lane");
  assert.deepEqual(await printedIds(), laneIds, "row button marks only its lane");
  console.log("PASS lane row prints the lane; SO dialog prints and downloads only its source");

  // On Checking with labels still unprinted: no row button, but View Bundle QR can print the rest.
  const checking = await page.evaluate(`(async () => {
    const { api } = await import("/js/api.js");
    const { auth } = await import("/js/auth.js");
    const report = await api.productionPlanReports.get(${JSON.stringify(target.id)});
    const lane = report.lanes.find((row) => row.id !== ${JSON.stringify(target.laneId)} && report.qrBundles.filter((bundle) => bundle.laneId === row.id).length > 1);
    const ids = report.qrBundles.filter((bundle) => bundle.laneId === lane.id).map((bundle) => bundle.id);
    await api.productionPlanReports.markQrPrinted(report.id, [ids[0]]);
    const { results } = await api.stock.submitMovement("IN", [ids[0]], auth.user);
    location.hash = "#/inventories/production-plan-report";
    return { laneId: lane.id, ids, results };
  })()`);
  assert.equal(checking.results[0].status, "SUCCESS", JSON.stringify(checking.results));
  await sleep(1000);
  await page.evaluate(`location.hash = "#/inventories/production-plan-report/${target.id}?tab=stock-in"`);
  const checkingCell = `[data-lane-qr="${checking.laneId}"]`;
  await page.waitForSelector(checkingCell, 30000);
  assert.match(await page.evaluate(`document.querySelector('${checkingCell}').closest("tr").innerText`), /On Checking/);
  assert.equal(await page.count(`${checkingCell} [data-print-qr]`), 0, "On Checking row has no Print QR");
  assert.equal(await page.count("#report-qr-actions [data-print-qr]:enabled, #report-qr-actions [data-download-qr]:enabled"), 2, "All Lanes print and download stay");
  await page.click(`${checkingCell} [data-bundle-qr]`);
  await page.waitForSelector("dialog.dialog [data-print-qr]:enabled");
  assert.match(await page.text("dialog.dialog [data-qr-list]"), /Not Printed/);
  await page.click("dialog.dialog [data-print-qr]");
  await confirmPrint("yes");
  const lanePrinted = (await bundlesOf()).filter((bundle) => bundle.laneId === checking.laneId);
  assert(lanePrinted.length === checking.ids.length && lanePrinted.every((bundle) => bundle.printedAt), "the dialog prints the remaining labels");
  console.log("PASS On Checking lane: no row button, remaining labels print from View Bundle QR");

  // Narrow screen: the table scrolls inside its own container and the dialog buttons stay reachable.
  const fits = `document.documentElement.scrollWidth <= innerWidth`;
  await page.setViewport(390, 844);
  await page.click("#sidebar-toggle"); // the desktop sidebar stays open after the resize and would cover the table
  await sleep(500);
  assert(await page.evaluate(fits), "page does not overflow at 390");
  await page.evaluate(`document.querySelector('${rowPrint}').scrollIntoView({ block: "center", inline: "center" })`);
  await page.screenshot(`${OUT}/print-qr-rows-390.png`, { fullPage: false });
  await page.click(`[data-expand="${target.laneId}"]`);
  await page.click(`[data-source-qr="${target.poLineId}"]`);
  await page.waitForSelector("dialog.dialog [data-print-qr]");
  await sleep(400);
  assert(await page.evaluate(`[...document.querySelectorAll("dialog.dialog footer button")].every((button) => {
    const box = button.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth && button.scrollWidth <= button.clientWidth; })`), "dialog buttons fit at 390");
  await page.screenshot(`${OUT}/print-qr-so-dialog-390.png`, { fullPage: false });
  await page.click("dialog.dialog [data-close-qr]");
  await page.setViewport(1440, 900);

  // The Bundles link in SO Planning Monitor opens the same source-only dialog.
  await page.evaluate(`location.hash = "#/inventories/production-planning/${target.id}?tab=stock-in&lane=${target.resourceId}&poLine=${target.poLineId}"`);
  await page.waitForSelector("dialog.dialog [data-print-qr]", 30000);
  assert.equal((await page.text("dialog.dialog [data-print-qr]")).trim(), `Print ${label} QR`, "monitor link offers the source-only print");
  await page.click("dialog.dialog [data-close-qr]");

  // Mock only: a lane whose labels are not issued yet has nothing to print.
  await page.evaluate(`(async () => {
    const { plannings } = await import("/js/mock/production-plannings.js");
    const ids = new Set(${JSON.stringify(inLane.map((bundle) => bundle.id))});
    plannings.find((row) => row.id === ${JSON.stringify(target.id)}).bundles.forEach((bundle) => { if (ids.has(bundle.id)) { bundle.bundleCode = null; bundle.qrPrintedAt = null; } });
    location.hash = "#/inventories/production-plan-report";
  })()`);
  await sleep(1000);
  await page.evaluate(`location.hash = "#/inventories/production-plan-report/${target.id}?tab=stock-in"`);
  await page.waitForSelector(`[data-lane-qr="${target.laneId}"]`, 30000);
  assert.equal(await page.count(rowPrint), 0, "no row Print QR before the labels are generated");
  for (const [lane, status, print] of await rowButtons()) {
    assert.equal(print, ["QR Generated", "QR Printed"].includes(status) ? "enabled" : "none", `${lane} ${status}`);
  }
  await page.click(`[data-source-qr="${target.poLineId}"]`);
  await page.waitForSelector("dialog.dialog [data-print-qr]");
  assert.equal(await page.count("dialog.dialog [data-print-qr]:disabled, dialog.dialog [data-download-qr]:disabled"), 2, "SO Print and Download are disabled without printable labels");
  await page.click("dialog.dialog [data-close-qr]");

  // Every status in one plan, with every label already printed.
  await page.evaluate(`(async () => {
    const { plannings } = await import("/js/mock/production-plannings.js");
    location.hash = "#/inventories/production-plan-report/" + plannings.find((row) => row.code === "PP-20261218-008").id + "?tab=stock-in";
  })()`);
  await page.waitFor(`document.querySelectorAll("[data-lane-qr]").length === 6`, 30000);
  assert.deepEqual(await rowButtons(), [
    ["01", "Completed", "none", true], ["02", "Not Completed", "none", true], ["03", "On Checking", "none", true],
    ["04", "QR Printed", "enabled", true], ["05", "QR Printed", "enabled", true], ["06", "QR Printed", "enabled", true],
  ], "row Print QR follows the lane status");
  await page.screenshot(`${OUT}/print-qr-status-1440.png`, { fullPage: false });
  console.log("PASS row Print QR only for QR Generated and QR Printed lanes");

  // Without the print permission neither place offers Print.
  await page.evaluate(`(async () => {
    const { auth } = await import("/js/auth.js");
    const has = auth.has;
    auth.has = function (code) { return code !== "inventory.production_planning.print" && has.call(this, code); };
    location.hash = "#/inventories/production-plan-report";
  })()`);
  await sleep(1000);
  await page.evaluate(`location.hash = "#/inventories/production-plan-report/${target.id}?tab=stock-in"`);
  await page.waitForSelector(`[data-source-qr="${target.poLineId}"]`, 30000);
  await page.evaluate(`document.querySelector('[data-source-qr="${target.poLineId}"]').click()`);
  await page.waitForSelector("dialog.dialog [data-download-qr]");
  assert.equal(await page.count("[data-print-qr]"), 0, "no Print button without the print permission");
  console.log("PASS no Print button without inventory.production_planning.print");

  assert.deepEqual(page.errors, []);
  console.log("PASS PRD-07.1 browser check (one QR per bundle, Not Generated -> Generated -> Printed, no stock change before scan)");
} finally {
  await page.close();
}
