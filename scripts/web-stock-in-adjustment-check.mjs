// Web Stock In + Adjustment integration check (brief-test.md).
// Run with the HTTP server on port 5599:
//   JG_BASE_URL=http://127.0.0.1:5599/ node scripts/web-stock-in-adjustment-check.mjs
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { launch, sleep } from "./cdp.mjs";

const BASE = process.env.JG_BASE_URL ?? "http://127.0.0.1:5599/";
const OUT = process.env.JG_OUT_DIR ?? new URL("../../project-management/wbs/evidence/web-stock-in-adjustment/tahap2/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const MOBILE = (hash) => `${BASE}mobile/#${hash}`;
const ADMIN_ROLE = "019bc01c-0bcc-744f-83e0-5643f68d4380";
const NO_REPACK_ROLE = "019fa667-7379-7406-82c2-ba211a9144d3"; // Production Team: stock_in yes, repacking.create no

const readBundle = (page, bundleId, itemId) => page.evaluate(`(async () => {
  const { items, bundles } = await import("/js/mock/stock.js");
  const item = items.find(i => i.id === ${JSON.stringify(itemId)});
  const bundle = bundles.find(b => b.id === ${JSON.stringify(bundleId)});
  return { stockPcs: item?.stockPcs ?? null, status: bundle?.status ?? null, piecesCount: bundle?.piecesCount ?? null };
})()`);
const saveNow = (page) => page.evaluate(`(async () => { const p = await import("/js/mock/persist.js"); p.saveNow?.(); return true; })()`);

// Owner decision 2026-12-30: an Adjustment accepts In Stock bundles only, so a scenario that adjusts a plan bundle
// receives it first through the API. planId marks the plan labels printed.
const NOT_IN_STOCK = /This bundle is not in stock yet\. Stock In it first\./;
const stockInFirst = async (page, ids, { mobile = false, planId = null } = {}) => assert.equal(await page.evaluate(`(async () => {
  const { stock } = await import("/js/api/stock.js");
  const ids = ${JSON.stringify(ids)}, planId = ${JSON.stringify(planId)};
  if (planId) await (await import("/js/api/production-plan-reports.js")).productionPlanReports.markQrPrinted(planId, ids);
  const mobile = ${mobile} ? await import("/mobile/data.js") : null;
  const result = await stock.submitMovement("IN", ids, mobile?.session.user);
  mobile?.rebuildMobileData();
  return result.successCount;
})()`), ids.length, "bundles received before Adjustment");

async function pickBundles(page, count) {
  await page.login();
  const admin = await page.evaluate(`(async () => (await import("/js/auth.js")).auth.user)()`);
  return await page.evaluate(`(async () => {
    const { bundles } = await import("/js/mock/stock.js");
    const { stock } = await import("/js/api/stock.js");
    const out = [];
    for (const b of bundles.filter(b => b.status === "QR_GENERATED" && !b.validationLocked && b.bcProdOrderNo)) {
      const row = await stock.lookupBundle(b.bundleCode, ${JSON.stringify(admin)});
      if (!row.needsPlanPrint && row.canChangeQuantity && row.piecesCount >= 2 && row.Item?.id) out.push({ code: b.bundleCode, id: b.id, itemId: row.Item.id, pcs: row.piecesCount });
      if (out.length >= ${count}) break;
    }
    return out;
  })()`);
}

async function loginMobile(page) {
  await page.gotoUrl(MOBILE("/login"));
  await page.waitForSelector("#email", 15000);
  await page.fill("#email", "admin@joegreen.test");
  await page.fill("#password", "password");
  await page.evaluate(`document.querySelector("form.login").requestSubmit()`);
  await page.waitFor('location.hash === "#/home"', 15000);
  await sleep(500);
}

async function scanWeb(page, code) {
  await page.fill('[data-tour="scan-code"]', code);
  await page.click('[data-tour="scan-submit"]');
  await page.waitFor(`document.querySelector("#selected")?.innerText.includes(${JSON.stringify(code)})`);
}
async function openWebStockIn(page) {
  await page.goto("/inventories/inventory-management");
  await page.waitForSelector('[data-tour="stock-web-in"]');
  await page.click('[data-tour="stock-web-in"]');
  await page.waitForSelector('[data-tour="stock-web-scan"]');
}

// Part 1: single-bundle Stock In with changed quantity and reason, web vs mobile.
async function scenarioWebOneBundle(pick) {
  const { code, id, itemId, pcs } = pick;
  const page = await launch({ width: 1440, height: 900, base: BASE });
  try {
    await page.login();
    const before = await readBundle(page, id, itemId);
    await openWebStockIn(page);
    await scanWeb(page, code);
    await page.click('[data-tour="stock-web-next"]');
    await page.waitForSelector('[data-tour="stock-adjust-quantity"]');
    await page.evaluate(`document.querySelector("details[data-bundle-quantity]")?.setAttribute("open", "")`);
    await page.fill('[data-tour="stock-actual-pcs"]', pcs - 1);
    await page.fill('[data-tour="stock-quantity-reason"]', "web parity check");
    await sleep(300);
    assert.equal(await page.disabled('[data-tour="stock-web-next"]'), false, "web: Confirm unlocks with valid quantity and reason");
    await page.click('[data-tour="stock-web-next"]');
    await page.waitFor(`document.body.innerText.includes("STOCK IN RECEIPT")`, 15000);
    await sleep(300);
    const receipt = await page.evaluate(`document.querySelector("dialog[open]")?.innerText ?? document.body.innerText`);
    assert.match(receipt, /STOCK IN RECEIPT/, `web receipt: ${receipt.slice(0, 200)}`);
    assert.match(receipt, /Failed\s*0/, `web receipt no failures: ${receipt.slice(0, 300)}`);
    const after = await readBundle(page, id, itemId);
    assert.equal(after.status, "IN_STOCK", "web: bundle status IN_STOCK");
    assert.equal(after.stockPcs - before.stockPcs, pcs - 1, `web: stockPcs delta = ${pcs - 1}`);
    assert.equal(after.piecesCount, pcs - 1, "web: bundle piecesCount stored as changed");
    console.log(`PASS web Stock In ${code}: ${pcs} -> ${pcs - 1} pcs, stockPcs ${before.stockPcs} -> ${after.stockPcs}, status ${after.status}`);
    return { delta: after.stockPcs - before.stockPcs, status: after.status, piecesCount: after.piecesCount };
  } finally { await page.close(); }
}
async function scenarioMobileOneBundle(pick) {
  const { code, id, itemId, pcs } = pick;
  const page = await launch({ width: 390, height: 844, base: BASE });
  try {
    await loginMobile(page);
    const before = await readBundle(page, id, itemId);
    await page.gotoUrl(MOBILE("/stock-in"));
    await page.waitForSelector("#manual", 15000);
    await page.fill("#manual", code);
    await page.click("[data-manual] button");
    await page.waitForSelector('[role="alertdialog"] button', 15000);
    await page.click('[role="alertdialog"] [data-tour="mobile-alert-0"]');
    await sleep(300);
    await page.click("[data-next] button");
    await page.waitForSelector("[data-confirm] button", 15000);
    await page.click('[data-tour="stock-change-quantity"]');
    await page.waitForSelector("[data-actual-pcs]", 15000);
    await page.fill("[data-actual-pcs]", pcs - 1);
    await page.fill("[data-quantity-reason]", "mobile parity check");
    await sleep(400);
    assert.equal(await page.disabled("[data-confirm] button"), false, "mobile: Confirm unlocked");
    await page.click("[data-confirm] button");
    await page.waitForSelector('[data-tour="mobile-receipt-done"]', 15000);
    const receipt = await page.evaluate(`document.querySelector("#frame")?.innerText ?? document.body.innerText`);
    assert.match(receipt, /STOCK IN RECEIPT/, `mobile receipt: ${receipt.slice(0, 200)}`);
    const after = await readBundle(page, id, itemId);
    assert.equal(after.status, "IN_STOCK", "mobile: bundle status IN_STOCK");
    assert.equal(after.stockPcs - before.stockPcs, pcs - 1, `mobile: stockPcs delta = ${pcs - 1}`);
    assert.equal(after.piecesCount, pcs - 1, "mobile: bundle piecesCount stored as changed");
    console.log(`PASS mobile Stock In ${code}: ${pcs} -> ${pcs - 1} pcs, stockPcs ${before.stockPcs} -> ${after.stockPcs}, status ${after.status}`);
    return { delta: after.stockPcs - before.stockPcs, status: after.status, piecesCount: after.piecesCount };
  } finally { await page.close(); }
}

// Parts 2 & 5: full web flow and parity data.
async function scenarioWebFull(picks) {
  const [a, b] = picks;
  const page = await launch({ width: 1440, height: 900, base: BASE });
  try {
    await page.login();
    const beforeB = await readBundle(page, b.id, b.itemId);
    await openWebStockIn(page);
    await scanWeb(page, a.code);
    await scanWeb(page, b.code);

    // Close and reopen: draft survives.
    await page.click('[data-back]');
    await page.waitFor('!document.querySelector(`[data-tour="stock-web-scan"]`)');
    await openWebStockIn(page);
    const draftText = await page.text('body');
    assert.ok(draftText.includes(a.code) && draftText.includes(b.code), "web: draft kept both bundles after reopen");
    await page.screenshot(`${OUT}web-stock-in-draft.png`, { fullPage: false });

    assert.equal(await page.count("[data-adjust]"), 0);
    await page.click(`[data-remove="${a.id}"]`);
    await page.click("dialog.alert-dialog button[value=yes]");
    await page.click("[data-back]");
    await page.goto("/inventories/adjustment");
    await page.click("#add-adjustment");
    await page.waitForSelector('[data-tour="scan-code"]');
    // In Stock only: the planned QR Generated bundle is rejected at scan; after Stock In the same code is accepted.
    await page.fill('[data-tour="scan-code"]', a.code);
    await page.click('[data-tour="scan-submit"]');
    await page.waitFor(`${NOT_IN_STOCK}.test(document.body.innerText)`, 15000);
    assert.equal(await page.count(`dialog[open] [data-remove="${a.id}"]`), 0, "web: QR Generated bundle is not added to Adjustment");
    await page.screenshot(`${OUT}web-adjustment-not-in-stock.png`, { fullPage: false });
    console.log(`PASS In Stock only web: planned QR Generated ${a.code} rejected at the Adjustment scan`);
    await stockInFirst(page, [a.id]);
    await page.fill('[data-tour="scan-code"]', a.code);
    await page.click('[data-tour="scan-submit"]');
    await page.waitFor(`!!document.querySelector('dialog[open] [data-remove="${a.id}"]')`);
    await page.click('[data-tour="adjustment-next"]');
    await page.waitForSelector('[data-tour="adjustment-add-row-0"]', 15000);
    await page.click('[data-tour="adjustment-add-row-0"]');
    await page.fill('input[data-g="0"][data-r="0"][data-key="piecesCount"]', a.pcs - 1);
    await page.fill('[data-reason="0"]', "web adjust short repack");
    await sleep(300);
    await page.screenshot(`${OUT}web-adjustment-configure.png`, { fullPage: false });
    assert.equal(await page.disabled('[data-tour="adjustment-next"]'), false, "web: adjustment SAVE enabled");
    await page.click('[data-tour="adjustment-next"]');
    await page.waitForSelector('[data-tour="adjustment-proceed"]', 15000);
    await page.click('[data-tour="adjustment-proceed"]');
    await page.waitFor('!document.querySelector("dialog[open]")', 15000);
    await openWebStockIn(page);
    await page.waitFor(`(() => { const s = document.querySelector("#selected"); return !!document.querySelector('[data-tour="stock-web-scan"]') && s && s.innerText.includes(${JSON.stringify(b.code)}) && !s.innerText.includes(${JSON.stringify(a.code)}); })()`, 15000);
    const adj = await page.evaluate(`(async () => {
      const { adjustments } = await import("/js/mock/adjustments.js");
      const r = adjustments[0];
      return { id: r.id, code: r.code, generated: r.generatedBundles.map(x => ({ id: x.id, code: x.bundleCode, status: x.status })) };
    })()`);
    const adjusted = await readBundle(page, a.id, a.itemId);
    assert.equal(adjusted.status, "INVALID", "web: adjusted source bundle INVALID");
    assert.ok(adj.generated.length >= 1, "web: new bundle generated");
    console.log(`PASS web Adjust ${a.code}: source ${adjusted.status}, generated ${adj.generated.map(g => g.code).join(",")}`);

    // Remaining bundle B: change quantity and Confirm.
    await page.click('[data-tour="stock-web-next"]');
    await page.waitForSelector('[data-tour="stock-adjust-quantity"]', 15000);
    await page.evaluate(`document.querySelector("details[data-bundle-quantity]")?.setAttribute("open", "")`);
    await page.fill('[data-tour="stock-actual-pcs"]', b.pcs - 1);
    await page.fill('[data-tour="stock-quantity-reason"]', "web remaining quantity");
    await sleep(300);
    await page.click('[data-tour="stock-web-next"]');
    await page.waitFor(`document.body.innerText.includes("STOCK IN RECEIPT")`, 15000);
    await sleep(300);
    const receipt = await page.evaluate(`document.querySelector("dialog[open]")?.innerText ?? document.body.innerText`);
    assert.match(receipt, /STOCK IN RECEIPT/, `web receipt: ${receipt.slice(0, 200)}`);
    assert.match(receipt, /Failed\s*0/, `web receipt no failures: ${receipt.slice(0, 300)}`);
    await page.screenshot(`${OUT}web-stock-in-receipt.png`, { fullPage: false });
    await page.evaluate(`(() => { const d = document.querySelector("dialog[open]"); [...(d?.querySelectorAll("button") ?? [])].find(b => b.innerText.trim() === "Done")?.click(); })()`);
    await sleep(300);
    const afterB = await readBundle(page, b.id, b.itemId);
    assert.equal(afterB.status, "IN_STOCK", "web: remaining bundle IN_STOCK");
    assert.equal(afterB.piecesCount, b.pcs - 1, "web: remaining bundle piecesCount changed");
    assert.equal(afterB.stockPcs - beforeB.stockPcs, b.pcs - 1, `web: stockPcs delta = ${b.pcs - 1}`);

    // New QR on web adjustment detail.
    await saveNow(page);
    await page.goto(`/inventories/adjustment/${adj.id}`);
    await page.waitForSelector(`[data-tour="adjustment-qr-${adj.generated[0].id}"]`, 15000);
    const hasImg = await page.evaluate(`!!document.querySelector('[data-tour="adjustment-qr-${adj.generated[0].id}"] img')`);
    assert.ok(hasImg, "web: adjustment detail shows QR image for new bundle");
    await page.screenshot(`${OUT}web-adjustment-detail.png`, { fullPage: false });
    console.log(`PASS web adjustment detail ${adj.code}: QR visible for ${adj.generated[0].code}`);

    // Same adjustment detail opens in mobile (same browser data).
    await page.gotoUrl(MOBILE(`/login?role=${ADMIN_ROLE}`));
    await page.waitFor('location.hash === "#/home"', 15000);
    await sleep(500);
    await page.gotoUrl(MOBILE(`/adjustment/${adj.id}`));
    await page.waitForSelector('[data-qr-toggle]', 15000);
    await page.click('[data-qr-toggle]');
    await page.waitForSelector(`[data-qr="${adj.generated[0].code}"]`, 15000);
    await page.screenshot(`${OUT}mobile-adjustment-detail.png`, { fullPage: false });
    console.log(`PASS mobile adjustment detail ${adj.code}: opens same record, QR button visible`);

    return {
      adjustedStatus: adjusted.status, remainingStatus: afterB.status, remainingPcs: afterB.piecesCount,
      stockDelta: afterB.stockPcs - beforeB.stockPcs, generatedCount: adj.generated.length, generatedStatus: adj.generated[0].status,
      itemStockPcs: afterB.stockPcs, remainingBefore: beforeB.stockPcs,
    };
  } finally { await page.close(); }
}

async function scenarioMobileFull(picks) {
  const [a, b] = picks;
  const page = await launch({ width: 390, height: 844, base: BASE });
  try {
    await loginMobile(page);
    const beforeB = await readBundle(page, b.id, b.itemId);
    await page.gotoUrl(MOBILE("/stock-in"));
    await page.waitForSelector("#manual", 15000);
    for (const code of [a.code, b.code]) {
      await page.fill("#manual", code);
      await page.click("[data-manual] button");
      await page.waitForSelector('[role="alertdialog"] button', 15000);
      await page.click('[role="alertdialog"] [data-tour="mobile-alert-0"]');
      await page.waitFor('!document.querySelector("[role=alertdialog]")', 15000);
    }
    await page.waitForSelector(`[data-bundle-row="${a.code}"]`, 15000);
    await page.waitForSelector(`[data-bundle-row="${b.code}"]`, 15000);

    assert.equal(await page.count("[data-adjust]"), 0);
    await page.click(`[data-remove="${a.code}"]`);
    await page.click('[data-tour="mobile-alert-1"]');
    await page.waitFor('!document.querySelector("[role=alertdialog]")');
    await page.gotoUrl(MOBILE("/adjustment/scan"));
    await page.waitForSelector("#manual");
    // In Stock only: the planned QR Generated bundle is rejected at scan; after Stock In the same code is accepted.
    await page.fill("#manual", a.code);
    await page.click("[data-manual] button");
    await page.waitForSelector('[role="alertdialog"]', 15000);
    assert.match(await page.text('[role="alertdialog"]'), NOT_IN_STOCK, "mobile: QR Generated bundle is rejected at the Adjustment scan");
    await page.screenshot(`${OUT}mobile-adjustment-not-in-stock.png`, { fullPage: false });
    await page.click('[data-tour="mobile-alert-0"]');
    await page.waitFor('!document.querySelector("[role=alertdialog]")', 15000);
    assert.equal(await page.count(`[data-bundle-row="${a.code}"]`), 0, "mobile: QR Generated bundle is not added to Adjustment");
    console.log(`PASS In Stock only mobile: planned QR Generated ${a.code} rejected at the Adjustment scan`);
    await stockInFirst(page, [a.id], { mobile: true });
    await page.fill("#manual", a.code);
    await page.click("[data-manual] button");
    await page.waitForSelector('[data-tour="mobile-alert-0"]', 15000);
    await page.click('[data-tour="mobile-alert-0"]');
    await page.waitFor('!document.querySelector("[role=alertdialog]")', 15000);
    await page.click("[data-next] button");
    await page.waitForSelector('[data-tour="mobile-adjustment-add-row-0"]', 15000);
    await page.click('[data-tour="mobile-adjustment-add-row-0"]');
    await page.fill('[data-tour="mobile-adjustment-field-0-0-pcs"]', a.pcs - 1);
    await page.fill('[data-tour="mobile-adjustment-reason-0"]', "mobile adjust short repack");
    await sleep(300);
    assert.equal(await page.disabled('[data-tour="mobile-adjustment-save"] button'), false, "mobile: adjustment Save enabled");
    await page.click('[data-tour="mobile-adjustment-save"] button');
    await page.waitForSelector('[data-tour="mobile-alert-1"]', 15000);
    await page.click('[data-tour="mobile-alert-1"]');
    await page.waitFor('location.hash === "#/adjustment"', 15000);
    await page.gotoUrl(MOBILE("/stock-in"));
    await page.waitFor(`location.hash.includes("/stock-in") && !!document.querySelector('[data-bundle-row="${b.code}"]') && !document.querySelector('[data-bundle-row="${a.code}"]')`, 15000);
    const adj = await page.evaluate(`(async () => {
      const { adjustments } = await import("/js/mock/adjustments.js");
      const r = adjustments[0];
      return { id: r.id, code: r.code, generated: r.generatedBundles.map(x => ({ id: x.id, code: x.bundleCode, status: x.status })) };
    })()`);
    const adjusted = await readBundle(page, a.id, a.itemId);
    assert.equal(adjusted.status, "INVALID", "mobile: adjusted source bundle INVALID");
    assert.ok(adj.generated.length >= 1, "mobile: new bundle generated");
    console.log(`PASS mobile Adjust ${a.code}: source ${adjusted.status}, generated ${adj.generated.map(g => g.code).join(",")}`);

    // Remaining bundle B.
    await page.click("[data-next] button");
    await page.waitForSelector('[data-tour="stock-change-quantity"]', 15000);
    await page.click('[data-tour="stock-change-quantity"]');
    await page.waitForSelector("[data-actual-pcs]", 15000);
    await page.fill("[data-actual-pcs]", b.pcs - 1);
    await page.fill("[data-quantity-reason]", "mobile remaining quantity");
    await sleep(400);
    await page.click("[data-confirm] button");
    await page.waitForSelector('[data-tour="mobile-receipt-done"]', 15000);
    const receipt = await page.evaluate(`document.querySelector("#frame")?.innerText ?? document.body.innerText`);
    assert.match(receipt, /STOCK IN RECEIPT/, `mobile receipt: ${receipt.slice(0, 200)}`);
    await page.screenshot(`${OUT}mobile-stock-in-receipt.png`, { fullPage: false });
    const afterB = await readBundle(page, b.id, b.itemId);
    assert.equal(afterB.status, "IN_STOCK", "mobile: remaining bundle IN_STOCK");
    assert.equal(afterB.piecesCount, b.pcs - 1, "mobile: remaining bundle piecesCount changed");
    assert.equal(afterB.stockPcs - beforeB.stockPcs, b.pcs - 1, `mobile: stockPcs delta = ${b.pcs - 1}`);
    return {
      adjustedStatus: adjusted.status, remainingStatus: afterB.status, remainingPcs: afterB.piecesCount,
      stockDelta: afterB.stockPcs - beforeB.stockPcs, generatedCount: adj.generated.length, generatedStatus: adj.generated[0].status,
      itemStockPcs: afterB.stockPcs, remainingBefore: beforeB.stockPcs,
    };
  } finally { await page.close(); }
}

// Part 3: user without inventory.repacking.create sees no Adjust and no quantity editor.
async function scenarioNoRepackPermission(pick) {
  const page = await launch({ width: 1440, height: 900, base: BASE });
  try {
    await page.login();
    const who = await page.evaluate(`(async () => {
      const { auth } = await import("/js/auth.js");
      const { api } = await import("/js/api.js");
      const u = await api.auth.demoUser(${JSON.stringify(NO_REPACK_ROLE)});
      auth.save(u, auth.activeProjectId);
      return { name: u.fullName, repackCreate: auth.has("inventory.repacking.create"), stockIn: auth.has("inventory.stock_movement.stock_in"), itemRead: auth.has("inventory.item.read") };
    })()`);
    assert.equal(who.repackCreate, false, "test user lacks inventory.repacking.create");
    assert.equal(who.stockIn, true, "test user can open Stock In");
    await openWebStockIn(page);
    await scanWeb(page, pick.code);
    const adjustButtons = await page.count("[data-adjust]");
    assert.equal(adjustButtons, 0, "web: no Adjust button without inventory.repacking.create");
    await page.click('[data-tour="stock-web-next"]');
    await page.waitForSelector("[data-movement-summary]", 15000);
    assert.equal(await page.count("[data-bundle-quantity]"), 0, "web: no quantity editor without inventory.repacking.create");
    assert.doesNotMatch(await page.text("#selected thead"), /ADJUST QUANTITY/, "web: no Adjust quantity column when no bundle can be changed");
    await page.goto("/inventories/adjustment");
    await sleep(600);
    assert.equal(await page.count("#add-adjustment"), 0, "web: no Add Adjustment button without inventory.repacking.create");
    console.log(`PASS permission gate (${who.name}): no Adjust, no quantity editor, no Add Adjustment`);
  } finally { await page.close(); }
}

// Part 4: crushing without a reason cannot be saved.
async function scenarioCrushingWithoutReason(pick) {
  const page = await launch({ width: 1440, height: 900, base: BASE });
  try {
    await page.login();
    await stockInFirst(page, [pick.id]);
    const before = await page.evaluate(`(async () => (await import("/js/mock/adjustments.js")).adjustments.length)()`);
    await page.goto("/inventories/adjustment");
    await page.waitForSelector("#add-adjustment");
    await page.click("#add-adjustment");
    await page.waitForSelector('[data-tour="scan-code"]', 15000);
    await page.fill('[data-tour="scan-code"]', pick.code);
    await page.click('[data-tour="scan-submit"]');
    await page.waitFor(`document.querySelector("dialog[open]")?.innerText.includes(${JSON.stringify(pick.code)}) ?? document.body.innerText.includes(${JSON.stringify(pick.code)})`, 15000);
    await page.click('[data-tour="adjustment-next"]');
    await page.waitForSelector('[data-tour="adjustment-add-row-0"]', 15000);
    // Crushing: no result rows, no reason.
    assert.equal(await page.value('[data-reason="0"]'), "", "reason starts empty");
    await page.click('[data-tour="adjustment-next"]');
    await page.waitForSelector('[data-tour="adjustment-proceed"]', 15000);
    await page.click('[data-tour="adjustment-proceed"]');
    await page.waitForSelector("[data-save-error]:not([hidden])", 15000);
    const errorText = await page.text("[data-save-error]");
    assert.match(errorText, /reason/i, `crushing save error mentions reason: ${errorText}`);
    const after = await page.evaluate(`(async () => (await import("/js/mock/adjustments.js")).adjustments.length)()`);
    assert.equal(after, before, "crushing without reason creates no adjustment");
    assert.ok(await page.exists('[data-reason="0"]') && await page.exists('[data-tour="adjustment-add-row-0"]'), "source bundle stays in form after API error");
    await page.screenshot(`${OUT}web-crushing-no-reason.png`, { fullPage: false });
    console.log(`PASS crushing without reason blocked: "${errorText}" (adjustments ${before} -> ${after})`);
  } finally { await page.close(); }
}

// Part 5: regressions found in review (tahap2/review.md 1 and 2, tahap2/review-ulang.md A and B).
const pressEscape = async (page) => {
  for (const type of ["rawKeyDown", "keyUp"]) await page.send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await sleep(400);
};
// Real mouse input: Chrome closes dialogs opened by el.click() together on one Escape, which no user can trigger.
const mouseClick = async (page, selector) => {
  const point = await page.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.scrollIntoView({ block: "center" }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await page.send("Input.dispatchMouseEvent", { type, ...point, button: "left", clickCount: 1 });
};
const openDialogs = (page) => page.evaluate(`[...document.querySelectorAll("dialog[open] h2")].map(h => h.textContent.trim())`);
const editQuantity = (page, id, pcs, reason) => page.evaluate(`(() => {
  const editor = document.querySelector('[data-bundle-quantity="${id}"]');
  editor.open = true;
  for (const [selector, value] of [["[data-actual-pcs]", ${JSON.stringify(String(pcs))}], ["[data-quantity-reason]", ${JSON.stringify(reason)}]]) {
    const input = editor.querySelector(selector);
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
})()`);
const confirmLocked = (page) => page.disabled('[data-tour="stock-web-next"]');

// Review 1: a changed quantity survives removing another bundle and closing the modal. Bug B: Clear All after a scan.
async function scenarioQuantityDraftAndClearAll([a, b]) {
  const page = await launch({ width: 1440, height: 900, base: BASE });
  try {
    await page.login();
    await openWebStockIn(page);
    await scanWeb(page, a.code);
    await scanWeb(page, b.code);
    await page.click('[data-tour="stock-web-next"]');
    await page.waitForSelector("[data-movement-summary]");
    await editQuantity(page, a.id, a.pcs - 1, "short");
    await page.click("dialog[open] [data-back]");
    assert.equal(await page.count("[data-adjust]"), 0);
    await page.click(`[data-remove="${b.id}"]`);
    await page.click("dialog.alert-dialog button[value=yes]");
    const packed = async (label) => {
      await page.waitForSelector('[data-tour="stock-web-scan"]');
      assert.equal(await page.text("dialog[open] dd[data-packed]"), `${a.pcs - 1} pcs`, `web: changed quantity kept after ${label}`);
    };
    await packed("removing another bundle");
    await page.click("dialog[open] [data-back]");
    await page.waitFor('!document.querySelector("dialog[open]")');
    await openWebStockIn(page);
    await packed("close and reopen");
    console.log(`PASS changed quantity ${a.pcs} -> ${a.pcs - 1} survives removal and close / reopen`);

    await scanWeb(page, b.code);
    await sleep(300);
    assert.equal(await page.disabled("dialog[open] [data-clear]"), false, "web: Clear All enabled right after a scan");
    await page.click("dialog[open] [data-clear]");
    await page.click("dialog.alert-dialog button[value=yes]");
    await page.waitFor(`!document.querySelector("#selected [data-remove]")`);
    console.log("PASS Clear All works right after a scan");
  } finally { await page.close(); }
}

// Review 2: Confirm stays locked for an invalid quantity on any page of the list.
async function scenarioConfirmLock(rows) {
  const page = await launch({ width: 1440, height: 900, base: BASE });
  try {
    await page.login();
    await openWebStockIn(page);
    for (const row of rows) await scanWeb(page, row.code);
    await page.click('[data-tour="stock-web-next"]');
    await page.waitForSelector("[data-movement-summary]");
    const edited = rows.at(-1); // newest scan is on page 1
    const openPage = async (n) => { await page.click(`#selected [data-page="${n}"]`); await sleep(200); };
    await editQuantity(page, edited.id, edited.pcs - 1, "");
    assert.equal(await confirmLocked(page), true, "web: blank reason locks Confirm");
    await openPage(2);
    assert.equal(await page.exists(`[data-bundle-quantity="${edited.id}"]`), false, "edited bundle is not on page 2");
    assert.equal(await confirmLocked(page), true, "web: Confirm stays locked on page 2");
    await openPage(1);
    for (const value of ["", "0", "-1", "1.5", "999"]) {
      await editQuantity(page, edited.id, value, "reason");
      assert.equal(await confirmLocked(page), true, `web: packed pieces "${value}" locks Confirm`);
    }
    await editQuantity(page, edited.id, edited.pcs - 1, "reason");
    assert.equal(await confirmLocked(page), false, "web: valid quantity unlocks Confirm");
    console.log(`PASS Confirm lock: blank reason across ${rows.length} bundles, empty / 0 / negative / decimal / over maximum`);
  } finally { await page.close(); }
}

// Bug A: Escape on Confirm Adjustment closes only that dialog and nothing can be saved behind a closed form.
async function scenarioEscapeOnConfirm(pick) {
  const page = await launch({ width: 1440, height: 900, base: BASE });
  try {
    await page.login();
    await stockInFirst(page, [pick.id]);
    await page.goto("/inventories/adjustment");
    await page.click("#add-adjustment");
    await page.fill('[data-tour="scan-code"]', pick.code);
    await page.click('[data-tour="scan-submit"]');
    await page.waitForSelector("dialog[open] [data-remove]");
    await page.click('[data-tour="adjustment-next"]');
    // Crushing without input first (no Discard prompt), then with a result row and a reason.
    for (const filled of [false, true]) {
      await page.waitForSelector('[data-tour="adjustment-add-row-0"]');
      if (filled) {
        await page.click('[data-tour="adjustment-add-row-0"]');
        await page.fill('[data-reason="0"]', "escape check");
      }
      await mouseClick(page, '[data-tour="adjustment-next"]');
      await page.waitForSelector('[data-tour="adjustment-proceed"]');
      await pressEscape(page);
      assert.deepEqual(await openDialogs(page), ["ADJUSTMENT"], `web: Escape on Confirm Adjustment returns to the form (${filled ? "filled" : "empty"})`);
    }
    assert.equal(await page.value('[data-reason="0"]'), "escape check", "web: form input kept after Escape");
    console.log("PASS Escape on Confirm Adjustment closes only that dialog");
  } finally { await page.close(); }
}

// Summary layout: the open quantity panel stays inside its cell and the Item List needs no horizontal scroll.
async function scenarioSummaryLayout(rows) {
  const page = await launch({ width: 1440, height: 900, base: BASE });
  try {
    await page.login();
    await openWebStockIn(page);
    for (const row of rows) await scanWeb(page, row.code);
    await page.click('[data-tour="stock-web-next"]');
    await page.waitForSelector('[data-tour="stock-adjust-quantity"]');
    assert.match(await page.text("#selected thead"), /ADJUST QUANTITY/, "web: Adjust quantity column is shown when a bundle can be changed");
    await page.click('[data-tour="stock-adjust-quantity"]');
    await sleep(300);
    const layout = await page.evaluate(`(() => {
      const box = document.querySelector("#selected .table-container"), editor = box.querySelector("details[open]");
      return { cellRight: editor.closest("td").getBoundingClientRect().right,
        inputs: [...editor.querySelectorAll("[data-actual-pcs], [data-quantity-reason]")].map(el => { const { right, width } = el.getBoundingClientRect(); return { right, width }; }),
        scrollWidth: box.scrollWidth, clientWidth: box.clientWidth };
    })()`);
    assert.equal(layout.inputs.length, 2, "web: both quantity inputs are in the open panel");
    for (const input of layout.inputs) assert.ok(input.width > 0 && input.right <= layout.cellRight, `web: quantity inputs stay inside the cell: ${JSON.stringify(layout)}`);
    assert.ok(layout.scrollWidth <= layout.clientWidth, `web: Item List has no horizontal scroll: ${JSON.stringify(layout)}`);
    console.log("PASS Summary layout at 1440: inputs inside the cell, no horizontal scroll");
  } finally { await page.close(); }
}

// PM-INV-01 / PM-INV-02: two plannings of one item, two lanes each, and an Extra bundle of 9 with a product maximum of 6.
async function scenarioPlanningGroupsAndExtra() {
  const page = await launch({ width: 1440, height: 900, base: BASE });
  try {
    await page.login();
    // A draft and a processed plan with one 6-pcs bundle on each of two lanes; only the processed one has its Extra yet.
    const setup = await page.evaluate(`(async () => {
      const { productionPlannings: api } = await import("/js/api/production-plannings.js");
      const { plannings, products } = await import("/js/mock/production-plannings.js");
      const { generateItemCode } = await import("/js/pages/inventories/item-code-logic.js");
      const product = products.find(p => p.maxPcsPerBundle === 6 && p.minLengthMm <= 3000 && p.maxLengthMm >= 3000 && p.dryWeightPerM2), lengthMm = 3000;
      const source = (sourceType, plannedQty) => ({ id: crypto.randomUUID(), sourceType, ProductMasterId: product.id, itemCodeSnapshot: generateItemCode(product.code, lengthMm), productNameSnapshot: product.name, lengthMm, plannedQty, thicknessMm: product.thicknessMm, diameterMm: product.diameterMm, widthMm: product.widthMm, dryWeightPerM2: product.dryWeightPerM2, minPcsPerBundle: product.minPcsPerBundle, maxPcsPerBundle: 6 });
      const bundle = (line, pcs) => ({ id: crypto.randomUUID(), line: { ...line, quantity: line.plannedQty, productId: product.id }, pcsPerBundle: pcs, bundleCount: 1, usedMm: pcs * lengthMm });
      const out = { productId: product.id, lengthMm };
      for (const status of ["DRAFT", "PROCESSED"]) {
        const slot = { productionDueDate: status === "DRAFT" ? "2027-03-01" : "2027-03-02", shift: "DAY" };
        const yards = [...new Set(plannings.map(p => p.YardConfigurationId))];
        let yard, lanes = [];
        for (yard of yards) { lanes = (await api.yardLanes(yard, slot)).lanes.filter(l => l.ready && l.capacityMm >= 60000).slice(0, 2); if (lanes.length === 2) break; }
        const regular = source("WITHOUT_SO", 12), extra = source("EXTRA", 9);
        const rows = lanes.map((lane, i) => ({ ...lane, productKey: product.id, packingInstruction: "3+3 per bundle", bundles: [bundle(regular, 6), ...(i === 0 && status === "PROCESSED" ? [bundle(extra, 9)] : [])] }));
        const saved = await api.create({ ...slot, status, YardConfigurationId: yard, sources: status === "DRAFT" ? [regular] : [regular, extra], lanes: rows });
        out[status] = { id: saved.id, code: saved.code };
      }
      return out;
    })()`);
    await saveNow(page);

    // Creating a plan: Add Extra above the maximum gives exactly one bundle.
    await page.goto(`/inventories/production-planning/${setup.DRAFT.id}/edit`);
    await page.waitForSelector("#selection-date");
    await page.click("#next");
    await page.click("#next");
    await page.waitForSelector("[data-extra]");
    await page.click("[data-extra]");
    await page.select("dialog[open] [name=product]", setup.productId);
    await page.fill("dialog[open] [name=length]", setup.lengthMm);
    await page.fill("dialog[open] [name=qty]", 9);
    await page.click("dialog[open] [data-add]");
    await page.click("#next");
    await page.click("#submit-plan");
    await page.click('[data-tour="planning-process"]');
    await page.waitFor(`!location.hash.includes("/edit")`);
    const plans = await page.evaluate(`(async () => {
      const { plannings } = await import("/js/mock/production-plannings.js");
      const { productionPlanReports } = await import("/js/api/production-plan-reports.js");
      const out = [];
      for (const id of ${JSON.stringify([setup.DRAFT.id, setup.PROCESSED.id])}) {
        const plan = plannings.find(p => p.id === id);
        await productionPlanReports.markQrPrinted(id, plan.bundles.map(b => b.id));
        const extraIds = plan.sources.filter(s => s.sourceType === "EXTRA").map(s => s.id);
        const extraLines = plan.poLines.filter(l => extraIds.includes(l.ProductionPlanningSourceId)).map(l => l.id);
        const rows = plan.bundles.map(b => ({ id: b.id, code: b.bundleCode, pcs: b.piecesCount, itemId: b.Item.id, bc: b.bcProdOrderNo, extra: extraLines.includes(b.ProductionPlanningPoLineId) }));
        out.push({ code: plan.code, extra: rows.filter(b => b.extra), regular: rows.filter(b => !b.extra) });
      }
      return out;
    })()`);
    await saveNow(page);
    assert.deepEqual(plans.map(p => p.extra.map(b => b.pcs)), [[9], [9]], "an Extra source above the maximum is one bundle");
    assert.equal(new Set(plans[0].regular.map(b => b.bc)).size, 2, "the two lanes have their own BC order");
    console.log("PASS planning form: Extra 9 with maximum 6 is one bundle");

    // Web: one row per planning, Extra 9 -> 10 and 9 -> 8, no maximum shown.
    const [extra, regular] = [plans[0].extra[0], plans[0].regular[0]];
    const all = plans.flatMap(p => [...p.regular, ...p.extra]);
    await openWebStockIn(page);
    for (const row of [...plans[1].regular, plans[1].extra[0], ...plans[0].regular, extra]) await scanWeb(page, row.code);
    await page.click('[data-tour="stock-web-next"]');
    await page.waitForSelector("[data-movement-summary]");
    const summary = () => page.evaluate(`[...document.querySelectorAll("[data-movement-summary] tbody tr")].map(tr => [3, 4, 5, 6].map(i => tr.cells[i].innerText.trim()))`);
    const expected = (packed) => plans.map(p => [p.code, "3", "21", String(p === plans[0] ? packed : 21)]);
    assert.deepEqual(await summary(), expected(21), "web: two plannings of one item, each with two lanes, give two rows");
    const editorText = (id) => page.evaluate(`(() => { const e = document.querySelector('[data-bundle-quantity="${id}"]'); return { max: e.querySelector("[data-actual-pcs]").max, text: e.textContent }; })()`);
    const extraEditor = await editorText(extra.id);
    assert.equal(extraEditor.max, "", "web: Extra has no input max");
    assert.doesNotMatch(extraEditor.text, /maximum/i, "web: Extra shows no maximum");
    assert.equal((await editorText(regular.id)).max, "6", "web: a regular bundle keeps its maximum");
    await editQuantity(page, regular.id, 7, "over");
    assert.equal(await confirmLocked(page), true, "web: regular bundle over the maximum stays locked");
    await editQuantity(page, regular.id, 6, "");
    for (const pcs of [10, 8]) {
      await editQuantity(page, extra.id, pcs, "");
      assert.equal(await confirmLocked(page), true, `web: Extra 9 -> ${pcs} without a reason stays locked`);
      await editQuantity(page, extra.id, pcs, "Counted at packing");
      assert.equal(await confirmLocked(page), false, `web: Extra 9 -> ${pcs} with a reason unlocks Confirm`);
      assert.deepEqual(await summary(), expected(12 + pcs));
    }
    await page.evaluate(`document.querySelector("[data-movement-summary]").scrollIntoView()`);
    await page.screenshot(`${OUT}web-summary-planning-extra-1440.png`, { fullPage: false });
    await page.evaluate(`document.querySelector('[data-bundle-quantity="${extra.id}"]').scrollIntoView({ block: "center" })`);
    await page.screenshot(`${OUT}web-extra-9-to-8-1440.png`, { fullPage: false });

    // Mobile: same bundles, same browser data; nothing is submitted from the web list.
    await page.setViewport(390, 844);
    await loginMobile(page);
    await page.gotoUrl(MOBILE("/stock-in"));
    await page.waitForSelector("#manual", 15000);
    for (const row of [...all].reverse()) {
      await page.fill("#manual", row.code);
      await page.click("[data-manual] button");
      await page.waitForSelector('[role="alertdialog"] [data-tour="mobile-alert-0"]', 15000);
      await page.click('[role="alertdialog"] [data-tour="mobile-alert-0"]');
      await page.waitFor('!document.querySelector("[role=alertdialog]")', 15000);
    }
    await page.click("[data-next] button");
    await page.waitForSelector("[data-review-totals]", 15000);
    const breakdown = await page.text("[data-review-totals]");
    for (const plan of plans) assert.equal(breakdown.split(`Planning: ${plan.code}`).length, 2, `mobile: one row for ${plan.code}: ${breakdown}`);
    assert.equal(breakdown.match(/3 bundles/g)?.length, 2, `mobile: two rows of three bundles: ${breakdown}`);
    const mobileExtra = await editorText(extra.id);
    assert.equal(mobileExtra.max, "", "mobile: Extra has no input max");
    assert.doesNotMatch(mobileExtra.text, /maximum/i, "mobile: Extra shows no maximum");
    assert.equal((await editorText(regular.id)).max, "6", "mobile: a regular bundle keeps its maximum");
    const editMobile = (id, pcs, reason) => page.evaluate(`(() => {
      const editor = document.querySelector('[data-bundle-quantity="${id}"]');
      editor.closest("details").open = true;
      for (const [selector, value] of [["[data-actual-pcs]", "${pcs}"], ["[data-quantity-reason]", ${JSON.stringify(reason)}]]) { const input = editor.querySelector(selector); input.value = value; input.dispatchEvent(new Event("input", { bubbles: true })); }
    })()`);
    const mobileLocked = () => page.disabled("[data-confirm] button");
    await editMobile(regular.id, 7, "over");
    assert.equal(await mobileLocked(), true, "mobile: regular bundle over the maximum stays locked");
    await editMobile(regular.id, 6, "");
    const extras = [[extra, 8], [plans[1].extra[0], 10]];
    for (const [row, pcs] of extras) {
      await editMobile(row.id, pcs, "");
      assert.equal(await mobileLocked(), true, `mobile: Extra 9 -> ${pcs} without a reason stays locked`);
      await editMobile(row.id, pcs, "Counted at packing");
      assert.equal(await mobileLocked(), false, `mobile: Extra 9 -> ${pcs} with a reason unlocks Confirm`);
    }
    await page.evaluate(`document.querySelector("[data-review-totals]").scrollIntoView()`);
    await page.screenshot(`${OUT}mobile-review-planning.png`, { fullPage: false });
    await page.evaluate(`document.querySelector('[data-packed-line="${extra.id}"]').closest("article").scrollIntoView({ block: "center" })`);
    await page.screenshot(`${OUT}mobile-review-extra-9-to-8.png`, { fullPage: false });
    await page.click("[data-confirm] button");
    await page.waitForSelector('[data-tour="mobile-receipt-done"]', 15000);
    const receipt = await page.text("#frame");
    assert.equal(receipt.match(/Returned to SO 0 PCS/g)?.length, 2, `mobile: nothing returned to an SO: ${receipt}`);
    for (const [row, pcs] of extras) {
      const after = await readBundle(page, row.id, row.itemId);
      assert.deepEqual([after.status, after.piecesCount], ["IN_STOCK", pcs], `mobile: Extra stored as ${pcs}`);
    }
    console.log("PASS grouping by planning and Extra 9 -> 8 / 9 -> 10 at maximum 6, web and mobile");
  } finally { await page.close(); }
}

// Owner decisions 2026-12-29 (PM-INV-03 / 04 / 06) on one seeded plan: M2-13..16 are four SO lines of one item.
const DECISION_PLAN = "PP-20261227-013";
const MIXED_SO = /Repack each Sales Order separately\. Take replacement pieces from stock without a Sales Order\./;
const RECUT_RANGE = /Recut length must be 100 - 5660 mm, in steps of 50 mm from 100 mm/, MAX_PIECES = /A bundle of this product holds at most 6 pieces/;
const decisionLanes = (page) => page.evaluate(`(async () => {
  const { plannings } = await import("/js/mock/production-plannings.js");
  const p = plannings.find(row => row.code === "${DECISION_PLAN}");
  return { planId: p.id, lanes: Object.fromEntries(["M2-07", "M2-13", "M2-14", "M2-15", "M2-16", "M2-17", "M2-18"].map(code => {
    const lane = p.lanes.find(row => row.laneCode === code);
    const line = p.poLines.find(row => row.ProductionPlanningLaneId === lane.id);
    const bundles = p.bundles.filter(row => row.ProductionPlanningPoLineId === line.id).sort((a, b) => b.piecesCount - a.piecesCount);
    return [code, { id: lane.id, focus: lane.BcResourceId ?? lane.id, productId: bundles[0].ProductMaster.id, lengthMm: bundles[0].Item.lengthMm,
      bundles: bundles.map(row => ({ id: row.id, code: row.bundleCode, pcs: row.piecesCount })) }];
  })) };
})()`);
const adjustmentState = (page, ids) => page.evaluate(`(async () => {
  const { bundles } = await import("/js/mock/stock.js");
  const { adjustments } = await import("/js/mock/adjustments.js");
  const ids = ${JSON.stringify(ids)};
  return JSON.stringify([adjustments.length, bundles.length, ids.map(id => bundles.find(row => row.id === id).status)]);
})()`);
// Capture the print sheet instead of opening the native print dialog (same approach as prd07-qr-check).
const capturePrint = (page) => page.evaluate(`(() => { window.__sheets = [];
  Object.defineProperty(HTMLIFrameElement.prototype, "srcdoc", { configurable: true, get() { return this.getAttribute("srcdoc"); },
    set(value) { window.__sheets.push(value); this.setAttribute("srcdoc", value.replace("<h1>", "<script>window.print = () => {};</" + "script><h1>")); } }); })()`);
async function labelSheet(page, selector, file) {
  await capturePrint(page);
  await page.click(selector);
  await page.waitFor("window.__sheets.length === 1", 15000);
  const sheet = await page.evaluate("window.__sheets[0]");
  assert.deepEqual([...sheet.matchAll(/<h2>([^<]*)<\/h2>/g)].map(match => match[1]).sort(), ["RECUTTING", "REPACKING"], "label sheet prints both types, one heading each");
  assert.doesNotMatch(sheet, /M2-1\d/, "result labels do not print the source lane");
  await page.evaluate(`(() => { document.open(); document.write(${JSON.stringify(sheet)}); document.close(); })()`);
  await sleep(300);
  await page.screenshot(`${OUT}${file}`, { fullPage: false });
}

async function scenarioOwnerDecisionsWeb() {
  const page = await launch({ width: 1440, height: 900, base: BASE });
  try {
    await page.login();
    const { planId, lanes } = await decisionLanes(page);
    const [x, a, b, c, d] = ["M2-07", "M2-13", "M2-14", "M2-15", "M2-16"].map(code => lanes[code]);
    // PM-INV-03: two SO lines, original-length results. Rejected, nothing written, the form keeps its contents.
    const pair = [b.bundles[0], c.bundles[0]].map(row => ({ ...row, lengthMm: b.lengthMm }));
    await stockInFirst(page, pair.map(row => row.id), { planId });
    const before = await adjustmentState(page, pair.map(row => row.id));
    await page.goto("/inventories/adjustment");
    await page.waitForSelector("#add-adjustment");
    await page.click("#add-adjustment");
    await page.waitForSelector('[data-tour="scan-code"]', 15000);
    for (const row of pair) {
      await page.fill('[data-tour="scan-code"]', row.code);
      await page.click('[data-tour="scan-submit"]');
      await page.waitFor(`document.querySelector("dialog[open]")?.innerText.includes(${JSON.stringify(row.code)})`, 15000);
    }
    await page.click('[data-tour="adjustment-next"]');
    await page.waitForSelector('[data-tour="adjustment-add-row-0"]', 15000);
    await page.click('[data-tour="adjustment-add-row-0"]');
    await page.fill('[data-tour="adjustment-field-0-0-qty"]', 2);
    await page.fill('[data-tour="adjustment-field-0-0-piecesCount"]', 6);
    await sleep(300);
    await page.click('[data-tour="adjustment-next"]');
    await page.waitForSelector('[data-tour="adjustment-proceed"]', 15000);
    await page.click('[data-tour="adjustment-proceed"]');
    await page.waitForSelector("[data-save-error]:not([hidden])", 15000);
    assert.match(await page.text("[data-save-error]"), MIXED_SO, "web: two SO lines rejection message");
    assert.equal(await adjustmentState(page, pair.map(row => row.id)), before, "web: rejection writes nothing");
    assert.deepEqual([await page.value('[data-tour="adjustment-field-0-0-qty"]'), await page.value('[data-tour="adjustment-field-0-0-piecesCount"]')], ["2", "6"], "web: form keeps its contents");
    await page.screenshot(`${OUT}web-two-so-lines-rejected.png`, { fullPage: false });
    console.log("PASS PM-INV-03 web: two SO lines rejected, message shown, form kept, nothing written");

    // PM-INV-07 / PM-INV-08 in the same form: an off-step recut and 7 pieces at maximum 6 block Save with the reason.
    const rowError = () => page.evaluate(`(() => { const el = document.querySelector('[data-row-error="0:0"]'); return el.hidden ? "" : el.innerText; })()`);
    await page.fill('[data-tour="adjustment-field-0-0-lengthMm"]', 1525);
    await sleep(300);
    assert.match(await rowError(), RECUT_RANGE, "web: off-step recut is an error");
    assert.equal(await page.disabled('[data-tour="adjustment-next"]'), true, "web: off-step recut blocks Save");
    await page.screenshot(`${OUT}web-recut-length-rejected.png`, { fullPage: false });
    await page.fill('[data-tour="adjustment-field-0-0-lengthMm"]', 1500);
    await sleep(300);
    assert.equal(await rowError(), "", "web: a valid step is accepted");
    await page.fill('[data-tour="adjustment-field-0-0-lengthMm"]', pair[0].lengthMm);
    await page.fill('[data-tour="adjustment-field-0-0-qty"]', 1);
    await page.fill('[data-tour="adjustment-field-0-0-piecesCount"]', 7);
    await sleep(300);
    assert.match(await rowError(), MAX_PIECES, "web: 7 pieces at maximum 6 is an error");
    assert.equal(await page.disabled('[data-tour="adjustment-next"]'), true, "web: over the maximum blocks Save");
    await page.screenshot(`${OUT}web-max-pieces-rejected.png`, { fullPage: false });
    assert.equal(await adjustmentState(page, pair.map(row => row.id)), before, "web: nothing written");
    console.log("PASS PM-INV-07 / PM-INV-08 web: off-step recut and over-maximum bundle block Save with the allowed range and maximum");

    // PM-INV-04 data: M2-16 6 -> 3 + 3 fully received; M2-13 crushed completely; PM-INV-06: M2-15 4 -> recut 2 + repack 3.
    // These originals were adjusted before Stock In: records saved before the 2026-12-30 rule, which must still work.
    const made = await page.evaluate(`(async () => {
      const { createLegacyAdjustment } = await import("/js/api/adjustments.js");
      const { stock } = await import("/js/api/stock.js");
      const { productionPlanReports } = await import("/js/api/production-plan-reports.js");
      const [a, c, d] = ${JSON.stringify([a, c, d])};
      const group = (lane, rows, results, reason) => ({ groups: [{ ProductMasterId: lane.productId, sourceLengthMm: lane.lengthMm, sourceBundleIds: rows.map(row => row.id), results, reason }] });
      const split = await createLegacyAdjustment(group(d, [d.bundles[0]], [{ lengthMm: d.lengthMm, bundles: [{ qty: 2, piecesCount: 3 }] }]));
      await productionPlanReports.markQrPrinted(${JSON.stringify(planId)}, d.bundles.slice(1).map(row => row.id));
      const received = await stock.submitMovement("IN", [...d.bundles.slice(1), ...split.generatedBundles].map(row => row.id));
      await createLegacyAdjustment(group(a, a.bundles, [], "Lane damaged in the yard"));
      const mixed = await createLegacyAdjustment(group(c, [c.bundles[2]], [{ lengthMm: c.lengthMm / 2, bundles: [{ qty: 1, piecesCount: 2 }] }, { lengthMm: c.lengthMm, bundles: [{ qty: 1, piecesCount: 3 }] }], "One piece cut shorter"));
      return { received: received.successCount, mixedId: mixed.id };
    })()`);
    assert.equal(made.received, 4, "two originals and both replacements received");
    await page.goto(`/inventories/production-plan-report/${planId}?tab=stock-in&lane=${d.focus}`);
    await page.waitForSelector("[data-focused-lane]", 15000);
    const rowText = id => page.evaluate(`document.querySelector('[data-lane-qr="${id}"]').closest("tr").innerText.replace(/\\s+/g, " ")`);
    assert.match(await rowText(d.id), /3 bundles 15 PCS 3 bundles 15 PCS 0 bundles 0 PCS 0 Completed/, "web: lane completed through replacements");
    assert.equal(await page.count(`[data-validate="${d.id}"]`), 0, "web: completed lane has no Validate");
    await page.screenshot(`${OUT}web-lane-completed-by-replacements.png`, { fullPage: false });
    console.log("PASS PM-INV-04 web: M2-16 6 -> 3 + 3 received shows 3 / 3 bundles, Completed");

    assert.match(await rowText(a.id), /3 bundles 15 PCS 0 bundles 0 PCS 0 bundles 0 PCS 15 QR Generated/, "web: crushed lane has nothing received or pending");
    await page.click(`[data-validate="${a.id}"]`);
    await page.waitForSelector("[data-empty-lane]", 15000);
    assert.match(await page.text("dialog[open]"), /ALREADY RETURNED\s*15 PCS\s*ADDITIONAL RETURN\s*0 PCS/, "web: validation returns nothing more");
    await page.check("[data-empty-lane]");
    await page.fill("#validation-note", "All panels crushed, nothing to receive");
    await sleep(200);
    await page.screenshot(`${OUT}web-validate-crushed-lane-dialog.png`, { fullPage: false });
    await page.click("dialog[open] [data-submit]");
    await page.waitFor(`!document.querySelector('[data-validate="${a.id}"]') && !document.querySelector("dialog[open]")`, 15000);
    assert.match(await rowText(a.id), /0 bundles 0 PCS 0 bundles 0 PCS 15 Not Completed/, "web: validated crushed lane is Not Completed, still 15 returned");
    await page.screenshot(`${OUT}web-lane-not-completed-after-crushing.png`, { fullPage: false });
    console.log("PASS PM-INV-04 web: crushed lane closed by Validate as Not Completed, no second return");

    // Owner decision: an unscanned replacement (M2-07, 6 -> 5) is void after Validate and its SO pieces return.
    const replacement = await page.evaluate(`(async () => {
      const { createLegacyAdjustment } = await import("/js/api/adjustments.js");
      const lane = ${JSON.stringify(x)};
      const made = await createLegacyAdjustment({ groups: [{ ProductMasterId: lane.productId, sourceLengthMm: lane.lengthMm, sourceBundleIds: [lane.bundles[0].id],
        results: [{ lengthMm: lane.lengthMm, bundles: [{ qty: 1, piecesCount: 5 }] }], reason: "One piece broken" }] });
      return made.generatedBundles[0].bundleCode;
    })()`);
    await page.goto(`/inventories/production-plan-report/${planId}?tab=stock-in&lane=${x.focus}`);
    await page.waitForSelector(`[data-validate="${x.id}"]`, 15000);
    assert.match(await rowText(x.id), /3 bundles 18 PCS 0 bundles 0 PCS 3 bundles 17 PCS 1 QR Generated/, "web: the unscanned replacement shows as pending");
    await page.click(`[data-validate="${x.id}"]`);
    await page.waitForSelector("[data-empty-lane]", 15000);
    const dialogText = (await page.text("dialog[open]")).replace(/\s+/g, " ");
    assert.match(dialogText, /PENDING 3 bundles 17 PCS ALREADY RETURNED 1 PCS ADDITIONAL RETURN 17 PCS TOTAL AFTER VALIDATION 18 PCS/, `web: dialog numbers: ${dialogText}`);
    assert.ok([replacement, x.bundles[1].code, x.bundles[2].code].every(code => dialogText.split("QR TO INVALIDATE")[1].includes(code)), "web: QR TO INVALIDATE lists the replacement and the unused originals");
    assert.match(dialogText, /To Return to SO: 17 PCS/, "web: footer total");
    await page.check("[data-empty-lane]");
    await page.fill("#validation-note", "Lane not produced, replacement not packed");
    await sleep(200);
    await page.screenshot(`${OUT}web-validate-dialog-unscanned-replacement.png`, { fullPage: false });
    await page.click("dialog[open] [data-submit]");
    await page.waitFor(`!document.querySelector('[data-validate="${x.id}"]') && !document.querySelector("dialog[open]")`, 15000);
    assert.match(await rowText(x.id), /0 bundles 0 PCS 0 bundles 0 PCS 18 Not Completed/, "web: 18 PCS returned in total, nothing actionable left");
    await openWebStockIn(page);
    await page.fill('[data-tour="scan-code"]', replacement);
    await page.click('[data-tour="scan-submit"]');
    await page.waitFor(`document.body.innerText.includes("Bundle ${replacement} cannot be stocked in from its current status (INVALID)")`, 15000);
    assert.equal(await page.evaluate(`document.querySelector("#selected")?.innerText.includes(${JSON.stringify(replacement)}) ?? false`), false, "web: voided QR is not added to Stock In");
    await page.screenshot(`${OUT}web-voided-result-rejected.png`, { fullPage: false });
    console.log(`PASS PM-INV-04 web: dialog shows 17 PCS to return and ${replacement} to invalidate; after Validate the QR is rejected at Stock In`);

    await page.goto(`/inventories/adjustment/${made.mixedId}`);
    await page.waitForSelector("[data-print-qr]", 15000);
    assert.match(await page.text('[data-tour="adjustment-group-1"]'), /Lane M2-15/, "web: Adjustment Detail shows the source lane");
    await page.screenshot(`${OUT}web-adjustment-detail-source-lane.png`, { fullPage: false });
    await labelSheet(page, "[data-print-qr]", "web-label-sheet-repacking-recutting.png");
    console.log("PASS PM-INV-06 web: label sheet prints REPACKING and RECUTTING, source lane on Adjustment Detail");
  } finally { await page.close(); }
}

async function scenarioOwnerDecisionsMobile() {
  const page = await launch({ width: 390, height: 844, base: BASE });
  try {
    // Admin role: the label step needs inventory.qr_batch.print, which the scanner login does not carry.
    await page.gotoUrl(MOBILE(`/login?role=${ADMIN_ROLE}`));
    await page.waitFor('location.hash === "#/home"', 15000);
    await sleep(500);
    const { planId, lanes } = await decisionLanes(page);
    const [x, b, c] = [lanes["M2-07"], lanes["M2-14"], lanes["M2-15"]];
    const pair = [b.bundles[0], c.bundles[0]];
    await stockInFirst(page, pair.map(row => row.id), { mobile: true, planId });
    const before = await adjustmentState(page, pair.map(row => row.id));
    await page.gotoUrl(MOBILE("/adjustment/scan"));
    await page.waitForSelector("#manual");
    for (const row of pair) {
      await page.fill("#manual", row.code);
      await page.click("[data-manual] button");
      await page.waitForSelector('[data-tour="mobile-alert-0"]', 15000);
      await page.click('[data-tour="mobile-alert-0"]');
      await page.waitFor('!document.querySelector("[role=alertdialog]")', 15000);
    }
    await page.click("[data-next] button");
    await page.waitForSelector('[data-tour="mobile-adjustment-add-row-0"]', 15000);
    await page.click('[data-tour="mobile-adjustment-add-row-0"]');
    await page.fill('[data-tour="mobile-adjustment-field-0-0-qty"]', 2);
    await page.fill('[data-tour="mobile-adjustment-field-0-0-pcs"]', 6);
    await sleep(300);
    const formHash = await page.evaluate("location.hash");
    await page.click('[data-tour="mobile-adjustment-save"] button');
    await page.waitForSelector('[data-tour="mobile-alert-1"]', 15000);
    await page.click('[data-tour="mobile-alert-1"]');
    await page.waitFor(`[...document.querySelectorAll("[role=status]")].some(el => el.innerText.includes("Repack each Sales Order separately"))`, 15000);
    assert.match(await page.evaluate(`[...document.querySelectorAll("[role=status]")].map(el => el.innerText).join(" ")`), MIXED_SO, "mobile: two SO lines rejection message");
    await page.screenshot(`${OUT}mobile-two-so-lines-rejected.png`, { fullPage: false });
    assert.equal(await adjustmentState(page, pair.map(row => row.id)), before, "mobile: rejection writes nothing");
    assert.deepEqual([await page.evaluate("location.hash"), await page.value('[data-tour="mobile-adjustment-field-0-0-qty"]'), await page.value('[data-tour="mobile-adjustment-field-0-0-pcs"]')],
      [formHash, "2", "6"], "mobile: form keeps its contents");
    console.log("PASS PM-INV-03 mobile: two SO lines rejected, message shown, form kept, nothing written");

    const formText = () => page.text("[data-groups]");
    await page.fill('[data-tour="mobile-adjustment-field-0-0-lengthMm"]', 1525);
    await sleep(300);
    assert.match(await formText(), RECUT_RANGE, "mobile: off-step recut is an error");
    assert.equal(await page.disabled('[data-tour="mobile-adjustment-save"] button'), true, "mobile: off-step recut blocks Save");
    await page.screenshot(`${OUT}mobile-recut-length-rejected.png`, { fullPage: false });
    await page.fill('[data-tour="mobile-adjustment-field-0-0-lengthMm"]', 1500);
    await sleep(300);
    assert.doesNotMatch(await formText(), /Recut length must be/, "mobile: a valid step is accepted");
    await page.fill('[data-tour="mobile-adjustment-field-0-0-lengthMm"]', b.lengthMm);
    await page.fill('[data-tour="mobile-adjustment-field-0-0-qty"]', 1);
    await page.fill('[data-tour="mobile-adjustment-field-0-0-pcs"]', 7);
    await sleep(300);
    assert.match(await formText(), MAX_PIECES, "mobile: 7 pieces at maximum 6 is an error");
    assert.equal(await page.disabled('[data-tour="mobile-adjustment-save"] button'), true, "mobile: over the maximum blocks Save");
    await page.screenshot(`${OUT}mobile-max-pieces-rejected.png`, { fullPage: false });
    assert.equal(await adjustmentState(page, pair.map(row => row.id)), before, "mobile: nothing written");
    console.log("PASS PM-INV-07 / PM-INV-08 mobile: off-step recut and over-maximum bundle block Save with the allowed range and maximum");

    // Owner decision: a replacement QR left unscanned when its lane is validated is rejected by the scanner.
    const voided = await page.evaluate(`(async () => {
      const { session, rebuildMobileData } = await import("/mobile/data.js");
      const { createLegacyAdjustment } = await import("/js/api/adjustments.js");
      const { productionPlanReports } = await import("/js/api/production-plan-reports.js");
      const { adjustments } = await import("/js/mock/adjustments.js");
      const lane = ${JSON.stringify(x)}, planId = ${JSON.stringify(planId)};
      // A record saved before the 2026-12-30 rule: the original was adjusted before Stock In.
      const { id } = await createLegacyAdjustment({ groups: [{ ProductMasterId: lane.productId, sourceLengthMm: lane.lengthMm, sourceBundleIds: [lane.bundles[0].id],
        reason: "One piece broken", results: [{ lengthMm: lane.lengthMm, bundles: [{ qty: 1, piecesCount: 5 }] }] }] }, session.user);
      const row = (await productionPlanReports.get(planId)).lanes.find(l => l.id === lane.id);
      await productionPlanReports.validateLane(planId, lane.id, { note: "Lane not produced", expectedKey: row.validationKey, expectedStockInBundles: 0, confirmEmpty: true });
      rebuildMobileData();
      return adjustments.find(a => a.id === id).generatedBundles[0].bundleCode;
    })()`);
    await page.gotoUrl(MOBILE("/stock-in"));
    // The rejected form is still open and unsaved, so leaving it asks first.
    await page.waitForSelector('[data-tour="mobile-alert-1"]', 15000);
    await page.click('[data-tour="mobile-alert-1"]');
    await page.waitForSelector("#manual", 15000);
    await page.fill("#manual", voided);
    await page.click("[data-manual] button");
    await page.waitForSelector('[role="alertdialog"]', 15000);
    assert.match(await page.text('[role="alertdialog"]'), /Invalid Status[\s\S]*status is INVALID/, "mobile: voided replacement QR is rejected");
    await page.screenshot(`${OUT}mobile-voided-result-rejected.png`, { fullPage: false });
    await page.click('[data-tour="mobile-alert-0"]');
    await page.waitFor('!document.querySelector("[role=alertdialog]")', 15000);
    assert.equal(await page.count(`[data-bundle-row="${voided}"]`), 0, "mobile: voided QR is not added");
    console.log(`PASS PM-INV-04 mobile: ${voided} voided by Validate is rejected at Stock In`);

    const mixedId = await page.evaluate(`(async () => {
      const { session, rebuildMobileData } = await import("/mobile/data.js");
      const { createLegacyAdjustment } = await import("/js/api/adjustments.js");
      const lane = ${JSON.stringify(c)};
      const { id } = await createLegacyAdjustment({ groups: [{ ProductMasterId: lane.productId, sourceLengthMm: lane.lengthMm, sourceBundleIds: [lane.bundles[2].id],
        reason: "One piece cut shorter", results: [{ lengthMm: lane.lengthMm / 2, bundles: [{ qty: 1, piecesCount: 2 }] }, { lengthMm: lane.lengthMm, bundles: [{ qty: 1, piecesCount: 3 }] }] }] }, session.user);
      rebuildMobileData();
      return id;
    })()`);
    await page.evaluate(`(async () => (await import("/js/mock/persist.js")).saveNow?.())()`);
    await page.gotoUrl(MOBILE(`/adjustment/${mixedId}`));
    await page.waitForSelector("[data-print]", 15000);
    await page.waitFor('!document.querySelector("[role=status]")', 15000);
    assert.match(await page.text("[data-groups]"), /Lane M2-15/, "mobile: Adjustment Detail shows the source lane");
    await page.screenshot(`${OUT}mobile-adjustment-detail-source-lane.png`, { fullPage: false });
    await labelSheet(page, "[data-print]", "mobile-label-sheet-repacking-recutting.png");
    console.log("PASS PM-INV-06 mobile: label sheet prints REPACKING and RECUTTING, source lane on Adjustment Detail");
  } finally { await page.close(); }
}

// Owner decision 2026-12-30: Adjustment starts In Stock only. Save rejection (a scan list drafted before the rule still
// holds a QR Generated bundle) and In Stock bundles of two lanes (M2-17, M2-18, Without SO) in one group.
const twoLaneRecord = (page) => page.evaluate(`(async () => {
  const { adjustments } = await import("/js/api/adjustments.js");
  const record = await adjustments.get((await import("/js/mock/adjustments.js")).adjustments[0].id);
  return JSON.stringify([record.groups[0].sourceBundles.map(row => [row.laneCode, row.previousStatus, row.status]).sort(), record.generatedBundles.length]);
})()`);
const firstResultCode = (page) => page.evaluate(`(async () => (await import("/js/mock/adjustments.js")).adjustments[0].generatedBundles[0].bundleCode)()`);
const TWO_LANES = JSON.stringify([[["M2-17", "IN_STOCK", "INVALID"], ["M2-18", "IN_STOCK", "INVALID"]], 2]);

async function scenarioInStockOnlyWeb() {
  const page = await launch({ width: 1440, height: 900, base: BASE });
  try {
    await page.login();
    const { planId, lanes } = await decisionLanes(page);
    const planned = lanes["M2-16"].bundles[0], pair = [lanes["M2-17"].bundles[0], lanes["M2-18"].bundles[0]];
    const before = await adjustmentState(page, [planned.id]);
    await page.evaluate(`(async () => {
      const { api } = await import("/js/api.js");
      (await import("/js/lib/scan-draft.js")).scanDraft.set("adjustment", [await api.stock.qrBundle(${JSON.stringify(planned.code)})]);
    })()`);
    await page.goto("/inventories/adjustment");
    await page.waitForSelector("#add-adjustment");
    await page.click("#add-adjustment");
    await page.waitForSelector(`dialog[open] [data-remove="${planned.id}"]`, 15000);
    await page.click('[data-tour="adjustment-next"]');
    await page.waitForSelector('[data-reason="0"]', 15000);
    await page.fill('[data-reason="0"]', "Crushed in the yard");
    await page.click('[data-tour="adjustment-next"]');
    await page.waitForSelector('[data-tour="adjustment-proceed"]', 15000);
    await page.click('[data-tour="adjustment-proceed"]');
    await page.waitForSelector("[data-save-error]:not([hidden])", 15000);
    assert.match(await page.text("[data-save-error]"), NOT_IN_STOCK, "web: Save rejects a QR Generated bundle");
    assert.equal(await adjustmentState(page, [planned.id]), before, "web: Save rejection writes nothing");
    assert.equal(await page.value('[data-reason="0"]'), "Crushed in the yard", "web: form keeps its contents");
    await page.screenshot(`${OUT}web-adjustment-save-not-in-stock.png`, { fullPage: false });
    console.log("PASS In Stock only web: Save rejects a QR Generated bundle from an older scan list, message in the form, form kept, nothing written");

    await page.click("[data-back]");
    await page.click(`dialog[open] [data-remove="${planned.id}"]`);
    await page.click("dialog.alert-dialog button[value=yes]");
    await page.waitFor(`!document.querySelector('dialog[open] [data-remove="${planned.id}"]')`, 15000);
    await stockInFirst(page, pair.map(row => row.id), { planId });
    for (const row of pair) {
      await page.fill('[data-tour="scan-code"]', row.code);
      await page.click('[data-tour="scan-submit"]');
      await page.waitForSelector(`dialog[open] [data-remove="${row.id}"]`, 15000);
    }
    await page.click('[data-tour="adjustment-next"]');
    await page.waitForSelector('[data-tour="adjustment-add-row-0"]', 15000);
    assert.equal(await page.count("[data-add-result]"), 1, "web: two lanes of one item are one group");
    await page.click('[data-tour="adjustment-add-row-0"]');
    await page.fill('[data-tour="adjustment-field-0-0-qty"]', 2);
    await page.fill('[data-tour="adjustment-field-0-0-piecesCount"]', 6);
    await sleep(300);
    await page.click('[data-tour="adjustment-next"]');
    await page.waitForSelector('[data-tour="adjustment-proceed"]', 15000);
    await page.click('[data-tour="adjustment-proceed"]');
    await page.waitFor('!document.querySelector("dialog[open]")', 15000);
    assert.equal(await twoLaneRecord(page), TWO_LANES, "web: In Stock bundles of two lanes saved as one Adjustment");
    console.log("PASS In Stock only web: In Stock bundles from lanes M2-17 and M2-18 saved in one group, two result bundles");

    // The result QR of that Adjustment is not stocked in yet: rejected like a planned QR.
    const result = await firstResultCode(page);
    await page.click("#add-adjustment");
    await page.waitForSelector('[data-tour="scan-code"]', 15000);
    await page.fill('[data-tour="scan-code"]', result);
    await page.click('[data-tour="scan-submit"]');
    await page.waitFor(`${NOT_IN_STOCK}.test(document.querySelector("dialog[open]")?.innerText ?? "")`, 15000);
    assert.equal(await page.count("dialog[open] [data-remove]"), 0, "web: unscanned result is not added to Adjustment");
    console.log(`PASS In Stock only web: unscanned Adjustment result ${result} rejected at the Adjustment scan`);
  } finally { await page.close(); }
}

async function scenarioInStockOnlyMobile() {
  const page = await launch({ width: 390, height: 844, base: BASE });
  try {
    await page.gotoUrl(MOBILE(`/login?role=${ADMIN_ROLE}`));
    await page.waitFor('location.hash === "#/home"', 15000);
    await sleep(500);
    const { planId, lanes } = await decisionLanes(page);
    const planned = lanes["M2-16"].bundles[0], pair = [lanes["M2-17"].bundles[0], lanes["M2-18"].bundles[0]];
    const before = await adjustmentState(page, [planned.id]);
    await page.evaluate(`(async () => {
      const { findBundle } = await import("/mobile/data.js");
      localStorage.setItem("jg-mobile-draft-staging-adjustment", JSON.stringify([await findBundle(${JSON.stringify(planned.code)})]));
    })()`);
    await page.gotoUrl(MOBILE("/adjustment/create"));
    await page.waitForSelector('[data-tour="mobile-adjustment-reason-0"]', 15000);
    await page.fill('[data-tour="mobile-adjustment-reason-0"]', "Crushed in the yard");
    await sleep(300);
    await page.click('[data-tour="mobile-adjustment-save"] button');
    await page.waitForSelector('[data-tour="mobile-alert-1"]', 15000);
    await page.click('[data-tour="mobile-alert-1"]');
    await page.waitFor(`[...document.querySelectorAll("[role=status]")].some(el => ${NOT_IN_STOCK}.test(el.innerText))`, 15000);
    assert.equal(await adjustmentState(page, [planned.id]), before, "mobile: Save rejection writes nothing");
    assert.deepEqual([await page.evaluate("location.hash"), await page.value('[data-tour="mobile-adjustment-reason-0"]')], ["#/adjustment/create", "Crushed in the yard"], "mobile: form keeps its contents");
    await page.screenshot(`${OUT}mobile-adjustment-save-not-in-stock.png`, { fullPage: false });
    console.log("PASS In Stock only mobile: Save rejects a QR Generated bundle from an older scan list, message shown, form kept, nothing written");

    await page.evaluate(`localStorage.removeItem("jg-mobile-draft-staging-adjustment")`);
    await stockInFirst(page, pair.map(row => row.id), { mobile: true, planId });
    await page.gotoUrl(MOBILE("/adjustment/scan"));
    // The rejected form is still open and unsaved, so leaving it asks first.
    await page.waitForSelector('[data-tour="mobile-alert-1"]', 15000);
    await page.click('[data-tour="mobile-alert-1"]');
    await page.waitForSelector("#manual", 15000);
    for (const row of pair) {
      await page.fill("#manual", row.code);
      await page.click("[data-manual] button");
      await page.waitForSelector('[data-tour="mobile-alert-0"]', 15000);
      await page.click('[data-tour="mobile-alert-0"]');
      await page.waitFor('!document.querySelector("[role=alertdialog]")', 15000);
      await page.waitForSelector(`[data-bundle-row="${row.code}"]`, 15000);
    }
    await page.click("[data-next] button");
    await page.waitForSelector('[data-tour="mobile-adjustment-add-row-0"]', 15000);
    assert.equal(await page.count("[data-add]"), 1, "mobile: two lanes of one item are one group");
    await page.click('[data-tour="mobile-adjustment-add-row-0"]');
    await page.fill('[data-tour="mobile-adjustment-field-0-0-qty"]', 2);
    await page.fill('[data-tour="mobile-adjustment-field-0-0-pcs"]', 6);
    await sleep(300);
    await page.click('[data-tour="mobile-adjustment-save"] button');
    await page.waitForSelector('[data-tour="mobile-alert-1"]', 15000);
    await page.click('[data-tour="mobile-alert-1"]');
    await page.waitFor('location.hash === "#/adjustment"', 15000);
    assert.equal(await twoLaneRecord(page), TWO_LANES, "mobile: In Stock bundles of two lanes saved as one Adjustment");
    console.log("PASS In Stock only mobile: In Stock bundles from lanes M2-17 and M2-18 saved in one group, two result bundles");

    // The result QR of that Adjustment is not stocked in yet: rejected like a planned QR.
    const result = await firstResultCode(page);
    await page.gotoUrl(MOBILE("/adjustment/scan"));
    await page.waitForSelector("#manual", 15000);
    await page.fill("#manual", result);
    await page.click("[data-manual] button");
    await page.waitForSelector('[role="alertdialog"]', 15000);
    assert.match(await page.text('[role="alertdialog"]'), NOT_IN_STOCK, "mobile: unscanned result is rejected at the Adjustment scan");
    await page.click('[data-tour="mobile-alert-0"]');
    await page.waitFor('!document.querySelector("[role=alertdialog]")', 15000);
    assert.equal(await page.count("[data-bundle-row]"), 0, "mobile: unscanned result is not added to Adjustment");
    console.log(`PASS In Stock only mobile: unscanned Adjustment result ${result} rejected at the Adjustment scan`);
  } finally { await page.close(); }
}

const probe = await launch({ width: 1440, height: 900, base: BASE });
let picks;
try { picks = await pickBundles(probe, 11); } finally { await probe.close(); }
assert.equal(picks.length, 11, `eleven QR_GENERATED plan bundles with editable quantity: ${JSON.stringify(picks)}`);
console.log(`INFO picks: ${picks.map(p => `${p.code}(${p.pcs}pcs)`).join(", ")}`);

// Every scenario owns its browser and data, so independent ones run together.
const [web1, mob1] = await Promise.all([scenarioWebOneBundle(picks[0]), scenarioMobileOneBundle(picks[0])]);
assert.deepEqual(mob1, web1, `Stock In single-bundle parity: web ${JSON.stringify(web1)} mobile ${JSON.stringify(mob1)}`);
console.log("PASS parity part 1: single-bundle Stock In web vs mobile");

const [webFull, mobFull] = await Promise.all([scenarioWebFull(picks), scenarioMobileFull(picks)]);
assert.deepEqual(mobFull, webFull, `full flow parity: web ${JSON.stringify(webFull)} mobile ${JSON.stringify(mobFull)}`);
console.log("PASS parity full flow: stockPcs delta, bundle statuses identical web vs mobile");

await Promise.all([scenarioNoRepackPermission(picks[0]), scenarioCrushingWithoutReason(picks[2]), scenarioPlanningGroupsAndExtra()]);
await Promise.all([scenarioQuantityDraftAndClearAll(picks), scenarioConfirmLock(picks), scenarioEscapeOnConfirm(picks[0]), scenarioSummaryLayout(picks.slice(0, 3))]);
await Promise.all([scenarioOwnerDecisionsWeb(), scenarioOwnerDecisionsMobile()]);
await Promise.all([scenarioInStockOnlyWeb(), scenarioInStockOnlyMobile()]);
console.log("ALL PASS");
