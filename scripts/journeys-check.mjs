// Guided journeys check (plan G-3, docs/plan/guided-journey/README.md).
// 1. filterChapters (the /journeys search) on the real chapter list.
// 2. Every chapter with steps is walked in headless Chrome through scripts/smoke.mjs, doing each step's real action
//    with manual clicks, Next, or Auto. Fails if a chapter does not reach its end card.
// Usage: node scripts/journeys-check.mjs [--next | --auto] [--master-data-chain | --chain | --repack-chain | chapterId ...]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { journeys } from "../js/tour/journeys.js";
import { master, orderData } from "../js/mock/staging-data.js";
import { deliveryExample, deliveryPanelLines } from "../js/tour/order-to-delivery-setup.js";
import { filterChapters } from "../js/tour/filter-chapters.js";

const ids = (list) => list.flatMap((j) => j.chapters.map((c) => c.id));
const all = ids(journeys);
assert.deepEqual(ids(filterChapters(journeys)), all, "no filter keeps every chapter");
const [stagingOrder] = orderData.orders;
assert(ids(filterChapters(journeys, { search: stagingOrder.Project.code.toLowerCase() })).includes("order-create"));
assert(ids(filterChapters(journeys, { search: deliveryExample.productCode.toLowerCase() })).includes("order-create"));
assert.deepEqual(ids(filterChapters(journeys, { search: "packing expand" })), ["print", "production-reference-t45", "repack-short", "repack-review"]);
assert.deepEqual(ids(filterChapters(journeys, { journey: "0" })), journeys[0].chapters.map((c) => c.id), "journey filter");
const masterChapters = journeys.find((j) => j.no === 0).chapters;
assert.deepEqual([...new Set(masterChapters.map((c) => c.phase))],
  ["Catalog setup and item review", "Product import and sync", "Customer, project and yard"], "Journey 0 phases in setup order");
const orderChapters = journeys.find((j) => j.no === 1).chapters;
assert.deepEqual([...new Set(orderChapters.map((c) => c.phase))],
  ["Create order", "Approval and Sales Order confirmation", "Production planning", "Stock In and monitoring", "Lane validation to Stock Out"],
  "Journey 1 stages in workflow order");
assert.equal(orderChapters.length, 31, "Journey 1 keeps all 31 chapters after grouping");
assert.equal(new Set(orderChapters.map((c) => c.id)).size, orderChapters.length, "Journey 1 lists no chapter twice");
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
      if(t?.startsWith("replacement-")||t?.startsWith("complaint-")){
        const receivesClick=el=>{
          const {left,top,width,height}=el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(left+width/2,top+height/2));
        };
        if(!receivesClick(button)) return "step "+(i+1)+": the guide's Next button is covered";
        const target=q(t);
        if(t.startsWith("complaint-")&&!receivesClick(target)) return "step "+(i+1)+": the complaint row is outside the visible report";
        const option=target?.closest('[role="option"]');
        if(option&&!receivesClick(option)) return "step "+(i+1)+": the replacement option is covered";
        const dialog=target?.closest("dialog[open]");
        if(dialog&&[target,dialog.querySelector("[data-cancel]")].some(el=>el&&!receivesClick(el)))
          return "step "+(i+1)+": a replacement dialog control is covered";
      }
      button.click();
      continue;
    }
    const findControl=()=>arg&&act!=="type"?q(t)?.querySelector(arg):q(t);
    let f=findControl();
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
    if(card?.querySelector("[data-tour-journeys]"))return "complete";
    const status=card?.querySelector("[data-tour-status]")?.textContent;
    if(status?.startsWith("This step"))return card.innerText;
    await sleep(100);
  }
  return document.querySelector("[data-tour-host]")?.innerText ?? "no card";
})()`;

if (args.includes("--master-data-chain")) {
  const { launch } = await import("./cdp.mjs");
  const page = await launch({ width: 1440, height: 900 });
  const chapters = journeys.find(journey => journey.no === 0).chapters;
  const originalRear = master.products.find(row => row.code === "PX1004002200XXXXF30");
  const path = id => `new URLSearchParams(location.search).get("scenario") === ${JSON.stringify(id)}`;
  try {
    await page.gotoUrl(new URL(`?scenario=${chapters[0].id}`, page.base).href);
    for (const [index, chapter] of chapters.entries()) {
      assert.equal(chapter.next, chapters[index + 1]?.id ?? "order-create");
      assert.equal(await page.evaluate(walk(stepsFor(chapter), useNext)), "complete", `Journey chapter ${chapter.no}`);
      await page.click("[data-tour-next]");
      await page.waitFor(path(chapter.next));
      console.log(`PASS chained ${chapter.no} ${chapter.title}`);
    }
    await page.waitForSelector("[data-tour-step-next]");
    const state = await page.evaluate(async () => {
      const { api } = await import("/js/api.js");
      const [lengths, density, panels, wires, variants, rearF30, rearF45] = await Promise.all([
        api.settings.itemLengths(), api.settings.concreteDensity(), api.panelTypes.list(), api.wireTypes.list(),
        api.products.bcSearch({ no: "PS20000006003000T45" }),
        api.products.list({ search: "PX1004002200XXXXF30" }), api.products.list({ search: "PX2004004200XXXXF45" }),
      ]);
      const panel = panels.find(row => row.code === "XS_WATERPROOF");
      const rear = wires.find(row => row.code === "REAR");
      return { lengths: lengths.standardLengths, fallback: density.fallback, x2: density.byPanelType.X2,
        waterproof: [panel.seeded, panel.densityKgPerM3], rear: [rear.seeded, rear.active], t45: variants.items[0]?.localStatus.status,
        rearF30: [rearF30.data[0]?.id, rearF30.data[0]?.status], rearF45: rearF45.data[0]?.status };
    });
    assert.deepEqual(state, { lengths: [3000, 3300, 4300, 5200, 6000], fallback: 1100, x2: 1350,
      waterproof: [true, 2370], rear: [true, true], t45: "IMPORTED",
      rearF30: [originalRear.id, originalRear.status], rearF45: "PUBLISHED" });
    assert.deepEqual(page.errors, []);
    console.log("PASS Journey 0 → 1.1 preserves settings, the linked T45 variant, and both Rear Product Masters");
  } finally { await page.close(); }
  process.exit(0);
}

if (args.includes("--repack-chain")) {
  const { launch } = await import("./cdp.mjs");
  const page = await launch({ width: 440, height: 900 });
  try {
    const base = new URL("/", process.env.JG_BASE_URL ?? "http://localhost:5599/");
    await page.gotoUrl(new URL("mobile/?scenario=repack-short", base).href);
    await page.waitForSelector("[data-tour-delay]");
    await page.fill("[data-tour-delay]", "0.5");
    await page.click("[data-tour-auto]");
    await page.waitForSelector('[data-tour="mobile-adjustment-qr-results"]', 35000);
    const mobile = await page.evaluate(async () => (await import("/js/tour/short-repack-journey.js")).saveRepack());

    await page.waitFor(`new URLSearchParams(location.search).get("scenario") === "repack-review"`, 35000);
    await page.setViewport(1440, 900);
    await page.waitForSelector("[data-tour-journeys]", 35000);
    const result = await page.evaluate(async () => {
      const { api } = await import("/js/api.js");
      const { saveRepack, repackSourceCode } = await import("/js/tour/short-repack-journey.js");
      const state = saveRepack();
      const record = await api.adjustments.get(state.id);
      const [group] = record.groups;
      const [returned] = group.returnedTo;
      const source = await api.stock.lookupBundle(repackSourceCode);
      const replacement = await api.stock.lookupBundle(state.newBundleCode);
      const moves = (await api.stock.inventoryMovements({ itemId: source.Item.id, search: record.code })).records;
      const stock = await api.stock.item(source.Item.id);
      const lines = (await api.salesOrderPlanningMonitors.lines(returned.orderId, { itemCode: returned.itemCode })).data;
      return { state, orderId: returned.orderId, returnedPcs: returned.pieces, sourceStatus: source.status,
        replacementStatus: replacement.status, moves, stockPcs: stock.stockPcs, line: lines[0],
        shown: document.querySelector('[data-tour="monitor-allocation"]')?.innerText };
    });
    assert.equal(result.state.id, mobile.id);
    assert.equal(result.state.newBundleCode, mobile.newBundleCode);
    assert.equal(result.sourceStatus, "INVALID");
    assert.equal(result.replacementStatus, "IN_STOCK");
    assert.deepEqual(result.moves.map(move => [move.movementType, move.qty, move.refId, move.adjustment.types]), [
      ["IN", 5, mobile.id, ["Repacking"]], ["OUT", 6, mobile.id, ["Repacking"]],
    ]);
    assert.equal(result.stockPcs, result.moves[1].qtyBefore - 1);
    assert.equal(result.orderId, result.line.orderId);
    assert.equal(result.returnedPcs, 1);
    assert.equal(result.line.allocations.reduce((total, allocation) => total + allocation.returnedPcs, 0), 1);
    assert.match(result.shown, /Returned to SO \(pcs\)/i);
    console.log("PASS linked Journey 2.4 → 2.5 carries the same adjustment and QR across Mobile and Web, updates stock, and returns one piece to the original SO");
  } finally { await page.close(); }
  process.exit(0);
}

// Exercise Next chapter across full Web and Mobile reloads, then inspect the shared records.
if (args.includes("--chain")) {
  const { launch, sleep } = await import("./cdp.mjs");
  const page = await launch({ width: 1440, height: 900 });
  const run = (fn) => page.evaluate(`(${fn.toString()})()`);
  try {
    await page.addScript(`window.print = () => { sessionStorage.setItem("jg-test-printed", "true"); };`);
    const base = new URL("/", process.env.JG_BASE_URL ?? "http://localhost:5599/");
    const catalog = journeys.find(journey => journey.no === 1).chapters;
    const chapters = [];
    for (let chapter = catalog[0]; chapter; chapter = catalog.find(row => row.id === chapter.next)) chapters.push(chapter);
    await page.gotoUrl(new URL(`?scenario=${chapters[0].id}`, base).href);
    if (auto) {
      await page.waitForSelector("[data-tour-step-next]");
      assert.equal(await page.value("[data-tour-delay]"), "2");
      await page.fill("[data-tour-delay]", "0.5");
      await page.click("[data-tour-auto]");
      await page.click("[data-tour-auto]");
      await sleep(650);
      assert.match(await page.text("[data-tour-host]"), /Step 1 of /);
      await page.click("[data-tour-auto]");
    }
    for (const [index, chapter] of chapters.entries()) {
      await page.setViewport(chapter.app === "Mobile" ? 440 : 1440, 900);
      await page.waitForSelector("[data-tour-step-next]");
      if (auto) {
        assert.equal(await page.value("[data-tour-delay]"), "0.5");
        try { await page.waitForSelector("[data-tour-journeys]", 50000); }
        catch (error) { throw new Error(`Auto stopped at ${await page.text("[data-tour-host]")}`, { cause: error }); }
      } else assert.equal(await page.evaluate(walk(stepsFor(chapter), useNext)), "complete", `Journey chapter ${chapter.no}`);
      console.log(`PASS chained ${chapter.no} ${chapter.title}`);
      const next = chapters[index + 1];
      const nextScenario = JSON.stringify(next?.id ?? "");
      if (next && auto) await page.waitFor(`new URLSearchParams(location.search).get("scenario") === ${nextScenario}`, 15000);
      else if (next) {
        await Promise.all([page.waitFor(`new URLSearchParams(location.search).get("scenario") === ${nextScenario}`, 15000), page.click("[data-tour-next]")]);
      }
    }
    const state = await run(async () => {
      const { api } = await import("/js/api.js");
      const { STATE_KEY } = await import("/js/mock/persist.js");
      const { delivery } = await import("/js/tour/order-to-delivery-setup.js");
      const { orders } = await import("/js/mock/orders.js");
      const order = orders.find(row => row.id === delivery.orderId);
      const plan = await api.productionPlannings.get(delivery.planId);
      const report = await api.productionPlanReports.get(plan.id);
      const scanned = await api.stock.lookupBundle(delivery.bundleCode);
      const unused = await api.stock.lookupBundle(delivery.unusedCode);
      const { records } = await api.stock.inventoryMovements({ itemId: scanned.Item.id, search: plan.code });
      const slot = { date: plan.productionDueDate, shift: plan.shift, yardId: plan.YardConfigurationId };
      const [cutting, packing] = await Promise.all([api.productionPlannings.cuttingList(slot), api.productionPlannings.packingList(slot)]);
      const lines = await api.productionPlannings.salesOrderLines(order.id);
      const claims = await api.orders.listOrderReplacementClaims(order.id);
      const complaints = await api.reports.complaintDetails();
      return {
        order: { code: order.orderCode, project: order.Project?.code, status: order.status, bcNumber: order.bcSalesOrderNo,
          postalCode: order.postalCode, address: order.shippingAddress, contact: order.shippingName, po: order.customerPoBase,
          items: order.Items.map(item => [item.ProductMasterId, item.lengthMm, item.quantity]) },
        slot, sourceIds: plan.sources.map(source => source.OrderId), orderId: order.id, lane: plan.lanes[0].laneCode,
        planCode: plan.code, pieces: cutting.totalPcs, packingPieces: packing.rows.reduce((sum, row) => sum + row.pcs, 0),
        lengths: cutting.rows.map(row => row.lengthMm), bundleCodes: packing.rows.flatMap(row => row.bundleDetails.map(bundle => bundle.bundleCode)),
        scanned: scanned.status, unused: unused.status, returned: report.lanes[0].returnedPcs,
        remaining: lines.reduce((sum, row) => sum + row.qtyRemainingToPlan, 0),
        movements: records.map(row => [row.movementType, row.qty]),
        claims: claims.data.map(claim => [claim.id, claim.status, claim.items[0].reasonCode, claim.items[0].claimQty]),
        complaints: complaints.records.map(row => [row.replacementClaimId, row.OrderId, row.status]),
        freeUseState: localStorage.getItem(STATE_KEY),
      };
    });
    assert.notEqual(state.order.code, stagingOrder.orderCode);
    assert.equal(state.order.project, stagingOrder.Project.code);
    assert.equal(state.order.postalCode, stagingOrder.postalCode);
    assert.equal(state.order.address, stagingOrder.shippingAddress);
    assert.ok(stagingOrder.shippingName);
    assert.doesNotMatch(stagingOrder.shippingName, /\d{8}|@/);
    assert.equal(state.order.contact, stagingOrder.shippingName);
    assert.equal(state.order.po, deliveryExample.po);
    assert.equal(state.order.status, "order_confirmed");
    assert.ok(state.order.bcNumber);
    assert.deepEqual(state.order.items, [
      ...deliveryPanelLines.map(row => [row.ProductMasterId, row.lengthMm, row.quantity]),
      [deliveryExample.accessory.id, null, 1],
    ]);
    assert.equal(state.slot.shift, deliveryExample.shift);
    assert.equal(state.slot.yardId, deliveryExample.yardId);
    assert.equal(state.lane, deliveryExample.laneCode);
    assert.ok(state.sourceIds.every(id => id === state.orderId));
    assert.deepEqual(state.lengths, deliveryPanelLines.map(row => row.lengthMm).reverse());
    assert.equal(state.pieces, deliveryPanelLines.reduce((sum, row) => sum + row.quantity, 0));
    assert.equal(state.pieces, state.packingPieces);
    assert.equal(new Set(state.bundleCodes).size, 2);
    assert.equal(state.scanned, "STOCK_OUT");
    assert.equal(state.unused, "INVALID");
    assert.equal(state.returned, deliveryPanelLines[0].quantity);
    assert.equal(state.remaining, state.returned);
    assert.deepEqual(state.movements, [["OUT", deliveryPanelLines[1].quantity], ["IN", deliveryPanelLines[1].quantity]]);
    assert.deepEqual(state.claims.map(([, ...fields]) => fields), [
      ["REJECTED", "CRACK_BROKEN_PANEL", 3], ["APPROVED", "SHORT_DELIVERY", deliveryPanelLines[0].quantity],
    ]);
    assert.deepEqual(state.complaints.sort(), state.claims.map(([id, status]) => [id, state.orderId, status]).sort());
    assert.equal(state.freeUseState, null);
    console.log("PASS one new order, released plan, both lists, shared QR, stock movements and returned SO quantity across Web and Mobile");
    console.log("PASS linked damage and short delivery claims reached the complaint report for the dispatched order");

    const short = catalog.find(chapter => chapter.id === "stock-short-quantity");
    const monitor = catalog.find(chapter => chapter.id === short.next);
    assert.equal(monitor.id, "planning-shortfall-monitor");
    const shortfallState = () => run(async () => {
      const { api } = await import("/js/api.js");
      const { delivery } = await import("/js/tour/order-to-delivery-setup.js");
      const { orderId, planId, adjustableCode, so } = delivery;
      const bundle = await api.stock.lookupBundle(adjustableCode);
      const plan = await api.productionPlannings.get(planId);
      const { records } = await api.stock.inventoryMovements({ itemId: bundle.Item.id, search: plan.code });
      return {
        orderId, planId, adjustableCode, so, status: bundle.status, pieces: bundle.piecesCount,
        movements: records.map(row => [row.movementType, row.qty, row.quantityChange?.returnedPcs]),
      };
    });
    await page.setViewport(440, 900);
    await page.gotoUrl(new URL(`mobile/?scenario=${short.id}`, base).href);
    assert.equal(await page.evaluate(walk(stepsFor(short), useNext)), "complete");
    const scannedShort = await shortfallState();
    assert.ok(scannedShort.so);
    assert.equal(scannedShort.status, "IN_STOCK");
    assert.equal(scannedShort.pieces, 2);
    assert.deepEqual(scannedShort.movements, [["IN", 2, 1]]);
    await page.setViewport(1440, 900);
    await Promise.all([
      page.waitFor(`new URLSearchParams(location.search).get("scenario") === ${JSON.stringify(monitor.id)}`),
      page.click("[data-tour-next]"),
    ]);
    assert.equal(await page.evaluate(walk(stepsFor(monitor), useNext)), "complete");
    assert.deepEqual(await shortfallState(), scannedShort);
    const returned = await run(async () => {
      const { api } = await import("/js/api.js");
      const { delivery } = await import("/js/tour/order-to-delivery-setup.js");
      const { data } = await api.salesOrderPlanningMonitors.lines(delivery.orderId);
      return data.flatMap(line => line.allocations.filter(row => row.returnedPcs > 0).map(row => ({
        planId: row.planningId, returned: row.returnedPcs, remaining: line.qtyRemainingToPlan,
      })));
    });
    assert.deepEqual(returned, [{ planId: scannedShort.planId, returned: 1, remaining: 1 }]);
    console.log("PASS chained 1.18 → 1.23 carries the same order, plan and short bundle to the Monitor without a second stock scan");

    if (auto) {
      await page.gotoUrl(new URL("#/journeys", base).href);
      const probe = await run(async () => {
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
  } finally { await page.close(); }
  process.exit(0);
}

for (const c of journeys.flatMap((j) => j.chapters).filter((c) => c.steps?.length && (!only.length || only.includes(c.id) || only.includes(c.no)))) {
  const mobile = c.app === "Mobile" ? ["--mobile", "--width=440"] : [];
  const out = execFileSync("node", ["scripts/smoke.mjs", c.steps[0].route ?? "/", "--login=none", ...mobile, `--query=scenario=${c.id}`, `--eval=${auto ? autoWalk : walk(stepsFor(c), useNext)}`], { cwd: new URL("..", import.meta.url), encoding: "utf8", timeout: 180000 });
  const result = JSON.parse(out.slice(out.indexOf("{"))).custom;
  if (result === "complete") console.log(`PASS ${c.no} ${c.title}${auto ? " (Auto)" : useNext ? " (Next)" : ""}`); else failures.push(`${c.no} ${c.id}: ${result}`);
}
if (failures.length) { console.error(`FAIL\n${failures.join("\n")}`); process.exit(1); }
