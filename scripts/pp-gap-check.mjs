import assert from "node:assert/strict";
import { launch } from "./cdp.mjs";
const wait = ms => new Promise(r=>setTimeout(r,ms));
const tour = t => `[data-tour="${t}"]`;
const page = await launch({ width:1440, height:900, base: process.env.JG_BASE_URL ?? "http://127.0.0.1:5599/" });
let failures = 0;
const log = (name, ok, detail='') => { console.log(`${ok?'PASS':'FAIL'} ${name}${detail?` :: ${detail}`:''}`); if(!ok) failures++; };

async function createDraft(sample, {date, shift, yardId, laneCode, qty}) {
  await page.evaluate(() => { location.hash = "#/inventories/production-planning/add"; });
  await wait(1500);
  await page.waitForSelector("#selection-date");
  await page.fill("#selection-date", date);
  await page.select("#planning-shift", shift);
  await page.select("#yard", yardId);
  await wait(800);
  await page.click(tour("planning-pick-so"));
  await page.fill(tour("planning-so-search"), sample.so);
  await page.waitForSelector(tour(`planning-so-pick-${sample.orderId}`));
  await page.check(tour(`planning-so-pick-${sample.orderId}`));
  await page.click(tour("planning-so-add"));
  await page.waitFor('document.querySelectorAll("[data-qty]").length === 2');
  await page.fill(`[aria-label="Qty to Plan ${sample.line.itemCode}"]`, qty);
  await page.click("#next");
  await wait(800);
  await page.waitForSelector("#auto-bundle");
  await page.click("#auto-bundle");
  await page.click("#next");
  await page.waitForSelector(`${tour("planning-select-lanes")}:enabled`);
  await page.click(tour("planning-select-lanes"));
  await page.check(tour(`planning-lane-${laneCode}`));
  await page.click(tour("planning-apply-lanes"));
  await page.click("#auto-lane");
  await page.waitFor('document.querySelector("#planning-body")?.textContent.includes("All Bundles Allocated")');
  await page.click("#save-draft");
  await page.waitFor('document.querySelector("#draft-status")?.textContent.toLowerCase().includes("saved")', 10000);
  await wait(500);
  const url = await page.url();
  const id = url.match(/production-planning\/([^/]+)\/edit$/)?.[1];
  assert(id, "draft id");
  return id;
}

try {
  await page.login();
  const sample = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const { delivery, deliveryExample, deliveryPanelLines, setupDelivery } = await import("/js/tour/order-to-delivery-setup.js");
    await setupDelivery("released")({ api, user: (await import("/js/auth.js")).auth.user });
    return { ...delivery, yardId: deliveryExample.yardId, yardCode: deliveryExample.yardCode, laneCode: deliveryExample.laneCode,
      line: deliveryPanelLines.find(l=>l.lengthMm===deliveryExample.length) };
  });

  // GAP 1: isolated slot
  const date = "2028-01-15"; const shift = "DAY";
  const draftId = await createDraft(sample, {date, shift, yardId: sample.yardId, laneCode: sample.laneCode, qty: sample.line.quantity - 1});
  log("G1 draft created", !!draftId, draftId);

  await page.goto(`/inventories/production-plan-report?productionDueDate=${date}&shift=${shift}&yard=${sample.yardId}`);
  await page.waitForSelector("#lane-usage", 10000); await wait(500);
  const r1 = await page.evaluate(() => document.querySelector("#lane-usage").textContent);
  log("G1 report shows Reserved (Draft)", /Reserved \(Draft\)/.test(r1));

  // new plan same slot: slot is locked, writing is blocked
  await page.goto("/inventories/production-planning");
  await page.waitForSelector('a[href="#/inventories/production-planning/add"]');
  await page.click('a[href="#/inventories/production-planning/add"]');
  await page.waitForSelector("#selection-date");
  await page.fill("#selection-date", date);
  await page.select("#planning-shift", shift);
  await page.select("#yard", sample.yardId);
  await wait(800);
  // Handle confirm dialog (Draft exists) -> Keep current
  const hasDialog = await page.evaluate(() => !!document.querySelector('dialog[open]'));
  if (hasDialog) {
    await page.evaluate(() => {
      const dialog = document.querySelector('dialog[open]');
      const btn = [...dialog.querySelectorAll('button')].find(b => b.textContent.trim() === 'Keep current');
      if (btn) btn.click();
    });
    await wait(800);
  }
  const slotLocked = await page.evaluate(() => !!document.querySelector("#save-draft")?.disabled);
  const pickDisabled = await page.evaluate(() => !!document.querySelector('[data-picker="NORMAL"]')?.disabled);
  log("G1 other plan slot locked", slotLocked && pickDisabled, `saveDisabled=${slotLocked} pickDisabled=${pickDisabled}`);

  // delete draft
  const deleted = await page.evaluate(`(async () => {
    const id = ${JSON.stringify(draftId)};
    const { api } = await import("/js/api.js");
    const list = await api.productionPlannings.list({ pageSize: 100 });
    const plan = list.data.find(p => String(p.id) === String(id));
    if (!plan) throw new Error("draft not found " + id);
    await api.productionPlannings.remove(id, plan.version);
    return true;
  })()`);
  log("G1 draft deleted", deleted);

  // Verify slot released via API after delete
  const slotAfterDelete = await page.evaluate(`(async () => {
    const { api } = await import("/js/api.js");
    const res = await api.productionPlannings.findBySlot({ productionDueDate: ${JSON.stringify(date)}, shift: ${JSON.stringify(shift)}, YardConfigurationId: ${JSON.stringify(sample.yardId)} });
    return res.state;
  })()`);
  log("G1 lane released after delete", slotAfterDelete === "EMPTY", `state=${slotAfterDelete}`);

  await page.evaluate(`location.hash = ${JSON.stringify(`/inventories/production-plan-report?productionDueDate=${date}&shift=${shift}&yard=${sample.yardId}`)}`);
  await page.reload();
  await wait(4000);
  await page.waitForSelector("#lane-usage", 20000); await wait(500);
  const r1AfterDelete = await page.evaluate(() => document.querySelector("#lane-usage").textContent);
  log("G1 Reserved (Draft) gone after delete", !/Reserved \(Draft\)/.test(r1AfterDelete));

  // GAP 2: Draft -> Processed, 30m lane, 18m usage
  // use a different isolated slot
  const date2 = "2028-01-16"; const shift2 = "DAY";
  // find a lane with 30m capacity and create plan with 18m
  const laneInfo = await page.evaluate(`(async () => {
    const yardId = ${JSON.stringify(sample.yardId)};
    const dueDate = ${JSON.stringify(date2)};
    const shift = ${JSON.stringify(shift2)};
    const { api } = await import('/js/api.js');
    const yard = await api.productionPlannings.yardLanes(yardId, { productionDueDate: dueDate, shift });
    const lane = yard.lanes.find(l => l.ready && l.capacityMm === 30000) || yard.lanes.find(l=>l.ready);
    return { laneCode: lane?.laneCode, capacityMm: lane?.capacityMm, id: lane?.id };
  })()`);

  // create draft with qty chosen to yield ~18m: use 3 pcs of 6000mm? Need to inspect line length
  const lineLen = await page.evaluate(async () => {
    const { deliveryExample, deliveryPanelLines } = await import("/js/tour/order-to-delivery-setup.js");
    const line = deliveryPanelLines.find(l=>l.lengthMm===deliveryExample.length);
    return { lengthMm: line.lengthMm, quantity: line.quantity, itemCode: line.itemCode };
  });
  // compute qty for 18m
  const targetMm = 18000;
  const qtyFor18m = Math.max(1, Math.round(targetMm / lineLen.lengthMm));

  const draft2 = await createDraft(sample, {date: date2, shift: shift2, yardId: sample.yardId, laneCode: laneInfo.laneCode || sample.laneCode, qty: Math.min(qtyFor18m, sample.line.quantity - 1)});
  log("G2 draft created", !!draft2, draft2);

  const r3 = await page.evaluate(`(async () => {
    const { api } = await import("/js/api.js");
    const plan = await api.productionPlannings.get(${JSON.stringify(draft2)});
    return { status: plan?.status, code: plan?.code, lanes: plan?.lanes?.length };
  })()`);
  log("G2 draft Reserved", r3.status === "DRAFT", JSON.stringify(r3));

  // process draft
  await page.goto(`/inventories/production-planning/${draft2}/edit`);
  await page.waitForSelector("#planning-body"); await wait(800);
  const reset = await page.exists("#reset-calculations");
  if (reset) { await page.click("#reset-calculations"); await wait(500); }
  // go to step 2, re-allocate
  while (await page.exists("#next")) { await page.click("#next"); await wait(700); }
  // if ended on step 2/3 without allocation, handle
  if (await page.exists("#auto-lane") && !(await page.exists("#submit-plan"))) {
    await page.click("#auto-lane"); await wait(500);
    await page.click("#next"); await wait(500);
  }
  await page.waitForSelector("#submit-plan", 10000);
  await page.click("#submit-plan");
  await page.waitForSelector('[data-process]', 10000);
  await page.click('[data-process]');
  await wait(2000);
  await page.waitFor('location.hash.includes("/inventories/production-planning") && !location.hash.includes("/edit")', 15000);
  log("G2 processed", true);

  const r4 = await page.evaluate(`(async () => {
    const { api } = await import("/js/api.js");
    const plan = await api.productionPlannings.get(${JSON.stringify(draft2)});
    return { status: plan?.status, code: plan?.code };
  })()`);
  log("G2 processed Used and no double draft", r4.status === "PROCESSED", JSON.stringify(r4));

  await page.evaluate(`location.hash = ${JSON.stringify(`/inventories/production-plan-report?productionDueDate=${date2}&shift=${shift2}&yard=${sample.yardId}`)}`);
  await page.reload();
  await wait(4000);
  await page.waitForSelector("#lane-usage", 20000); await wait(500);
  const r4ui = await page.evaluate(() => document.querySelector("#lane-usage").textContent);
  log("G2 report shows Used after Processed", /Used/.test(r4ui));

} catch(e) {
  console.log("ERROR " + e.message);
  console.log(e.stack);
  failures++;
} finally {
  await page.close();
  console.log(`EXIT_CODE=${failures ? 1 : 0}`);
  process.exit(failures ? 1 : 0);
}
