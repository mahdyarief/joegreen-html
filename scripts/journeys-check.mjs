// Guided journeys check (plan G-3, docs/plan/guided-journey/README.md).
// 1. filterChapters (the /journeys search) on the real chapter list.
// 2. Every chapter with steps is walked in headless Chrome through scripts/smoke.mjs, doing each step's real action
//    with manual clicks, Next, or Auto. Fails if a chapter does not reach its end card.
// Usage: node scripts/journeys-check.mjs [--next | --auto] [--chain | chapterId ...]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { journeys } from "../js/tour/journeys.js";
import { filterChapters } from "../js/tour/filter-chapters.js";

const ids = (list) => list.flatMap((j) => j.chapters.map((c) => c.id));
const all = ids(journeys);
assert.deepEqual(ids(filterChapters(journeys)), all, "no filter keeps every chapter");
assert.deepEqual(ids(filterChapters(journeys, { search: "c-00015" })), ["customer-sync", "project-setup"], "search reads step text, any case");
assert.deepEqual(ids(filterChapters(journeys, { search: "qx" })), ["bc-mapping", "product-sync", "project-setup", "product-lifecycle"], "QX finds all relevant chapters");
assert.deepEqual(ids(filterChapters(journeys, { search: "qx publish" })), ["product-sync", "product-lifecycle"], "every word must match");
assert.deepEqual(ids(filterChapters(journeys, { journey: "0" })), journeys[0].chapters.map((c) => c.id), "journey filter");
assert.ok(ids(filterChapters(journeys, { app: "Mobile" })).every((id) => /mobile/i.test(journeys.flatMap((j) => j.chapters).find((c) => c.id === id).app)), "app filter");
const ready = ids(filterChapters(journeys, { status: "READY" })), planned = ids(filterChapters(journeys, { status: "PLANNED" }));
assert.equal(ready.length + planned.length, all.length, "ready + planned = all");
assert.equal(filterChapters(journeys, { search: "no such chapter zzz" }).length, 0, "no match → empty");
console.log(`PASS filterChapters (${all.length} chapters, ${ready.length} ready)`);

const walk = (plan, useNext) => `(async()=>{
  const plan=${JSON.stringify(plan)}, useNext=${useNext};
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const q=t=>document.querySelector('[data-tour="'+t+'"]');
  const label=()=>(document.querySelector("[data-tour-host]")?.innerText.match(/Step \\d+ of \\d+|complete/)||["no card"])[0];
  for(const [i,[staticTarget,act,arg,dynamicValue]] of plan.entries()){
    const stepLabel="Step "+(i+1)+" of "+plan.length;
    for(let n=0;n<75&&label()!==stepLabel;n++) await sleep(200);
    if(label()!==stepLabel) return "step "+(i+1)+": card shows "+label();
    const card=document.querySelector("[data-tour-target]");
    const t=staticTarget ?? card?.dataset.tourTarget;
    for(let n=0;t&&n<40&&!q(t);n++) await sleep(200);
    if(t&&!q(t)) return "step "+(i+1)+": target "+t+" missing at "+location.hash+" "+document.querySelector("main")?.innerText.slice(-550);
    await sleep(500);
    if(useNext||!act){
      for(let n=0;n<40&&!document.querySelector("[data-tour-step-next]:enabled");n++)await sleep(200);
      const button=document.querySelector("[data-tour-step-next]:enabled");
      if(!button)return "step "+(i+1)+": Next is disabled";
      button.click();
      continue;
    }
    const findControl=()=>arg&&act!=="type"?q(t)?.querySelector(arg):q(t);
    let f=findControl();
    if(!f) return "step "+(i+1)+": "+arg+" not found in "+t;
    for(let n=0;n<40&&(!f?.isConnected||f.disabled);n++){await sleep(200);f=findControl();}
    if(!f?.isConnected||f.disabled) return "step "+(i+1)+": target "+t+" is disabled or disconnected";
    if(act==="type"){const c=f.matches("input,select,textarea")?f:f.querySelector("input,select,textarea");c.focus();if(dynamicValue)c.value=card.dataset.tourValue;else if(arg!==null)c.value=typeof arg==="object"?c.getAttribute(arg.from)??"":arg;c.dispatchEvent(new Event("input",{bubbles:true}));c.dispatchEvent(new Event("change",{bubbles:true}));}
    else (act==="check"&&!f.matches("input")?f.querySelector("input"):f).click();
  }
  for(let n=0;n<75&&label()!=="complete";n++) await sleep(200);
  return label()==="complete"?"complete":"ended on "+label();
})()`;

const args = process.argv.slice(2), useNext = args.includes("--next") || args.includes("--skip"), auto = args.includes("--auto"), only = args.filter((a) => !a.startsWith("--")), failures = [];
const stepsFor = chapter => chapter.steps.map(step => [
  typeof step.target === "string" ? step.target : null, step.act?.[0], step.act?.[1], Boolean(step.value),
]);
const autoWalk = `(async()=>{
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  for(let n=0;n<150&&!document.querySelector("[data-tour-delay]");n++)await sleep(100);
  const delay = document.querySelector("[data-tour-delay]");
  if(!delay)return "no card";
  delay.value = "0.5";
  delay.dispatchEvent(new Event("input",{bubbles:true}));
  document.querySelector("[data-tour-auto]").click();
  for(let n=0;n<1000;n++){
    const card=document.querySelector("[data-tour-host]");
    if(card.querySelector("[data-tour-journeys]"))return "complete";
    const status=card.querySelector("[data-tour-status]")?.textContent;
    if(status?.startsWith("This step"))return card.innerText;
    await sleep(100);
  }
  return document.querySelector("[data-tour-host]")?.innerText ?? "no card";
})()`;

// Exercise Next chapter across full Web and Mobile reloads, then inspect the shared records.
if (args.includes("--chain")) {
  const { chromium } = await import(process.env.JG_PLAYWRIGHT_MODULE ?? "playwright");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.addInitScript(() => { window.print = () => { sessionStorage.setItem("jg-test-printed", "true"); }; });
    const base = new URL("/", process.env.JG_BASE_URL ?? "http://localhost:5599/");
    const catalog = journeys.find(journey => journey.no === 1).chapters;
    const chapters = [];
    for (let chapter = catalog[0]; chapter; chapter = catalog.find(row => row.id === chapter.next)) chapters.push(chapter);
    await page.goto(new URL(`?scenario=${chapters[0].id}`, base).href);
    if (auto) {
      const delay = page.locator("[data-tour-delay]");
      const toggle = page.locator("[data-tour-auto]");
      const stepNext = page.locator("[data-tour-step-next]");
      await stepNext.waitFor();
      assert.equal(await delay.inputValue(), "2");
      await delay.fill("0.5");
      await toggle.click();
      await toggle.click();
      await page.waitForTimeout(650);
      assert.match(await page.locator("[data-tour-host]").innerText(), /Step 1 of /);
      await toggle.click();
    }
    for (const [index, chapter] of chapters.entries()) {
      await page.setViewportSize({ width: chapter.app === "Mobile" ? 440 : 1440, height: 900 });
      await page.waitForSelector("[data-tour-target]");
      if (auto) {
        assert.equal(await page.locator("[data-tour-delay]").inputValue(), "0.5");
        try { await page.locator("[data-tour-journeys]").waitFor({ timeout: 50000 }); }
        catch (error) { throw new Error(`Auto stopped at ${await page.locator("[data-tour-host]").innerText()}`, { cause: error }); }
      } else assert.equal(await page.evaluate(walk(stepsFor(chapter), useNext)), "complete", `Journey chapter ${chapter.no}`);
      console.log(`PASS chained ${chapter.no} ${chapter.title}`);
      const next = chapters[index + 1];
      if (next && auto) await page.waitForURL(url => url.searchParams.get("scenario") === next.id);
      else if (next) {
        await Promise.all([page.waitForURL(url => url.searchParams.get("scenario") === next.id), page.locator("[data-tour-next]").click()]);
      }
    }
    const state = await page.evaluate(async () => {
      const { api } = await import("/js/api.js");
      const { delivery } = await import("/js/tour/order-to-delivery-setup.js");
      const plan = await api.productionPlannings.get(delivery.planId);
      const report = await api.productionPlanReports.get(plan.id);
      const bundle = await api.stock.lookupBundle(delivery.bundleCode);
      const cancelled = await api.stock.lookupBundle(delivery.unusedCode);
      const { records } = await api.stock.inventoryMovements({ itemId: bundle.Item.id, search: plan.code });
      const sources = await api.productionPlannings.salesOrderLines(delivery.orderId);
      const slot = { date: plan.productionDueDate, shift: plan.shift, yardId: plan.YardConfigurationId };
      const [cutting, packing] = await Promise.all([api.productionPlannings.cuttingList(slot), api.productionPlannings.packingList(slot)]);
      const [lane] = plan.lanes;
      const laneCutting = cutting.rows.filter(row => row.laneCode === lane.laneCode);
      const lanePacking = packing.rows.filter(row => row.laneCode === lane.laneCode);
      const mixedPacking = packing.rows.find(row => row.productName === "X3 Panel 6" && row.lengthMm === 500);
      const replacementStock = packing.rows.find(row => row.productName === "XS Panel 3" && row.lengthMm === 3000 && row.customer === "Stock");
      return { planOrder: plan.sources[0].orderCode, salesOrder: delivery.so, bundle: bundle.status, shift: plan.shift,
        cancelled: cancelled.status, returned: report.lanes[0].returnedPcs, remaining: sources.reduce((sum, source) => sum + source.qtyRemainingToPlan, 0),
        packingInstruction: bundle.packingInstruction,
        cutProducts: new Set(cutting.rows.map(row => row.ProductMasterId)).size,
        planLanes: plan.lanes.length,
        laneCode: lane.laneCode,
        laneProducts: new Set(laneCutting.map(row => row.ProductMasterId)).size,
        laneCutting: laneCutting.map(row => [row.lengthMm, row.pcs]),
        lanePacking: lanePacking.map(row => [row.lengthMm, row.bundles, row.pcs]),
        laneInstructions: lanePacking.map(row => row.instruction),
        cutRows: cutting.rows.length,
        cutLanes: new Set(cutting.rows.map(row => row.laneCode)).size,
        mixedPacking: { sizes: mixedPacking?.bundleSizes, pieces: mixedPacking?.bundleDetails.map(row => row.plannedPieces) },
        replacementStock: { instruction: replacementStock?.instruction, sizes: replacementStock?.bundleSizes, ready: replacementStock?.qrReady },
        cuttingTotals: [cutting.totalPcs, cutting.totalBundles], packingTotals: [packing.rows.reduce((sum, row) => sum + row.pcs, 0), packing.totalBundles],
        printOpened: sessionStorage.getItem("jg-test-printed"),
        printed: report.qrBundles.filter(row => row.printedAt).length,
        movements: records.map(row => [row.movementType, row.qty, row.CreatedByAccount.fullName]), pieces: bundle.piecesCount,
        freeUseState: localStorage.getItem("jg-proto-state") };
    });
    assert.equal(state.planOrder, state.salesOrder);
    assert.equal(state.shift, "NIGHT");
    assert.equal(state.bundle, "STOCK_OUT");
    assert.equal(state.cancelled, "INVALID");
    assert.equal(state.printed, 0);
    assert.equal(state.printOpened, null);
    assert.equal(state.cutProducts, 5);
    assert.equal(state.cutLanes, 7);
    assert.equal(state.cutRows, 11);
    assert.equal(state.planLanes, 1);
    assert.equal(state.laneCode, "YRD-J-L02");
    assert.equal(state.laneProducts, 1);
    assert.deepEqual(state.laneCutting, [[550, 12], [500, 12]]);
    assert.deepEqual(state.lanePacking, [[550, 1, 12], [500, 1, 12]]);
    assert.deepEqual(state.laneInstructions, ["", ""]);
    assert.deepEqual(state.mixedPacking.sizes, [{ count: 2, pieces: 12 }, { count: 1, pieces: 4 }]);
    assert.deepEqual(state.mixedPacking.pieces, [12, 12, 4]);
    assert.deepEqual(state.replacementStock, { instruction: "Set aside for replacement of broken panels.", sizes: [{ count: 1, pieces: 4 }], ready: 1 });
    assert.deepEqual(state.cuttingTotals, [96, 13]);
    assert.deepEqual(state.packingTotals, state.cuttingTotals);
    assert.equal(state.packingInstruction, "Standard: 12 pcs / bundle");
    assert.equal(state.returned, state.pieces);
    assert.equal(state.remaining, state.returned);
    assert.deepEqual(state.movements.map(([direction, qty]) => [direction, qty]), [["OUT", state.pieces], ["IN", state.pieces]]);
    assert.ok(state.movements.every(([, , name]) => name));
    assert.equal(state.freeUseState, null);
    console.log("PASS same approved SO, plan and QR across Web and Mobile, with one stock-in, one stock-out and the gap returned");
    if (auto) {
      await page.goto(new URL("#/journeys", base).href);
      const probe = await page.evaluate(async () => {
        const { startChapter } = await import("/js/tour/tour.js");
        const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
        const target = document.createElement("button");
        target.dataset.tour = "playback-probe";
        target.textContent = "Pending action";
        target.disabled = true;
        document.body.append(target);
        const clicks = [];
        target.onclick = () => clicks.push(performance.now());
        const stop = startChapter({ no: "Test", title: "Playback probe", autoplay: true, steps: [{
          target: "playback-probe", text: "Wait for the control.", act: ["click"], done: { event: "playback:missing-result" }, waitMs: 250,
        }] });
        await sleep(650);
        const whileDisabled = clicks.length;
        const readyAt = performance.now();
        target.disabled = false;
        const status = document.querySelector("[data-tour-status]");
        for (let attempt = 0; attempt < 40 && !status.textContent.startsWith("This step"); attempt++) await sleep(100);
        const paused = document.querySelector("[data-tour-auto]").textContent === "Auto";
        const stillOnStep = document.querySelector("[data-tour-host]").innerText.includes("Step 1 of 1");
        await sleep(550);
        stop();
        return { whileDisabled, elapsed: clicks[0] - readyAt, paused, stillOnStep, clickCount: clicks.length };
      });
      const { elapsed, ...behavior } = probe;
      assert.deepEqual(behavior, { whileDisabled: 0, paused: true, stillOnStep: true, clickCount: 1 });
      assert.ok(elapsed >= 490, `Auto waited only ${elapsed} ms after the control became available`);
      console.log("PASS Auto waits for an enabled control, honors the delay, and pauses on a missing result without repeating or skipping the step");
    }
  } finally { await browser.close(); }
  process.exit(0);
}

for (const c of journeys.flatMap((j) => j.chapters).filter((c) => c.steps?.length && (!only.length || only.includes(c.id)))) {
  const mobile = c.app === "Mobile" ? ["--mobile", "--width=440"] : [];
  const out = execFileSync("node", ["scripts/smoke.mjs", c.steps[0].route ?? "/", "--login=none", ...mobile, `--query=scenario=${c.id}`, `--eval=${auto ? autoWalk : walk(stepsFor(c), useNext)}`], { cwd: new URL("..", import.meta.url), encoding: "utf8", timeout: 180000 });
  const result = JSON.parse(out.slice(out.indexOf("{"))).custom;
  if (result === "complete") console.log(`PASS ${c.no} ${c.title}${auto ? " (Auto)" : useNext ? " (Next)" : ""}`); else failures.push(`${c.no} ${c.id}: ${result}`);
}
if (failures.length) { console.error(`FAIL\n${failures.join("\n")}`); process.exit(1); }
