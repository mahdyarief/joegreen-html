// PRD-06 and MD-05 in Free Use. Run with the HTTP server on port 5599.
import assert from "node:assert/strict";
import { launch } from "./cdp.mjs";

const path = "/inventories/production-planning";
const interval = '[aria-label="Draft auto-save (minutes)"]';
const intervalMinutes = 2;
const period = intervalMinutes * 60_000;
const page = await launch({ width: 1440, height: 900 });
const tour = target => `[data-tour="${target}"]`;
const sourceRows = () => page.evaluate(() => [...document.querySelectorAll("[data-qty]")].map(input => ({
  item: input.getAttribute("aria-label"),
  quantity: Number(input.value),
  selected: input.closest("tr").querySelector("[data-check-source]").checked,
})));

try {
  await page.login();
  await page.goto("/settings/setting-calendar");
  await page.waitForSelector(interval);
  assert.equal(await page.value(interval), "1");
  await page.fill(interval, intervalMinutes);
  await page.click("#planning-settings button[type=submit]");
  await page.waitFor('document.body.innerText.includes("Auto-save interval updated successfully")');

  const sample = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { delivery, deliveryExample, deliveryPanelLines, setupDelivery } = await import("/js/tour/order-to-delivery-setup.js");
    await setupDelivery("released")({ api, user: (await import("/js/auth.js")).auth.user });
    return {
      ...delivery,
      yardId: deliveryExample.yardId,
      yardCode: deliveryExample.yardCode,
      laneCode: deliveryExample.laneCode,
      line: deliveryPanelLines.find(line => line.lengthMm === deliveryExample.length),
    };
  });
  await page.evaluate(() => {
    const setInterval = window.setInterval.bind(window);
    window.planningInterval = null;
    window.setInterval = (callback, milliseconds, ...args) => {
      if (callback.toString().includes("saveDraftInPlace")) window.planningInterval = { milliseconds, start: performance.now() };
      return setInterval(callback, milliseconds, ...args);
    };
  });
  await page.goto(`${path}/add`);
  await page.waitForSelector("#selection-date");
  const schedule = await page.evaluate("window.planningInterval");
  assert.equal(schedule?.milliseconds, period);
  await page.fill("#selection-date", sample.date);
  await page.select("#planning-shift", "NIGHT");
  await page.click(tour("planning-pick-so"));
  await page.fill(tour("planning-so-search"), sample.so);
  const candidate = tour(`planning-so-pick-${sample.orderId}`);
  await page.waitForSelector(candidate);
  await page.check(candidate);
  await page.click(tour("planning-so-add"));
  await page.waitFor('document.querySelectorAll("[data-qty]").length === 2');
  await page.fill(`[aria-label="Qty to Plan ${sample.line.itemCode}"]`, sample.line.quantity - 1);
  const expectedSources = await sourceRows();
  assert(expectedSources.every(line => line.selected));

  await page.click("#next");
  await page.click("#auto-bundle");
  await page.click("#next");
  await page.select("#yard", sample.yardId);
  await page.waitForSelector(`${tour("planning-select-lanes")}:enabled`);
  await page.click(tour("planning-select-lanes"));
  await page.check(tour(`planning-lane-${sample.laneCode}`));
  await page.click(tour("planning-apply-lanes"));
  await page.click("#auto-lane");
  assert.match(await page.text("#planning-body"), /All Bundles Allocated/);

  // The old one-minute setting must not create a draft.
  await page.waitFor("performance.now() >= window.planningInterval.start + 61_000", 70_000);
  assert.match(await page.url(), /production-planning\/add$/);
  assert.equal(await page.text("#draft-status"), "");
  console.log("PASS changed auto-save from one to two minutes, with no draft at the old interval");
  await page.waitFor('document.querySelector("#draft-status")?.textContent.startsWith("Auto-saved")', 70_000);
  const draftId = (await page.url()).match(/production-planning\/([^/]+)\/edit$/)?.[1];
  assert(draftId, "auto-save must create an editable draft");
  assert.match(await page.text("h1"), /^Edit Production Planning - /);

  await page.reopenTab(path);
  const edit = tour(`planning-edit-${draftId}`);
  await page.waitForSelector(edit);
  await page.click(edit);
  await page.waitForSelector("#selection-date");
  assert.equal(await page.value("#selection-date"), sample.date);
  assert.equal(await page.value("#planning-shift"), "NIGHT");
  assert((await page.text("#planning-body")).includes(sample.so));
  assert.deepEqual(await sourceRows(), expectedSources);
  await page.click("#next");
  assert.equal(await page.disabled("#save-draft"), false);
  await page.click("#next");
  assert.equal(await page.value("#yard"), sample.yardId);
  assert.match(await page.text("#planning-body"), /All Bundles Allocated/);
  const lane = await page.evaluate(() => {
    const rows = document.querySelectorAll("#planning-body table")[1].tBodies[0].rows;
    return { label: rows[0].cells[0].textContent.trim(), pieces: Number(rows[0].cells[5].textContent) };
  });
  const { formatLaneLabel } = await import("../js/lib/lane-label.js");
  assert.deepEqual(lane, {
    label: formatLaneLabel(sample.laneCode, sample.yardCode),
    pieces: expectedSources.reduce((sum, line) => sum + line.quantity, 0),
  });
  if (process.env.JG_DRAFT_SCREENSHOT) await page.screenshot(process.env.JG_DRAFT_SCREENSHOT, { fullPage: false });
  assert.deepEqual(page.errors, []);
  console.log("PASS closed the planning tab and reopened the same draft with the date, shift, SO, quantities, yard and lane allocation");
} finally {
  await page.close();
}
