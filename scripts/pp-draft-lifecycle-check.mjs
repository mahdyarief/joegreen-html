import assert from "node:assert/strict";
import { launch } from "./cdp.mjs";
const wait = ms => new Promise(r=>setTimeout(r,ms));
const tour = t => `[data-tour="${t}"]`;
const page = await launch({ width:1440, height:900 });
let draftId = null;
let failures = 0;
try {
  await page.login();
  // set auto-save to 1 minute
  await page.goto("/settings/setting-calendar");
  await page.waitForSelector('[aria-label="Draft auto-save (minutes)"]');
  await page.fill('[aria-label="Draft auto-save (minutes)"]', "1");
  await page.click("#planning-settings button[type=submit]");
  await page.waitFor('document.body.innerText.includes("Auto-save interval updated successfully")');

  const sample = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { delivery, deliveryExample, deliveryPanelLines, setupDelivery } = await import("/js/tour/order-to-delivery-setup.js");
    await setupDelivery("released")({ api, user: (await import("/js/auth.js")).auth.user });
    return { ...delivery, yardId: deliveryExample.yardId, yardCode: deliveryExample.yardCode, laneCode: deliveryExample.laneCode,
      line: deliveryPanelLines.find(l=>l.lengthMm===deliveryExample.length), date: delivery.date, so: delivery.so, orderId: delivery.orderId };
  });

  await page.goto("/inventories/production-planning");
  await page.waitForSelector('a[href="#/inventories/production-planning/add"]');
  await page.click('a[href="#/inventories/production-planning/add"]');
  await page.waitForSelector("#selection-date");
  await page.fill("#selection-date", sample.date);
  await page.select("#planning-shift", "NIGHT");
  await page.select("#yard", sample.yardId);
  await wait(800);
  await page.click(tour("planning-pick-so"));
  await page.fill(tour("planning-so-search"), sample.so);
  await page.waitForSelector(tour(`planning-so-pick-${sample.orderId}`));
  await page.check(tour(`planning-so-pick-${sample.orderId}`));
  await page.click(tour("planning-so-add"));
  await page.waitFor('document.querySelectorAll("[data-qty]").length === 2');
  await page.fill(`[aria-label="Qty to Plan ${sample.line.itemCode}"]`, sample.line.quantity - 1);
  await page.click("#next");
  await page.click("#auto-bundle");
  await page.click("#next");
  await page.waitForSelector(`${tour("planning-select-lanes")}:enabled`);
  await page.click(tour("planning-select-lanes"));
  await page.check(tour(`planning-lane-${sample.laneCode}`));
  await page.click(tour("planning-apply-lanes"));
  await page.click("#auto-lane");
  await page.waitFor('document.querySelector("#planning-body")?.textContent.includes("All Bundles Allocated")');

  // manual save draft
  await page.click("#save-draft");
  await page.waitFor('document.querySelector("#draft-status")?.textContent.includes("saved")', 10000);
  await wait(500);
  const url = await page.url();
  draftId = url.match(/production-planning\/([^/]+)\/edit$/)?.[1];
  assert(draftId, "draft id missing");
  console.log("PASS draft created", draftId);

  // Verify report shows Reserved (Draft) for this slot
  const reportText = await page.evaluate(`(async () => {
    const { api } = await import("/js/api.js");
    const rows = await api.productionPlanReports.laneUsage({ productionDueDate: ${JSON.stringify(sample.date)}, shift: "NIGHT", yardId: ${JSON.stringify(sample.yardId)} });
    return JSON.stringify(rows);
  })()`);
  assert.match(reportText, /"status":"DRAFT"/, "report must show Reserved (Draft)");
  console.log("PASS report shows Reserved (Draft)");

  // The planning code opens the same detail as View detail; the arrow only toggles products.
  const listed = await page.evaluate(`(async () => {
    const { api } = await import("/js/api.js");
    const { data } = await api.productionPlannings.list({ pageSize: 100 });
    return [data.find(row => row.id === ${JSON.stringify(draftId)}), data.find(row => row.status === "PROCESSED" && row.plannedProducts.length)]
      .map(row => ({ id: row.id, code: row.code, status: row.status }));
  })()`);
  assert.deepEqual(listed.map(row => row.status), ["DRAFT", "PROCESSED"]);
  for (const { id, code, status } of listed) {
    await page.goto(`/inventories/production-planning?search=${code}`);
    const link = `#plans td:first-child a[href="#/inventories/production-planning/${id}"]`;
    const arrow = `[data-plan-products="${id}"]`;
    await page.waitForSelector(link);
    assert.equal(await page.text(link), code);
    assert.equal(await page.evaluate(`document.querySelector('#plans a[title="View detail"]').hash === document.querySelector(${JSON.stringify(link)}).hash`), true);
    if (process.env.JG_PLAN_LIST_SCREENSHOT_DIR) await page.screenshot(`${process.env.JG_PLAN_LIST_SCREENSHOT_DIR}/list-${status.toLowerCase()}-1440.png`, { fullPage: false });
    const before = await page.url();
    for (const hidden of [true, false]) {
      await page.click(arrow);
      assert.equal(await page.evaluate(`document.getElementById("plan-products-${id}").hidden`), hidden, "arrow toggles products");
    }
    assert.equal(await page.url(), before, "arrow does not navigate");
    assert.equal(await page.evaluate(`(() => {
      const products = document.getElementById("plan-products-${id}");
      document.querySelector(${JSON.stringify(link)}).click();
      return products.hidden;
    })()`), false, "code click does not toggle products");
    await page.waitFor(`location.hash === "#/inventories/production-planning/${id}" && document.querySelector("main")?.innerText.includes(${JSON.stringify(code)}) && !document.querySelector("#plans")`);
  }
  const denied = await page.evaluate(`(async () => {
    const { auth } = await import("/js/auth.js");
    const { renderPlanListCode } = await import("/js/pages/inventories/production-planning-list-products.js");
    const has = auth.has;
    auth.has = code => code !== "inventory.production_planning.read";
    try { return String(renderPlanListCode({ id: "x", code: "PP-X", plannedProducts: [] })); } finally { auth.has = has; }
  })()`);
  assert.match(denied, /PP-X<\/span>/);
  assert.doesNotMatch(denied, /<a\b/, "no code link without the detail permission");
  console.log("PASS planning code opens the Draft and Processed detail; arrow still toggles products; no link without permission");

  // Verify new plan same slot: yard enabled, sources locked (slotLocked)
  await page.goto("/inventories/production-planning/add");
  await page.waitForSelector("#selection-date");
  await page.fill("#selection-date", sample.date);
  await page.select("#planning-shift", "NIGHT");
  await wait(500);
  await page.select("#yard", sample.yardId);
  await wait(3000);
  // slot conflict opens a confirm dialog; click "Keep current" to stay on form
  await wait(1000);
  if (await page.exists('dialog button')) {
    await page.evaluate(() => {
      const btns = [...document.querySelectorAll('dialog button')];
      const keep = btns.find(b => /keep current/i.test(b.textContent));
      (keep || btns[0])?.click();
    });
    await wait(500);
  }
  const yardDisabled = await page.evaluate(() => document.querySelector("#yard")?.disabled);
  const pickDisabled = await page.evaluate(() => document.querySelector('[data-tour="planning-pick-so"]')?.disabled);
  const saveDisabled = await page.evaluate(() => document.querySelector("#save-draft")?.disabled);
  const slotMsg = await page.evaluate(() => document.body.innerText.slice(0,300));
  assert.equal(yardDisabled, false, "yard should be enabled");
  assert.equal(pickDisabled, true, "pick-so should be locked :: " + slotMsg.slice(0,120));
  assert.equal(saveDisabled, true, "save-draft should be locked");
  console.log("PASS slot locked: yard enabled, sources/save locked");
  await wait(300);

  // Delete the draft via API to verify lane release
  const deleted = await page.evaluate(`(async () => {
    const id = ${JSON.stringify(draftId)};
    const { api } = await import("/js/api.js");
    const list = await api.productionPlannings.list({ pageSize: 100 });
    const plan = list.data.find(p => String(p.id) === String(id));
    if (!plan) throw new Error("draft not found " + id);
    await api.productionPlannings.remove(id, plan.version);
    return true;
  })()`);
  assert(deleted, "draft delete failed");
  console.log("PASS draft deleted");

  // Verify report no longer shows Reserved (Draft) for that lane
  const reportText2 = await page.evaluate(`(async () => {
    const { api } = await import("/js/api.js");
    const rows = await api.productionPlanReports.laneUsage({ productionDueDate: ${JSON.stringify(sample.date)}, shift: "NIGHT", yardId: ${JSON.stringify(sample.yardId)} });
    return JSON.stringify(rows);
  })()`);
  assert.doesNotMatch(reportText2, /"status":"DRAFT"/, "report should not show Reserved (Draft) after delete");
  console.log("PASS report no longer shows Reserved (Draft) after delete");

  // Delete a new draft to test release: create minimal? skip
  console.log("ALL PASS");
} catch(e) {
  console.log("FAIL "+e.message);
  console.log(e.stack);
  failures++;
} finally {
  await page.close();
  console.log(`EXIT_CODE=${failures ? 1 : 0}`);
  process.exit(failures ? 1 : 0);
}
