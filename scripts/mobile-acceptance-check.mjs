// SYNC-01.4 / SYNC-01.5 / SYNC-03.4 / SYNC-04.4 / SYNC-04.5 / SYNC-08.4 / SYNC-08.5 / SYNC-08.6 acceptance from the
// handoff in docs/plan/progress.md, plus handoff steps 1 and 8 (compact scanned rows, plan detail).
// One Chrome profile, several mobile accounts. Steps labelled UI run through the mobile screens;
// the mock API is only used to locate candidate bundles and cross-check stored results.
// Run with the HTTP server on port 5500:
//   JG_BASE_URL=http://127.0.0.1:5500/ node scripts/mobile-acceptance-check.mjs
import assert from "node:assert/strict";
import { launch, sleep } from "./cdp.mjs";

const BASE = process.env.JG_BASE_URL ?? "http://127.0.0.1:5500/";
const page = await launch({ width: 390, height: 844, base: BASE });
const mobile = (hash) => `${BASE}mobile/#${hash}`;
const fmt = (n) => Number(n).toLocaleString("en-US");
await page.gotoUrl(mobile("/login"));

async function roleId(name) {
  return page.evaluate(`(async () => {
    const { api } = await import("/../js/api.js");
    const roles = await api.auth.roles();
    return roles.find(r => r.name === ${JSON.stringify(name)})?.id ?? null;
  })()`);
}
async function signInAs(name) {
  const id = await roleId(name);
  assert.ok(id, `role ${name} exists`);
  await page.gotoUrl(mobile(`/login?role=${encodeURIComponent(id)}`));
  await page.waitFor('document.body.innerText.includes("Hi,")', 15000);
  return page.evaluate(`(async () => (await import("./data.js")).session.user?.id ?? null)()`);
}
const inPage = (fn) => page.evaluate(`(async () => { ${fn} })()`);
const hashNow = () => page.evaluate("location.hash");

// ------------------------------------------------- route guards (INV-06, SYNC-01.4, SYNC-08.4)
// Signed out: a deep link to Planning lands on Login.
await page.gotoUrl(mobile("/planning"));
await page.waitFor('location.hash.includes("/login")', 15000);
console.log(`PASS guard signed-out: #/planning -> ${await hashNow()}`);

// Production Team (staging role) has stock_in only — no inventory.qr_batch.read.
await signInAs("Production Team");
await page.gotoUrl(mobile("/planning"));
await page.waitFor('document.body.innerText.includes("Hi,")', 15000);
assert.equal(await hashNow(), "#/home", "no-read user must be redirected out of #/planning");
const prodTeamTabs = await page.evaluate(`[...document.querySelectorAll('nav[aria-label="Tabs"] a')].map(a => a.textContent.trim())`);
assert.ok(!prodTeamTabs.includes("Planning"), `Production Team tabs must hide Planning, got ${prodTeamTabs}`);
const planIdForGuard = await inPage(`
  const { bundles } = await import("/../js/mock/stock.js");
  return bundles.find(b => b.ProductionPlanning?.id)?.ProductionPlanning.id ?? null;
`);
assert.ok(planIdForGuard, "a web plan id exists for the deep-link probe");
await page.gotoUrl(mobile(`/planning/${planIdForGuard}`));
await page.waitFor('document.body.innerText.includes("Hi,")', 15000);
assert.equal(await hashNow(), "#/home", "no-read user must be redirected out of plan detail");
// ...but Stock History stays reachable with stock_in (permAny) and its Home link is shown.
await page.gotoUrl(mobile("/stock-history"));
await page.waitForSelector("[data-history]", 15000);
assert.equal(await hashNow(), "#/stock-history", "stock_in alone satisfies the Stock History route guard");
console.log("PASS guard no-read: Production Team redirected from Planning list + detail, Stock History kept via stock_in");

// Mock only: shrink the Admin session to read-only (qr_batch.read, no print, no stock movement)
// to prove the detail opens without Print and Stock History requires stock_in/stock_out.
await signInAs("Admin");
await page.evaluate(`(() => {
  const key = "jg-mobile-user-staging";
  const user = JSON.parse(localStorage.getItem(key));
  user.permissions = ["inventory.qr_batch.read"];
  localStorage.setItem(key, JSON.stringify(user));
})()`);
await page.gotoUrl(mobile(`/planning/${planIdForGuard}`));
await page.waitForSelector("[data-qr-list]", 15000);
const readOnly = await page.evaluate(`({
  print: Boolean(document.querySelector("[data-print]")),
  niimbot: Boolean(document.querySelector("[data-niimbot]")),
  download: Boolean(document.querySelector("[data-download]")),
})`);
assert.deepEqual(readOnly, { print: false, niimbot: false, download: false },
  `read-only user opens the plan without Print/Niimbot/Download: ${JSON.stringify(readOnly)}`);
await page.gotoUrl(mobile("/planning/new"));
await page.waitForSelector('[data-tour^="mobile-plan-"]', 15000);
assert.equal(await hashNow(), "#/planning", "read-only user: old #/planning/new goes to Planning");
await page.gotoUrl(mobile("/home"));
await page.waitFor('document.body.innerText.includes("Hi,")', 15000);
const homeNoStock = await page.evaluate(`({
  historyLink: Boolean(document.querySelector('[data-tour="mobile-stock-history"]')),
  tabs: [...document.querySelectorAll('nav[aria-label="Tabs"] a')].map(a => a.textContent.trim()),
})`);
assert.equal(homeNoStock.historyLink, false, "no stock permission: Home must not link to Stock History");
assert.ok(homeNoStock.tabs.includes("Planning"), "read-only user still gets the Planning tab");
await page.gotoUrl(mobile("/stock-history"));
await page.waitFor('document.body.innerText.includes("Hi,")', 15000);
assert.equal(await hashNow(), "#/home", "no stock permission: #/stock-history redirects Home");
console.log("PASS guard read-only: plan detail opens without Print, #/planning/new -> Planning, Stock History denied");

// --------------------------------------------------------------- SYNC-01.4
for (const name of ["Admin", "Loading Team"]) {
  await signInAs(name);
  await page.gotoUrl(mobile("/planning"));
  await page.waitForSelector('[data-tour^="mobile-plan-"]', 15000);
  const view = await page.evaluate(`({
    createButton: [...document.querySelectorAll("button, a")].some(el => /create production plan/i.test(el.textContent)),
    cards: document.querySelectorAll('[data-tour^="mobile-plan-"]').length,
  })`);
  assert.equal(view.createButton, false, `${name}: mobile Planning must not show Create Production Plan`);
  assert.ok(view.cards > 0, `${name}: web plans listed in mobile Planning`);
  await page.gotoUrl(mobile("/planning/new"));
  await page.waitFor('document.body.innerText.includes("Production Planning") || document.body.innerText.includes("Hi,")', 15000);
  const hash = await hashNow();
  assert.notEqual(hash, "#/planning/new", `${name}: old #/planning/new must redirect, got ${hash}`);
  console.log(`PASS SYNC-01.4 ${name}: no create button, ${view.cards} web plans, #/planning/new -> ${hash}`);
}

// ------------------------------------------------- SYNC-01.5 (Planning date, yard and shift filters)
await signInAs("Admin");
await page.gotoUrl(mobile("/planning"));
await page.waitForSelector('[data-tour^="mobile-plan-"]', 15000);
await page.select('[data-filter="dueDate"]', "2026-12-31");
await page.waitFor('document.querySelector("[data-count]")?.textContent.includes("1 plan")', 15000);
await page.select('[data-filter="yard"]', "M2");
await page.waitFor('document.querySelector("[data-count]")?.textContent === "1 plan · 20 bundles"', 15000);
const filteredPlans = await page.evaluate(`({
  cards: [...document.querySelectorAll('[data-tour^="mobile-plan-"]:not([data-tour="mobile-plan-search"])')].map(card => card.textContent.trim().slice(0, 16)),
  count: document.querySelector("[data-count]")?.textContent,
})`);
assert.equal(filteredPlans.cards.length, 1, `Date 31/12/2026 + Yard M2 lists one plan: ${JSON.stringify(filteredPlans)}`);
assert.ok(filteredPlans.cards[0].startsWith("PP-20261230-010"), `filtered plan is PP-20261230-010: ${filteredPlans.cards[0]}`);
await page.select('[data-filter="shift"]', "DAY");
await page.waitFor('document.querySelector("[data-count]")?.textContent.startsWith("0 plan")', 15000);
const emptyPlanning = await page.evaluate(`document.querySelector("[data-list]")?.innerText ?? ""`);
assert.match(emptyPlanning, /No production plans found/, `empty result explains itself: ${emptyPlanning.slice(0, 120)}`);
assert.ok(await page.exists("[data-clear-filters]"), "empty Planning offers Clear filters");
await page.click("[data-clear-filters]");
await page.waitForSelector('[data-tour^="mobile-plan-"]', 15000);
console.log("PASS SYNC-01.5 (UI): Date 2026-12-31 + Yard M2 -> PP-20261230-010; Shift Day -> 0 with Clear filters");

// ------------------------------ handoff step 1: 37 scanned bundles as numbered compact rows and a running total
const plan37Id = await inPage(`
  const { plannings } = await import("/../js/mock/production-plannings.js");
  return plannings.find(p => p.code === "PP-20261218-008")?.id ?? null;
`);
assert.ok(plan37Id, "PP-20261218-008 exists for the compact scanner list check");
const seeded = await inPage(`
  const data = await import("./data.js");
  const { bundles } = await import("/../js/mock/stock.js");
  const codes = bundles.filter(b => b.ProductionPlanning?.id === ${JSON.stringify(plan37Id)}).map(b => b.bundleCode);
  const rows = [];
  for (const code of codes) { const row = await data.findBundle(code); if (row) rows.push(row); }
  localStorage.setItem("jg-mobile-draft-staging-stock-in", JSON.stringify(rows));
  return { count: rows.length, pcs: rows.reduce((sum, b) => sum + b.piecesCount, 0) };
`);
await page.gotoUrl(mobile("/stock-in"));
await page.waitForSelector("[data-bundle-row]", 15000);
const scannedList = await page.evaluate(`({
  rows: document.querySelectorAll("[data-bundle-row]").length,
  cards: document.querySelectorAll("article.mb-2").length,
  total: [...document.querySelector("[data-scan-total]").children].map(el => el.innerText).join(" · "),
  pill: document.querySelector("[data-header-pill]")?.innerText ?? "",
  numbers: [...document.querySelectorAll("[data-bundle-row]")].slice(0, 2).map(row => row.querySelector("span")?.textContent.trim()),
  tallest: Math.max(...[...document.querySelectorAll("[data-bundle-row]")].map(row => Math.round(row.getBoundingClientRect().height))),
})`);
assert.equal(scannedList.rows, 37, `37 scanned bundles render as rows: ${JSON.stringify(scannedList)}`);
assert.equal(scannedList.cards, 0, "scanned bundles no longer use tall cards");
assert.equal(scannedList.total, `37 bundles · ${fmt(seeded.pcs)} pcs`, `running total equals piecesCount sum: ${scannedList.total}`);
assert.equal(scannedList.pill, "37 / 100 scanned", `scan header counts against the 100 limit: ${scannedList.pill}`);
assert.deepEqual(scannedList.numbers, ["37", "36"], `newest bundle is numbered first: ${scannedList.numbers}`);
assert.ok(scannedList.tallest <= 96, `scan rows stay compact (tallest ${scannedList.tallest}px)`);
await inPage(`localStorage.removeItem("jg-mobile-draft-staging-stock-in"); return true;`);
console.log(`PASS handoff step 1: 37 rows, newest first, ${scannedList.total}, pill ${scannedList.pill}`);

// ------------------------------------------------- SYNC-08.4 (Admin moves stock, qty adjusted at scan)
await signInAs("Admin");
const adminId = await page.evaluate(`(async () => (await import("./data.js")).session.user.id)`);

// Pick, from live mock data: one editable plan bundle (Stock In with quantity edit),
// one IN_STOCK bundle (Stock Out), one more Stock In bundle for the second account.
const probes = await inPage(`
  const { bundles, items } = await import("/../js/mock/stock.js");
  const data = await import("./data.js");
  const editable = [];
  for (const b of bundles.filter(b => b.status === "QR_GENERATED" && b.bcProdOrderNo && !b.validationLocked && b.piecesCount >= 4)) {
    const found = await data.findBundle(b.bundleCode);
    if (found?.canChangeQuantity) editable.push(b);
    if (editable.length >= 2) break;
  }
  const pickIn = editable[0];
  const pickSecond = editable[1] ?? bundles.find(b => b.status === "QR_GENERATED" && b.bcProdOrderNo && !b.validationLocked && b.id !== pickIn?.id);
  const pickOut = bundles.find(b => b.status === "IN_STOCK" && items.find(i => i.id === b.Item?.id && i.stockPcs >= b.piecesCount));
  const describe = b => b ? { code: b.bundleCode, pcs: b.piecesCount, planId: b.ProductionPlanning?.id ?? null,
    planCode: b.ProductionPlanning?.code ?? null,
    panel: items.find(i => i.id === b.Item?.id)?.ProductMaster?.name, len: items.find(i => i.id === b.Item?.id)?.lengthMm } : null;
  return { inB: describe(pickIn), secondB: describe(pickSecond), outB: describe(pickOut) };
`);
assert.ok(probes.inB?.code && probes.outB?.code && probes.secondB?.code, `seed bundles: ${JSON.stringify(probes)}`);
assert.ok(probes.inB.planId, "Stock In probe belongs to a web plan");
const editedQty = probes.inB.pcs - 1;
assert.ok(editedQty >= 1, "edited quantity stays positive");

// SYNC-03.4 (UI): open that web plan's card in mobile Planning, press Print, inspect the sheet
// handed to the browser print iframe (code, QR image, pcs), then Stock In the same bundle.
await page.gotoUrl(mobile("/planning"));
await page.waitForSelector('[data-tour^="mobile-plan-"]', 15000);
const cardId = await page.evaluate(`(() => {
  const card = [...document.querySelectorAll('[data-tour^="mobile-plan-"]')]
    .find(a => (a.getAttribute("href") ?? "").endsWith(${JSON.stringify(probes.inB.planId)}));
  return card ? card.dataset.tour.replace("mobile-plan-", "") : null;
})()`);
assert.ok(cardId, `Planning card for plan ${probes.inB.planId} is listed`);
await page.click(`[data-tour="mobile-plan-${cardId}"]`);
await page.waitForSelector("[data-qr-list] [data-qr]", 15000);
const detailBundle = await page.evaluate(`(() => {
  const card = [...document.querySelectorAll("[data-qr-list] article")]
    .find(a => a.querySelector("[data-qr]")?.dataset.qr === ${JSON.stringify(probes.inB.code)});
  if (card?.closest("[data-lane-group]").hidden) card.closest("[data-lane-group]").previousElementSibling.click();
  return card ? { text: card.innerText } : null;
})()`);
assert.ok(detailBundle, `plan detail (UI) lists bundle ${probes.inB.code}`);
assert.match(detailBundle.text, new RegExp(`${fmt(probes.inB.pcs)} PCS`), `detail shows planned pcs: ${detailBundle.text}`);
// Handoff step 8: summary, lane table and NIIMBOT as the primary action (Penpot 07, D1 revised 2026-12-12).
const planChrome = await page.evaluate(`({
  lanes: document.querySelectorAll("[data-lane]").length,
  niimbot: document.querySelector("[data-niimbot]")?.innerText ?? "",
  more: [...document.querySelectorAll("summary")].some(s => s.textContent.includes("More details")),
  progress: [...document.querySelectorAll("[data-progress]")].map(p => p.parentElement.firstElementChild.textContent),
})`);
assert.ok(planChrome.lanes > 0, `plan detail lists its lanes: ${JSON.stringify(planChrome)}`);
assert.match(planChrome.niimbot, /^Print to NIIMBOT · \d+ labels$/, `NIIMBOT is the primary action: ${planChrome.niimbot}`);
assert.ok(planChrome.more, "Business Central fields sit behind More details");
assert.deepEqual(planChrome.progress, ["Stock In"], "mobile plan detail shows only Stock In progress");
assert.equal(await page.evaluate('document.querySelector("[data-back] svg").childElementCount > 0'), true, "Back icon is visible");
await page.click("[data-toggle-select]");
await page.fill("[data-from]", "1");
await page.fill("[data-to]", "1");
await page.click("[data-apply]");
assert.equal(await page.evaluate('document.querySelectorAll("[data-select][aria-checked=true]").length'), 1, "range selects one QR, not a lane");
assert.equal(await page.evaluate('document.querySelector("[data-to]").value'), "1", "range remains visible");
await page.click("[data-toggle-select]");
await page.click("[data-print]");
await page.waitForSelector('iframe[title="Bundle QR print sheet"]', 15000);
const sheet = await page.evaluate(`document.querySelector('iframe[title="Bundle QR print sheet"]')?.srcdoc ?? ""`);
assert.ok(sheet.includes(probes.inB.code), `print sheet contains bundle code ${probes.inB.code}`);
assert.ok(sheet.includes("<svg") && sheet.includes("Bundle QR code"), "print sheet contains the QR image");
assert.ok(sheet.includes(`${probes.inB.pcs} PCS`), `print sheet shows ${probes.inB.pcs} PCS`);
console.log(`PASS SYNC-03.4 (UI): opened plan card, pressed Print, sheet has ${probes.inB.code} + QR image + ${probes.inB.pcs} PCS`);

// Scan through the scanner UI (manual entry) and stay on the scanned list.
async function scanToList(flow, code) {
  await page.gotoUrl(mobile(flow === "in" ? "/stock-in" : "/stock-out"));
  await page.waitForSelector("#manual", 15000);
  assert.equal(await page.evaluate(`(() => {
    const rect = selector => document.querySelector(selector).getBoundingClientRect();
    const screen = document.querySelector("#screen");
    return rect(".camera").height === 196 && rect("#manual").top === rect("[data-manual] button").top
      && screen.scrollWidth === screen.clientWidth;
  })()`), true, "Penpot scanner at 390px keeps the manual input and Add on one row");
  await page.fill("#manual", code);
  await page.click("[data-manual] button");
  await page.waitForSelector('[role="alertdialog"] button', 15000);
  const text = await page.evaluate(`document.querySelector('[role="alertdialog"]')?.innerText ?? ""`);
  await page.click('[role="alertdialog"] [data-tour="mobile-alert-0"]');
  await sleep(300);
  return text;
}

// Scan through the scanner UI (manual entry); optionally adjust the packed quantity at review.
async function scanOnce(flow, code, edit = null) {
  await page.gotoUrl(mobile(flow === "in" ? "/stock-in" : "/stock-out"));
  await page.waitForSelector("#manual", 15000);
  await page.fill("#manual", code);
  await page.click("[data-manual] button");
  await page.waitForSelector('[role="alertdialog"] button', 15000);
  await page.click('[role="alertdialog"] [data-tour="mobile-alert-0"]');
  await sleep(300);
  await page.click("[data-next] button");
  await page.waitForSelector("[data-confirm] button", 15000);
  if (edit) {
    await page.click('[data-tour="stock-change-quantity"]');
    await page.waitForSelector('[data-tour="stock-actual-pcs"]', 15000);
    await page.fill('[data-tour="stock-actual-pcs"]', edit.piecesCount);
    assert.equal(await page.evaluate('document.querySelector("[data-confirm] button").disabled'), true, "changed quantity needs a reason");
    await page.fill('[data-tour="stock-quantity-reason"]', edit.reason);
    await sleep(300);
  }
  await page.click("[data-confirm] button");
  await page.waitForSelector('[data-tour="mobile-receipt-done"]', 15000);
  const receipt = await page.evaluate(`document.querySelector("#frame")?.innerText ?? document.body.innerText`);
  await page.click("[data-done]");
  await sleep(300);
  return receipt;
}
const inReceipt = await scanOnce("in", probes.inB.code, { piecesCount: editedQty, reason: "mobile acceptance qty check" });
assert.match(inReceipt, /Completed/, `Stock In receipt: ${inReceipt.slice(0, 400)}`);
console.log(`PASS SYNC-03.4 (UI): bundle ${probes.inB.code} from the print sheet accepted by Stock In (qty adjusted ${probes.inB.pcs} -> ${editedQty})`);
const outReceipt = await scanOnce("out", probes.outB.code);
assert.match(outReceipt, /Completed/, `Stock Out receipt: ${outReceipt.slice(0, 400)}`);
console.log(`PASS Stock Out receipt for ${probes.outB.code}`);

// a failed scan (already stocked-in bundle again) must not add a history row
const before = await page.evaluate(`(async () => (await import("./data.js")).listStockHistory((await import("./data.js")).session.user).then(r => r.length))()`);
await page.gotoUrl(mobile("/stock-in"));
await page.waitForSelector("#manual", 15000);
await page.fill("#manual", probes.inB.code);
await page.click("[data-manual] button");
await page.waitForSelector('[role="alertdialog"]', 15000);
await page.click('[role="alertdialog"] [data-tour="mobile-alert-0"]');
await page.gotoUrl(mobile("/stock-history"));
await page.waitForSelector("[data-history-entry]", 15000);
const adminHistory = await page.evaluate(`(async () => (await import("./data.js")).listStockHistory((await import("./data.js")).session.user))()`);
assert.equal(adminHistory.length, before, "failed/duplicate scan adds no history row");
const inRow = adminHistory.find(r => r.bundleCode === probes.inB.code);
const outRow = adminHistory.find(r => r.bundleCode === probes.outB.code);
assert.ok(inRow && outRow, `Admin history rows: ${JSON.stringify(adminHistory.slice(0, 3))}`);
assert.equal(inRow.type, "Stock In"); assert.equal(inRow.qty, editedQty, "history qty is the adjusted quantity actually recorded");
assert.ok(inRow.qty !== probes.inB.pcs, "adjusted qty differs from planned pcs");
assert.equal(inRow.panelDescription, probes.inB.panel); assert.equal(inRow.lengthMm, probes.inB.len);
assert.ok(!Number.isNaN(Date.parse(inRow.createdAt)), `history createdAt parses: ${inRow.createdAt}`);
assert.equal(outRow.type, "Stock Out"); assert.equal(outRow.qty, probes.outB.pcs);
// the history screen itself shows qty, description, length and date/time
const historyUiText = await page.evaluate(`document.querySelector("#frame")?.innerText ?? document.body.innerText`);
assert.ok(historyUiText.includes(`${fmt(editedQty)} pcs`), "Stock History UI shows the adjusted qty");
assert.ok(historyUiText.includes(probes.inB.panel), "Stock History UI shows the panel description");
assert.ok(historyUiText.includes(`${fmt(inRow.lengthMm)} mm`), "Stock History UI shows the length in mm");
assert.ok(/\b\d{1,2}:\d{2}:\d{2}\s?[AP]M\b/i.test(historyUiText), "Stock History UI shows the transaction time");
assert.ok(historyUiText.includes(String(new Date(inRow.createdAt).getFullYear())), "Stock History UI shows the transaction date");
console.log(`PASS SYNC-08.4 (UI) Admin history: IN ${inRow.qty} pcs adjusted (${inRow.panelDescription}, ${inRow.lengthMm} mm, ${inRow.createdAt}), OUT ${outRow.qty} pcs`);
await page.screenshot("/tmp/mobile-stock-history-admin.png").catch(() => {});

// reload keeps the rows and the adjusted quantity (persisted shared movements)
await page.reload();
await page.gotoUrl(mobile("/stock-history"));
await page.waitForSelector("[data-history-entry]", 15000);
const afterReload = await page.evaluate(`(async () => (await import("./data.js")).listStockHistory((await import("./data.js")).session.user))()`);
assert.ok(afterReload.find(r => r.bundleCode === probes.inB.code && r.qty === editedQty), "adjusted Stock In row survives reload");
assert.ok(afterReload.find(r => r.bundleCode === probes.outB.code && r.qty === probes.outB.pcs), "Stock Out row survives reload");
console.log("PASS SYNC-08.4 history survives reload with recorded quantities");

// SYNC-08.6 Home: Recent activity shows the last own transactions and matches Stock History row 0.
await page.gotoUrl(mobile("/home"));
await page.waitForSelector("[data-activity-entry]", 15000);
const homeActivity = await page.evaluate(`({
  entries: [...document.querySelectorAll("[data-activity-entry]")].map(entry => entry.innerText),
  link: Boolean(document.querySelector('[data-tour="mobile-stock-history"]')),
  tiles: [...document.querySelectorAll('a[href="#/stock-in"], a[href="#/stock-out"]')].length,
})`);
assert.equal(homeActivity.link, true, "Home links to Stock History");
assert.ok(homeActivity.entries.length >= 1 && homeActivity.entries.length <= 3, `Recent activity keeps the last 3: ${homeActivity.entries.length}`);
const newest = afterReload[0];
assert.ok(homeActivity.entries[0].includes(newest.type) && homeActivity.entries[0].includes(fmt(newest.qty))
  && homeActivity.entries[0].includes(newest.panelDescription),
  `Home entry matches Stock History row 0: ${newest.type} ${newest.qty} pcs ${newest.panelDescription} vs ${homeActivity.entries[0]}`);
console.log(`PASS SYNC-08.6 (UI): Home lists ${homeActivity.entries.length} recent entries, first = ${newest.type} ${newest.qty} pcs`);

// SYNC-08.5: a movement dated yesterday is hidden under Today and shown under Yesterday and Last 7 days.
await inPage(`
  const { inventoryMovements } = await import("/../js/mock/stock.js");
  const data = await import("./data.js");
  const row = inventoryMovements.find(r => String(r.CreatedByAccount?.id) === String(data.session.user.id) && r.BundleId && r.movementType === "IN");
  inventoryMovements.push({ ...row, id: row.id + "-acceptance-yesterday", createdAt: new Date(Date.now() - 86400000).toISOString() });
  return true;
`);
const historyEntries = () => page.evaluate(`document.querySelectorAll("[data-history-entry]").length`);
await page.gotoUrl(mobile("/stock-history"));
await page.waitForSelector("[data-history-entry]", 15000);
await sleep(700);
assert.equal(await historyEntries(), afterReload.length, "Today hides the movement from yesterday");
await page.click('[data-range="yesterday"]');
await page.waitFor('location.hash.includes("range=yesterday")', 15000);
await sleep(700);
assert.equal(await historyEntries(), 1, "Yesterday shows only the movement from yesterday");
const yesterdaySummary = await page.evaluate(`[...document.querySelector("[data-history-summary]").children].map(el => el.innerText).join(" · ")`);
assert.match(yesterdaySummary, /1 transaction · Stock In \d+ pcs · Stock Out \d+ pcs/, `date summary counts: ${yesterdaySummary}`);
await page.click('[data-range="week"]');
await page.waitFor('location.hash.includes("range=week")', 15000);
await sleep(700);
assert.equal(await historyEntries(), afterReload.length + 1, "Last 7 days shows today and yesterday");
console.log("PASS SYNC-08.5 (UI): Today hides yesterday's movement; Yesterday and Last 7 days show it with a summary");

// second account in the same profile: sees none of Admin's rows, then records its own
await signInAs("Loading Team");
const otherId = await page.evaluate(`(async () => (await import("./data.js")).session.user.id)()`);
assert.notEqual(otherId, adminId);
await page.gotoUrl(mobile("/stock-history"));
await page.waitForSelector("[data-history]", 15000);
await sleep(800);
const otherBefore = await page.evaluate(`(async () => (await import("./data.js")).listStockHistory((await import("./data.js")).session.user))()`);
assert.ok(!otherBefore.some(r => r.bundleCode === probes.inB.code || r.bundleCode === probes.outB.code),
  "second worker must not see the first worker's transactions");
const secondReceipt = await scanOnce("in", probes.secondB.code);
assert.match(secondReceipt, /Completed/, `second account Stock In receipt: ${secondReceipt.slice(0, 400)}`);
await page.gotoUrl(mobile("/stock-history"));
await page.waitForSelector("[data-history-entry]", 15000);
const otherHistory = await page.evaluate(`(async () => (await import("./data.js")).listStockHistory((await import("./data.js")).session.user))()`);
const ownRow = otherHistory.find(r => r.bundleCode === probes.secondB.code);
assert.ok(ownRow && ownRow.qty === probes.secondB.pcs, `second account sees its own recorded row: ${JSON.stringify(ownRow)}`);
assert.ok(!otherHistory.some(r => r.bundleCode === probes.inB.code || r.bundleCode === probes.outB.code),
  "second account history still excludes Admin's transactions after its own scan");
console.log(`PASS SYNC-08.4 second account (UI): own Stock In ${probes.secondB.code} recorded, Admin rows invisible`);
await page.screenshot("/tmp/mobile-stock-history-second.png").catch(() => {});

// back at Admin: still only Admin's rows
await signInAs("Admin");
const backHistory = await page.evaluate(`(async () => (await import("./data.js")).listStockHistory((await import("./data.js")).session.user))()`);
assert.ok(backHistory.some(r => r.bundleCode === probes.inB.code && r.qty === editedQty), "Admin rows return with Admin session");
assert.ok(!backHistory.some(r => r.bundleCode === probes.secondB.code), "Admin must not see the second worker's row");
console.log("PASS SYNC-08.4 per-account isolation holds in both directions");

// ------------------------------ SYNC-04.5: a bundle in a Stock In draft is adjusted only after it is received
const adjustPicks = await inPage(`
  const { bundles } = await import("/../js/mock/stock.js");
  const data = await import("./data.js");
  const used = new Set(${JSON.stringify([probes.inB.code, probes.outB.code, probes.secondB.code])});
  const rows = [];
  for (const b of bundles.filter(b => b.status === "QR_GENERATED" && b.bcProdOrderNo && !b.validationLocked && !used.has(b.bundleCode))) {
    const found = await data.findBundle(b.bundleCode);
    if (found?.canChangeQuantity) rows.push({ code: b.bundleCode, pcs: b.piecesCount });
    if (rows.length >= 2) break;
  }
  return rows;
`);
assert.equal(adjustPicks.length, 2, `two scannable plan bundles for the adjust flow: ${JSON.stringify(adjustPicks)}`);
const firstScan = await scanToList("in", adjustPicks[0].code);
assert.match(firstScan, /Success|added successfully/i, `scan 1 for adjust: ${firstScan}`);
await scanToList("in", adjustPicks[1].code);
assert.equal(await page.evaluate(`document.querySelectorAll("[data-bundle-row]").length`), 2, "two bundles scanned for Stock In");
// Owner decision 2026-12-28: no Adjust shortcut in the scanner; remove the bundle, then start from Adjustment.
assert.equal(await page.count("[data-adjust]"), 0, "Stock In list has no Adjust shortcut");
await page.click(`[data-remove="${adjustPicks[0].code}"]`);
await page.waitForSelector('[data-tour="mobile-alert-1"]', 15000);
await page.click('[data-tour="mobile-alert-1"]');
await page.waitFor('!document.querySelector("[role=alertdialog]")', 15000);
// Owner decision 2026-12-30: Adjustment accepts In Stock only. The removed QR Generated bundle is rejected at the
// Adjustment scan, goes back to the Stock In list, and is adjusted after it is received.
await page.gotoUrl(mobile("/adjustment/scan"));
await page.waitForSelector("#manual", 15000);
await page.fill("#manual", adjustPicks[0].code);
await page.click("[data-manual] button");
await page.waitForSelector('[role="alertdialog"]', 15000);
assert.match(await page.text('[role="alertdialog"]'), /This bundle is not in stock yet\. Stock In it first\./, "Adjustment scan rejects a QR Generated bundle");
await page.click('[data-tour="mobile-alert-0"]');
await page.waitFor('!document.querySelector("[role=alertdialog]")', 15000);
assert.equal(await page.count("[data-bundle-row]"), 0, "the QR Generated bundle is not added to Adjustment");
assert.match(await scanToList("in", adjustPicks[0].code), /Success|added successfully/i, "the rejected bundle is scanned for Stock In again");
assert.equal(await page.evaluate(`document.querySelectorAll("[data-bundle-row]").length`), 2, "both bundles are in the Stock In list");
await page.click("[data-next] button");
await page.waitForSelector("[data-confirm] button", 15000);
await page.click("[data-confirm] button");
await page.waitForSelector('[data-tour="mobile-receipt-done"]', 15000);
const adjustReceipt = await page.evaluate(`document.querySelector("#frame").innerText`);
assert.match(adjustReceipt, /Stock in Done/, `receipt before the adjust: ${adjustReceipt.slice(0, 300)}`);
assert.match(adjustReceipt, /Failed\s*0/, `no failed row before the adjust: ${adjustReceipt.slice(0, 300)}`);
await page.click("[data-done]");
await sleep(300);
await page.gotoUrl(mobile("/adjustment/scan"));
await page.waitForSelector("#manual", 15000);
await page.fill("#manual", adjustPicks[0].code);
await page.click("[data-manual] button");
await page.waitForSelector('[data-tour="mobile-alert-0"]', 15000);
await page.click('[data-tour="mobile-alert-0"]');
await page.waitFor('!document.querySelector("[role=alertdialog]")', 15000);
await page.click("[data-next] button");
await page.waitForSelector('[data-tour="mobile-adjustment-add-row-0"]', 15000);
await page.click('[data-tour="mobile-adjustment-add-row-0"]');
await page.waitForSelector('[data-tour="mobile-adjustment-field-0-0-pcs"]', 15000);
await page.fill('[data-tour="mobile-adjustment-field-0-0-pcs"]', adjustPicks[0].pcs - 1);
await page.fill('[data-tour="mobile-adjustment-reason-0"]', "Standalone adjustment acceptance");
await sleep(400);
assert.ok(await page.evaluate(`!document.querySelector('[data-tour="mobile-adjustment-save"] button')?.disabled`), "Save is enabled for the repack");
await page.click('[data-tour="mobile-adjustment-save"] button');
await page.waitForSelector('[role="alertdialog"]', 15000);
await page.clickText('[role="alertdialog"]', "Submit", "button");
await page.waitFor('location.hash === "#/adjustment"', 15000);
console.log(`PASS SYNC-04.5 (UI): ${adjustPicks[0].code} rejected by Adjustment while QR Generated; adjusted after Stock In with the other bundle, no failure`);

// ------------------------------------------------- SYNC-04.4: adjustment result QRs via the mobile UI
// Repacking (same length) and Recutting (shorter, product-valid length) from IN_STOCK sources.
const adjSources = await inPage(`
  const { bundles } = await import("/../js/mock/stock.js");
  const { products } = await import("/../js/mock/products.js");
  const byId = new Map(products.map(p => [p.id, p]));
  const used = new Set(${JSON.stringify([probes.inB.code, probes.outB.code, probes.secondB.code])});
  const picks = bundles
    .filter(b => b.status === "IN_STOCK" && b.piecesCount >= 5 && b.Item?.lengthMm >= 2400 && !used.has(b.bundleCode))
    .slice(0, 6)
    .map(b => {
      const p = byId.get(b.ProductMaster?.id) ?? products.find(x => x.name === b.ProductMaster?.name);
      return { code: b.bundleCode, pcs: b.piecesCount, len: b.Item.lengthMm,
        min: p?.minLengthMm ?? null, max: p?.maxLengthMm ?? null, step: p?.lengthStepMm ?? null };
    });
  const recutLen = [2000, 2400, 1500, 1000].find(n => {
    const s = picks[1];
    return s && n < s.len && n >= (s.min ?? 0) && n <= (s.max ?? Infinity) && n % (s.step ?? 1) === 0;
  }) ?? null;
  return { repack: picks[0] ?? null, recut: picks[1] ?? null, recutLen };
`);
assert.ok(adjSources.repack && adjSources.recut && adjSources.recutLen,
  `IN_STOCK adjustment sources with a valid shorter length: ${JSON.stringify(adjSources)}`);

// Full UI flow: Adjustment scan -> create (add row, fill length/qty/pcs + reason) -> save -> confirm.
async function createAdjustmentViaUi(source, { lengthMm, qty, pcs }, label) {
  await page.gotoUrl(mobile("/adjustment/scan"));
  await page.waitForSelector("#manual", 15000);
  await page.fill("#manual", source.code);
  await page.click("[data-manual] button");
  await page.waitForSelector('[role="alertdialog"]', 15000);
  const scanAlert = await page.evaluate(`document.querySelector('[role="alertdialog"]')?.innerText ?? ""`);
  assert.match(scanAlert, /Success|added successfully/i, `${label}: source scan accepted: ${scanAlert}`);
  await page.click('[role="alertdialog"] [data-tour="mobile-alert-0"]');
  await sleep(300);
  await page.click("[data-next] button");
  await page.waitForSelector('[data-tour="mobile-adjustment-add-row-0"]', 15000);
  await page.click('[data-tour="mobile-adjustment-add-row-0"]');
  await page.waitForSelector('[data-tour="mobile-adjustment-field-0-0-lengthMm"]', 15000);
  await page.fill('[data-tour="mobile-adjustment-field-0-0-lengthMm"]', lengthMm);
  await page.fill('[data-tour="mobile-adjustment-field-0-0-qty"]', qty);
  await page.fill('[data-tour="mobile-adjustment-field-0-0-pcs"]', pcs);
  await page.fill('[data-tour="mobile-adjustment-reason-0"]', `mobile acceptance ${label.toLowerCase()}`);
  await sleep(400);
  const resultFlag = await page.evaluate(`document.querySelector("[data-result-type]")?.innerText ?? ""`);
  assert.equal(resultFlag, label, `${label}: result row shows the ${label} type flag (D3)`);
  const saveEnabled = await page.evaluate(`!document.querySelector('[data-tour="mobile-adjustment-save"] button')?.disabled`);
  assert.ok(saveEnabled, `${label}: Save enabled for length ${lengthMm} x${qty} bundle(s) of ${pcs} pcs from ${source.code}`);
  await page.click('[data-tour="mobile-adjustment-save"] button');
  await page.waitForSelector('[role="alertdialog"]', 15000);
  await page.clickText('[role="alertdialog"]', "Submit", "button");
  await page.waitFor('location.hash === "#/adjustment"', 15000);
  await sleep(800);
  // Locate the new record (mock API read as a locator only), then open it from the list UI.
  const recordId = await inPage(`
    const list = await (await import("./data.js")).listAdjustments({});
    return list.find(a => a.sourceItemCodes?.length && a.groups?.some(g => g.sourceBundles?.some(b => b.bundleCode === ${JSON.stringify(source.code)})))?.id ?? null;
  `);
  assert.ok(recordId, `${label}: new adjustment listed after UI save`);
  await page.waitForSelector(`[data-tour="mobile-adjustment-${recordId}"]`, 15000);
  await page.click(`[data-tour="mobile-adjustment-${recordId}"]`);
  await page.waitForSelector('[data-tour="mobile-adjustment-qr"]', 15000);
  // Print must be available even while the QR preview section is collapsed.
  await page.click("[data-print]");
  await page.waitForSelector('iframe[title="Bundle QR print sheet"]', 15000);
  const printed = await page.evaluate(`[...document.querySelectorAll('iframe[title="Bundle QR print sheet"]')].at(-1).srcdoc`);
  assert.ok(!printed.includes(source.code), `${label}: source QR excluded`);
  await page.click('[data-tour="mobile-adjustment-qr"]');
  await page.waitForSelector('[data-tour="mobile-adjustment-qr-results"] [data-qr]', 15000);
  const shown = await page.evaluate(`[...document.querySelectorAll('[data-tour="mobile-adjustment-qr-results"] [data-qr]')].map(el => ({ code: el.dataset.qr,
    text: el.closest("article")?.innerText ?? "" }))`);
  const detailText = await page.evaluate(`document.querySelector("#frame")?.innerText ?? document.body.innerText`);
  assert.ok(detailText.includes(`${fmt(lengthMm)} mm`), `${label}: detail shows result length ${fmt(lengthMm)} mm`);
  // Cross-check against the stored record (mock API read, not the creation path).
  const stored = await inPage(`
    const a = await (await import("/../js/api/adjustments.js")).adjustments.get(${JSON.stringify(recordId)});
    return a?.generatedBundles?.map(b => ({ code: b.bundleCode, pcs: b.piecesCount })) ?? [];
  `);
  assert.ok(stored.length >= 1, `${label}: stored record has generated bundle(s)`);
  assert.equal(printed.match(/<article>/g)?.length, stored.length, `${label}: one label per result`);
  for (const b of stored) {
    assert.ok(printed.includes(b.code) && printed.includes(b.pcs + " PCS") && printed.includes("Bundle QR code"), `${label}: print result QR and pieces`);
  }
  const match = shown.find(s => stored.some(b => b.code === s.code));
  assert.ok(match, `${label}: Bundle QR Codes (UI) match stored generated bundle(s) ${JSON.stringify(stored)}, got ${JSON.stringify(shown)}`);
  assert.ok(match.text.includes(`${fmt(pcs)} PCS`), `${label}: QR card shows ${fmt(pcs)} PCS: ${match.text}`);
  console.log(`PASS SYNC-04.4 ${label} (UI): ${source.code} -> generated ${match.code} (${fmt(lengthMm)} mm, ${pcs} pcs) shown in Adjustment detail`);
  return { recordId, generatedCode: match.code, sourceCode: source.code };
}

const repack = await createAdjustmentViaUi(adjSources.repack,
  { lengthMm: adjSources.repack.len, qty: 1, pcs: adjSources.repack.pcs - 1 }, "Repacking");
const recut = await createAdjustmentViaUi(adjSources.recut,
  { lengthMm: adjSources.recutLen, qty: 1, pcs: 1 }, "Recutting");

// Generated QRs from both UI flows enter stock; the invalidated source QR is rejected.
for (const [label, result] of [["Repacking", repack], ["Recutting", recut]]) {
  const receipt = await scanOnce("in", result.generatedCode);
  assert.match(receipt, /Completed/, `${label} result QR Stock In receipt: ${receipt.slice(0, 400)}`);
  console.log(`PASS SYNC-04.4 ${label} (UI): generated QR ${result.generatedCode} accepted by Stock In`);
}
await page.gotoUrl(mobile("/stock-in"));
await page.waitForSelector("#manual", 15000);
await page.fill("#manual", repack.sourceCode);
await page.click("[data-manual] button");
await page.waitForSelector('[role="alertdialog"]', 15000);
const alertText = await page.evaluate(`document.querySelector('[role="alertdialog"]')?.innerText ?? ""`);
assert.match(alertText, /INVALID|not found|Error/i, `source QR rejected: ${alertText}`);
console.log(`PASS SYNC-04.4 source QR ${repack.sourceCode} rejected at Stock In (${alertText.split("\n")[0]})`);

console.log("PASS mobile acceptance: route guards, SYNC-01.4, SYNC-01.5, compact scan rows, SYNC-03.4 (UI print+scan), SYNC-08.4 (2 accounts + qty edit + reload), SYNC-08.5, SYNC-08.6, SYNC-04.5 (adjust only after Stock In), SYNC-04.4 (UI repack + recut)");
await page.close();
