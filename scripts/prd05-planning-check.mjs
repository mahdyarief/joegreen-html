// PRD-05.1 (one yard per plan) browser acceptance. Run with the HTTP server on port 5599.
// Checks: one yard per plan; a lane used on the same date + shift cannot be selected;
// changing products/quantities clears selected lanes; "Reduce Plan Qty to Fit" lowers the
// planned quantity and the remainder stays open on the SO line; the Source Lines legend shows.
import assert from "node:assert/strict";
import { launch } from "./cdp.mjs";

const path = "/inventories/production-planning";
const tour = (t) => `[data-tour="${t}"]`;
const M1 = "019c0000-0000-7000-8000-000000000003";
const M2 = "019c0000-0000-7000-8000-000000000004";
const OUT = process.env.JG_PRD05_SCREENSHOT_DIR ?? "/tmp";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const page = await launch({ width: 1440, height: 900 });
const targetRow = () => page.evaluate(() => {
  const input = [...document.querySelectorAll("[data-qty]")].find((el) => el.getAttribute("aria-label")?.includes("PS10064076003000N00"));
  if (!input) return null;
  const cells = [...input.closest("tr").querySelectorAll("td")].map((c) => c.textContent.trim());
  return { qty: Number(input.value), soQty: cells[4], remaining: cells[5] };
});
const setTargetQty = (qty) => page.fill('[data-qty][aria-label*="PS10064076003000N00"]', String(qty));
const assignedLanes = () => page.evaluate(() => [...document.querySelectorAll("[data-select-lanes]")].map((b) => b.closest("tr").querySelectorAll("td")[3].textContent.trim()));

async function addWithoutSoProduct() {
  await page.click("#add-product");
  await page.waitForSelector('dialog[open] select[name="product"]', 30000);
  await page.evaluate(() => {
    const sel = document.querySelector('dialog[open] select[name="product"]');
    const opt = [...sel.options].find((o) => o.value);
    sel.value = opt.value;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.fill('dialog[open] input[name="length"]', "3000");
  await page.fill('dialog[open] input[name="qty"]', "2");
  await page.waitForSelector("dialog[open] [data-add]:not([disabled])", 30000);
  await page.click("dialog[open] [data-add]");
  await page.waitFor('!document.querySelector("dialog[open]")');
}
// Explicit wizard sequence (probe-verified; #next is blocked until Auto Bundle ran).
async function forwardToAutoLane() {
  await page.click("#next"); // Select Sources -> Auto Bundle
  await page.waitForSelector("#auto-bundle", 30000);
  await page.click("#auto-bundle");
  await sleep(700);
  await page.click("#next"); // Auto Bundle -> Auto Lane
  await page.waitForSelector("#auto-lane", 30000);
}
async function backToSources() {
  await page.click("#previous"); // Auto Lane -> Auto Bundle
  await sleep(700);
  await page.click("#previous"); // Auto Bundle -> Select Sources
  await sleep(700);
  await page.waitForSelector("[data-qty]", 30000);
}
async function selectFirstEnabledLane() {
  await page.waitForSelector(`${tour("planning-select-lanes")}:enabled`, 30000);
  await page.click(tour("planning-select-lanes"));
  await page.waitForSelector("dialog[open] [data-pending-lane]", 30000);
  const picked = await page.evaluate(() => {
    const input = [...document.querySelectorAll("dialog[open] [data-pending-lane]")].find((i) => !i.disabled);
    if (!input) return null;
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return input.closest("label")?.querySelector("strong")?.textContent.trim();
  });
  assert(picked, "at least one lane is selectable");
  await page.click("dialog[open] [data-apply]");
  await page.waitFor('!document.querySelector("dialog[open]")');
  return picked;
}

try {
  await page.login();

  // Condition 2: lanes used by a PROCESSED plan on the same date + shift cannot be selected.
  // Mock slot: PP-20261202-002 (M1, 2026-12-07, DAY) uses lanes 01-03.
  await page.reopenTab(`${path}/add`);
  await page.waitForSelector("#selection-date", 30000);
  await page.fill("#selection-date", "2026-12-07");
  await page.select("#planning-shift", "DAY");
  await page.waitForSelector("#yard", 30000);
  await page.select("#yard", M1);
  await addWithoutSoProduct();
  await page.click("#next");
  await sleep(700);
  await page.click("#auto-bundle");
  await sleep(700);
  await page.click("#next");
  await page.waitForSelector(`${tour("planning-select-lanes")}:enabled`, 30000);
  await page.click(tour("planning-select-lanes"));
  await page.waitForSelector("dialog[open] [data-pending-lane]", 30000);
  const lanes = await page.evaluate(() => [...document.querySelectorAll("dialog[open] [data-pending-lane]")].map((i) => {
    const label = i.closest("label");
    return { lane: label?.querySelector("strong")?.textContent.trim(), disabled: i.disabled, reason: label?.querySelector(".badge")?.textContent.trim() };
  }));
  for (const code of ["01", "02", "03"]) {
    assert.equal(lanes.find((l) => l.lane === code)?.disabled, true, `lane ${code} is used this shift`);
    assert.equal(lanes.find((l) => l.lane === code)?.reason, "Used this shift", `lane ${code} reason`);
  }
  assert.equal(lanes.find((l) => l.lane === "04")?.disabled, false, "lane 04 stays selectable");
  assert.equal(lanes.find((l) => l.lane === "04")?.reason, "Available");
  await page.screenshot(`${OUT}/prd051-occupied.png`, { fullPage: false });
  await page.click("dialog[open] [data-cancel]");
  await page.waitFor('!document.querySelector("dialog[open]")');
  console.log("PASS lane used on same date + shift cannot be selected (PRD-05.1)");

  // Conditions 1, 3, 4, 5 on a real SO line: SO-C015/03/2026/12/000001, PS10064076003000N00,
  // delivery 2026-12-23, remaining 156 PCS (staging snapshot, js/mock/staging-data.js).
  await page.reopenTab(`${path}/add`);
  await page.waitForSelector("#selection-date", 30000);
  await page.fill("#selection-date", "2026-12-23");
  await page.select("#planning-shift", "DAY");
  await page.waitForSelector("#yard", 30000);
  await page.select("#yard", M2);
  await page.click(tour("planning-pick-so"));
  await page.fill(tour("planning-so-search"), "C015");
  await page.waitForSelector(tour("planning-so-pick-17"), 30000);
  await sleep(800);
  await page.check(tour("planning-so-pick-17"));
  await page.click(tour("planning-so-add"));
  await page.waitForSelector("[data-qty]", 30000);
  assert.deepEqual(await targetRow(), { qty: 156, soQty: "156", remaining: "156" });

  // Select the yard on the first step now that Yard lives there.
  await page.waitForSelector("#yard", 30000);
  assert.equal(await page.count("#yard"), 1, "one yard select");
  const yardOptions = await page.evaluate(() => [...document.querySelectorAll("#yard option")].map((o) => o.textContent.trim()));
  assert(yardOptions.includes("M2 - Manual Yard 2"), "M2 is offered");
  await page.select("#yard", M2);

  await forwardToAutoLane();

  await page.waitForSelector(`${tour("planning-select-lanes")}:enabled`, 30000);

  // Condition 5: legend (Source Lines) present, expanded, lists the SO lines with swatches.
  const legend = await page.evaluate(() => {
    const d = [...document.querySelectorAll("details")].find((x) => x.querySelector("summary")?.textContent.includes("Source Lines"));
    if (!d) return null;
    d.open = true;
    return { text: d.textContent, swatches: d.querySelectorAll("span[style]").length };
  });
  assert.match(legend?.text ?? "", /Source Lines/);
  assert.match(legend?.text ?? "", /SO-C015\/03\/2026\/12\/000001/);
  assert.match(legend?.text ?? "", /PS10064076003000N00/);
  assert(legend?.swatches >= 6, "legend has a colour swatch per source line");
  await page.evaluate(() => [...document.querySelectorAll("details")].find((x) => x.querySelector("summary")?.textContent.includes("Source Lines"))?.scrollIntoView({ block: "center" }));
  await sleep(300);
  await page.screenshot(`${OUT}/prd051-legend.png`, { fullPage: false });
  console.log("PASS one yard select per plan and Source Lines legend shows (PRD-05.1)");

  // Condition 3: select a lane, then change the quantity -> selected lanes are cleared.
  await selectFirstEnabledLane();
  assert((await assignedLanes()).some((v) => v !== "-"), "lane assigned before product change");
  await backToSources();
  await setTargetQty(154);
  await sleep(300);
  await forwardToAutoLane();
  assert((await assignedLanes()).length >= 1, "lane rows present after returning");
  assert((await assignedLanes()).every((v) => v === "-"), "changing quantity clears selected lanes");
  console.log("PASS changing products/quantity clears selected lanes (PRD-05.1)");

  // Condition 4: select one lane only, allocate, then Reduce Plan Qty to Fit.
  await selectFirstEnabledLane();
  await page.click("#auto-lane");
  await sleep(1000);
  await page.waitForSelector("#reduce", 30000);
  assert.match(await page.text("#planning-body"), /bundle\(s\) unallocated/);
  await page.screenshot(`${OUT}/prd051-reduce.png`, { fullPage: false });
  await page.click("#reduce");
  await page.waitForSelector("dialog[open] [data-apply]", 30000);
  const reduction = await page.evaluate(() => [...document.querySelectorAll("dialog[open] tbody tr")]
    .filter((tr) => tr.textContent.includes("PS10064076003000N00"))
    .map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent.trim()))[0]);
  assert.equal(reduction?.[1], "154", "current qty in reduce dialog");
  const reducedQty = Number(reduction[2].replace(/\D.*$/, ""));
  assert(reducedQty > 0 && reducedQty < 154, `reduce lowers qty (got ${reduction[2]})`);
  assert.equal(Number(reduction[3]), 154 - reducedQty, "reduction amount");
  await page.click("dialog[open] [data-apply]");
  await page.waitFor('!document.querySelector("dialog[open]")');

  // Back on Sources: planned qty is the reduced qty, SO remaining is untouched (draft consumes nothing).
  await backToSources();
  assert.deepEqual(await targetRow(), { qty: reducedQty, soQty: "156", remaining: "156" });
  console.log(`PASS reduce lowers qty 154 -> ${reducedQty} and SO line stays open at 156 (PRD-05.1)`);

  // Forward to Summary and Process: the remainder stays open on the SO line.
  await forwardToAutoLane();
  await page.click("#auto-lane");
  await sleep(700);
  await page.click("#next");
  await page.waitForSelector("#submit-plan", 30000);
  assert.match(await page.text("#planning-body"), /M2 - Manual Yard 2/);
  await page.screenshot(`${OUT}/prd051-summary.png`, { fullPage: false });
  await page.click("#submit-plan");
  await page.waitForSelector(tour("planning-process"), 30000);
  await page.click(tour("planning-process"));
  await page.waitFor(`location.hash.startsWith(${JSON.stringify(`#${path}`)}) && !location.hash.includes("/add")`, 30000);

  const after = await page.evaluate(async () => {
    const { api } = await import("/js/api.js");
    const lines = await api.productionPlannings.salesOrderLines(17);
    const target = lines.find((l) => l.itemCode === "PS10064076003000N00");
    const { data } = await api.productionPlannings.list({ status: "PROCESSED", pageSize: 100 });
    const plan = data.find((p) => p.productionDueDate === "2026-12-23" && p.yardCode === "M2" && (p.shift ?? "DAY") === "DAY");
    const detail = plan ? await api.productionPlannings.get(plan.id) : null;
    return {
      remaining: target?.qtyRemainingToPlan,
      planned: target?.qtyProductionPlanned,
      planYard: detail?.YardConfigurationId ?? null,
      planQty: detail?.sources.filter((s) => s.itemCodeSnapshot === "PS10064076003000N00").reduce((n, s) => n + s.plannedQty, 0) ?? null,
      laneCount: detail?.lanes.length ?? null,
    };
  });
  assert.equal(after.planQty, reducedQty, "processed plan carries the reduced qty");
  assert.equal(after.planned, reducedQty, "SO planned qty after process");
  assert.equal(after.remaining, 156 - reducedQty, "remainder stays open on the SO line after process");
  assert.equal(after.planYard, M2, "processed plan belongs to the single selected yard");
  assert.equal(after.laneCount, 1, "processed plan uses the one selected lane");
  console.log("PASS processed plan consumes only the reduced qty; remainder stays open on SO line (PRD-05.1)");

  assert.deepEqual(page.errors, []);
  console.log("PASS PRD-05.1 browser check (all five conditions)");
} finally {
  await page.close();
}
