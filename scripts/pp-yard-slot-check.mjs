import assert from "node:assert/strict";
import { launch } from "./cdp.mjs";

const wait = ms => new Promise(r => setTimeout(r, ms));
const tour = t => `[data-tour="${t}"]`;
const page = await launch({ width: 1440, height: 900, base: process.env.JG_BASE_URL ?? "http://127.0.0.1:5599/" });

let failures = 0;
const log = (name, ok, detail = "") => { console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` :: ${detail}` : ""}`); if (!ok) failures++; };

try {
  await page.login();
  const sample = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { delivery, deliveryExample, deliveryPanelLines, setupDelivery } = await import("/js/tour/order-to-delivery-setup.js");
    await setupDelivery("released")({ api, user: (await import("/js/auth.js")).auth.user });
    return { ...delivery, yardId: deliveryExample.yardId, yardCode: deliveryExample.yardCode, laneCode: deliveryExample.laneCode,
      line: deliveryPanelLines.find(l => l.lengthMm === deliveryExample.length) };
  });

  const date = "2028-02-10";
  const shift = "DAY";

  // Create a draft in the target slot.
  await page.goto("/inventories/production-planning");
  await page.waitForSelector('a[href="#/inventories/production-planning/add"]');
  await page.click('a[href="#/inventories/production-planning/add"]');
  await page.waitForSelector("#selection-date");
  await page.fill("#selection-date", date);
  await page.select("#planning-shift", shift);
  await wait(800);
  await page.waitForSelector("#yard");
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
  await page.click("#save-draft");
  await page.waitFor('document.querySelector("#draft-status")?.textContent.toLowerCase().includes("saved")', 10000);
  await wait(500);
  const draftUrl = await page.url();
  const draftId = draftUrl.match(/production-planning\/([^/]+)\/edit$/)?.[1];
  const draftCode = await page.evaluate(() => document.querySelector("h1")?.textContent?.match(/(PP-[\d-]+)/)?.[1] || "");
  log("setup draft created", !!draftId && !!draftCode, `${draftCode} ${draftId}`);

  // Open a new plan and select the same slot. Confirm dialog appears (Draft exists).
  await page.goto("/inventories/production-planning");
  await page.waitForSelector('a[href="#/inventories/production-planning/add"]');
  await page.click('a[href="#/inventories/production-planning/add"]');
  await page.waitForSelector("#selection-date");
  await page.fill("#selection-date", date);
  await page.select("#planning-shift", shift);
  await wait(800);
  await page.waitForSelector("#yard");
  await page.select("#yard", sample.yardId);
  // Wait for confirm dialog (Draft exists) to appear.
  await page.waitFor('!!document.querySelector("dialog[open] #confirm-title") && document.querySelector("dialog[open] #confirm-title").textContent.includes("Draft exists")', 10000);
  // Click Keep current (cancel / value="no")
  await page.evaluate(() => {
    const dialog = document.querySelector('dialog[open]');
    const btn = [...dialog.querySelectorAll('button')].find(b => b.textContent.trim() === 'Keep current');
    if (!btn) throw new Error('Keep current button not found');
    btn.click();
  });
  await wait(800);

  // Task 2: message contains draft code and how to continue.
  const slotMessage = await page.evaluate(() => {
    const el = [...document.querySelectorAll('p')].find(p => p.textContent.includes('already exists for this slot'));
    return el?.textContent || "";
  });
  log("task2 message shows draft code", slotMessage.includes(draftCode), slotMessage);
  log("task2 message tells how to continue", /continue|open|edit/i.test(slotMessage) && slotMessage.includes(draftCode), slotMessage);

  // Task 1: yard is not disabled because of slotLocked; Save Draft and source pickers remain locked.
  const yardDisabled = await page.evaluate(() => !!document.querySelector("#yard")?.disabled);
  const saveDisabled = await page.evaluate(() => !!document.querySelector("#save-draft")?.disabled);
  const pickDisabled = await page.evaluate(() => !!document.querySelector('[data-picker="NORMAL"]')?.disabled);
  const addProductDisabled = await page.evaluate(() => {
    const btn = document.querySelector('#add-product');
    // add-product is on page but may be disabled by other means; primary check is source pickers locked
    return btn ? !!btn.disabled : null;
  });
  log("task1 yard not disabled on slotLocked", yardDisabled === false, `yardDisabled=${yardDisabled}`);
  log("task1 Save Draft stays disabled", saveDisabled === true, `saveDisabled=${saveDisabled}`);
  log("task1 source picker stays disabled", pickDisabled === true, `pickDisabled=${pickDisabled}`);

  // Task 1 extra: user can select another yard directly (change yard).
  const yards = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    return api.productionPlannings.yards();
  });
  const otherYard = yards.find(y => y.id !== sample.yardId);
  if (otherYard) {
    await page.select("#yard", otherYard.id);
    await wait(800);
    const selectedYard = await page.evaluate(() => document.querySelector("#yard")?.value || "");
    log("task1 can change yard while slot locked", selectedYard === otherYard.id, `selected=${selectedYard}`);
  } else {
    log("task1 can change yard while slot locked", true, "skipped (only one yard)");
  }

  // Cleanup: delete the created draft via API.
  const cleaned = await page.evaluate(`(async () => {
    const id = ${JSON.stringify(draftId)};
    const { api } = await import("/js/api.js");
    try {
      const list = await api.productionPlannings.list({ pageSize: 100 });
      const plan = list.data.find(p => String(p.id) === String(id));
      if (!plan) return "not-found";
      await api.productionPlannings.remove(id, plan.version);
      return "deleted";
    } catch (e) {
      return "error:" + e.message;
    }
  })()`);
  log("cleanup draft deleted", cleaned === "deleted", cleaned);

} catch (e) {
  console.log("ERROR " + e.message);
  console.log(e.stack);
  failures++;
} finally {
  await page.close();
  console.log(`EXIT_CODE=${failures ? 1 : 0}`);
  process.exit(failures ? 1 : 0);
}
