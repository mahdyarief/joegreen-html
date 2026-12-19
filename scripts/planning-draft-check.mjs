// PRD-06 and MD-05 in Free Use. Run with the HTTP server on port 5599.
import assert from "node:assert/strict";
import { launch } from "./cdp.mjs";

const path = "/inventories/production-planning";
const interval = '[aria-label="Draft auto-save (minutes)"]';
const intervalMinutes = 2;
const period = intervalMinutes * 60_000;
const page = await launch({ width: 1440, height: 900 });
const tour = target => `[data-tour="${target}"]`;
const leaveDialog = 'dialog.alert-dialog[open]';
const headerBack = 'a[aria-label="Back"]';
const canUnload = () => page.evaluate(() => window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
const canceledNavigation = async (open, close) => {
  const url = await page.url();
  await open();
  await page.waitForSelector(leaveDialog);
  assert.match(await page.text(leaveDialog), /Leave Production Planning/);
  await close();
  await page.waitFor(`location.href === ${JSON.stringify(url)} && !document.querySelector(${JSON.stringify(leaveDialog)})`);
};
const keepEditing = () => page.click(`${leaveDialog} button[value="no"]`);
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
  await page.goto(path);
  await page.waitForSelector(`a[href="#${path}/add"]`);
  await page.click(`a[href="#${path}/add"]`);
  await page.waitForSelector("#selection-date");
  assert.equal(await canUnload(), true, "an untouched form is clean");
  const schedule = await page.evaluate("window.planningInterval");
  assert.equal(schedule?.milliseconds, period);
  await page.fill("#selection-date", sample.date);
  await page.select("#planning-shift", "NIGHT");
  await page.waitForSelector("#yard", 30000);
  await page.select("#yard", sample.yardId);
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
  await page.waitForSelector(`${tour("planning-select-lanes")}:enabled`);
  await page.click(tour("planning-select-lanes"));
  await page.check(tour(`planning-lane-${sample.laneCode}`));
  await page.click(tour("planning-apply-lanes"));
  await page.click("#auto-lane");
  assert.match(await page.text("#planning-body"), /All Bundles Allocated/);

  const wizardContents = await page.text("#planning-body");
  assert.equal(await canUnload(), false, "unsaved changes still block unload");
  await canceledNavigation(() => page.click(headerBack), keepEditing);
  await canceledNavigation(() => page.evaluate("history.back()"), keepEditing);
  await canceledNavigation(
    () => page.click('aside a[href="#/master-data/truck"]'),
    () => page.evaluate(() => document.querySelector("dialog[open]").dispatchEvent(new Event("cancel", { cancelable: true }))),
  );
  assert.match(await page.text("#planning-body"), new RegExp(sample.yardCode));
  assert.equal(await page.text("#planning-body"), wizardContents);
  if (process.env.JG_LEAVE_SCREENSHOT) {
    await canceledNavigation(() => page.click(headerBack), async () => {
      await page.screenshot(process.env.JG_LEAVE_SCREENSHOT, { fullPage: false });
      await keepEditing();
    });
  }
  console.log("PASS Back link, browser Back and sidebar cancellation keep the wizard and its allocation");

  // The old one-minute setting must not create a draft.
  await page.waitFor("performance.now() >= window.planningInterval.start + 61_000", 70_000);
  assert.match(await page.url(), /production-planning\/add$/);
  assert.equal(await page.text("#draft-status"), "");
  console.log("PASS changed auto-save from one to two minutes, with no draft at the old interval");
  await page.waitFor('document.querySelector("#draft-status")?.textContent.startsWith("Auto-saved")', 70_000);
  const draftId = (await page.url()).match(/production-planning\/([^/]+)\/edit$/)?.[1];
  assert(draftId, "auto-save must create an editable draft");
  assert.match(await page.text("h1"), /^Edit Production Planning - /);
  assert.equal(await canUnload(), true, "the saved draft is clean");
  await page.evaluate("history.back()");
  await page.waitFor(`location.hash.startsWith(${JSON.stringify(`#${path}`)}) && !!document.querySelector(${JSON.stringify(tour(`planning-edit-${draftId}`))})`);
  assert.equal(await page.exists(leaveDialog), false);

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
  assert.match(await page.text("#planning-body"), new RegExp(sample.yardCode));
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
  await page.click("#previous");
  await page.click("#previous");
  await page.select("#planning-shift", "DAY");
  await page.evaluate("history.back()");
  await page.waitForSelector(leaveDialog);
  await page.click(`${leaveDialog} button[value="yes"]`);
  await page.waitForSelector(edit);
  await page.evaluate("history.forward()");
  await page.waitForSelector("#selection-date");
  assert.equal(await page.value("#planning-shift"), "NIGHT", "Leave Page discards the change and browser Forward opens the saved draft");

  // A first save can complete while a browser Back request is waiting.
  await page.click(headerBack);
  const addPlanning = `a[href="#${path}/add"]`;
  await page.waitForSelector(addPlanning);
  await page.click(addPlanning);
  await page.waitForSelector("#selection-date");
  await page.fill("#selection-date", sample.date);
  await page.select("#planning-shift", "DAY");
  await page.waitForSelector("#yard", 30000);
  await page.select("#yard", sample.yardId);
  await page.click(tour("planning-pick-so"));
  await page.fill(tour("planning-so-search"), sample.so);
  await page.waitForSelector(candidate);
  await page.check(candidate);
  await page.click(tour("planning-so-add"));
  await page.waitFor('document.querySelectorAll("[data-qty]").length === 2');
  await page.click("#next");
  await page.click("#auto-bundle");
  await page.click("#next");
  await page.waitFor('!document.querySelector("#save-draft")?.disabled');
  await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const original = api.productionPlannings.create;
    api.productionPlannings.create = async input => {
      api.productionPlannings.create = original;
      await new Promise(resolve => { window.finishPlanningSave = resolve; });
      return original(input);
    };
    document.querySelector("#save-draft").click();
    history.back();
  });
  await page.waitFor(`location.hash === ${JSON.stringify(`#${path}`)}`);
  assert.match(await page.text("h1"), /Create Production Planning/);
  await page.evaluate("window.finishPlanningSave()");
  await page.waitForSelector(addPlanning);
  assert.equal(await page.exists(leaveDialog), false);
  await page.evaluate("history.forward()");
  await page.waitForSelector("#selection-date");
  assert.match(await page.url(), /production-planning\/[^/]+\/edit$/);
  assert((await page.text("#planning-body")).includes(sample.so));
  console.log("PASS a first save in flight finishes before Back, and Forward opens the saved draft");
  assert.deepEqual(page.errors, []);
  console.log("PASS closed the planning tab and reopened the same draft with the date, shift, SO, quantities, yard and lane allocation");
} finally {
  await page.close();
}
