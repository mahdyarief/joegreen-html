// Local WP-8 regression checks over the shared CDP driver (no npm dependencies).
// Run a server on 127.0.0.1:5599, then: node scripts/settings-check.mjs
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSummaryText, mapApiLogToUi, mapDetailRows, groupDetailRows } from "../js/pages/settings/bc-integration-logs-logic.js";
import { buildGuidePayload } from "../js/pages/settings/user-guide-form.js";

assert.equal(buildSummaryText({}), "No item-level counts recorded");
assert.equal(buildSummaryText({ totalCount: 4, successCount: 4 }), "4 successful");
assert.equal(buildSummaryText({ totalCount: 4, successCount: 2, failedCount: 1, skippedCount: 1 }), "2 successful, 1 failed, 1 skipped");
assert.deepEqual([mapApiLogToUi({ lastErrorCode: "RESOURCE_SYNC_SUPERSEDED", actions: { canRetry: true } }).status, mapApiLogToUi({ lastErrorCode: "RESOURCE_SYNC_SUPERSEDED", actions: { canRetry: true } }).retryable], ["SKIPPED", false]);
assert.equal(mapDetailRows({ details: { syncLogs: [{ status: "CONFLICT" }] } })[0].status, "PARTIAL_SUCCESS");
{ // Detail groups: problems first, real totals from the run counters, reasons counted within the sample.
  const rows = mapDetailRows({ details: { syncLogs: [{ id: 1, status: "SYNCED" }, { id: 2, status: "SKIPPED", reasonCode: "UNKNOWN_WIRE_TAIL" },
    { id: 3, status: "SKIPPED", reasonCode: "UNKNOWN_PANEL_PREFIX" }, { id: 4, status: "SKIPPED", reasonCode: "UNKNOWN_WIRE_TAIL" }] } });
  const groups = groupDetailRows(rows, { successCount: 136, skippedCount: 1153 });
  assert.deepEqual(groups.map(g => [g.status, g.rows.length, g.total, g.open]), [["SKIPPED", 3, 1153, true], ["SUCCESS", 1, 136, true]]);
  assert.deepEqual(groups[0].reasons, [{ message: "UNKNOWN_WIRE_TAIL", count: 2 }, { message: "UNKNOWN_PANEL_PREFIX", count: 1 }]);
}
const guide = { PdfUpload: { id: "old" }, VisibleToRoles: [{ id: "role" }] };
const slots = { pdf: { removed: false, pending: null }, video: { removed: false, pending: null } };
assert.deepEqual(buildGuidePayload({ title: " Title ", description: " Description ", roleIds: ["role"], slots }, guide), { title: "Title", description: "Description" });
assert.equal(buildGuidePayload({ title: "Title", description: "Description", roleIds: [], slots: { ...slots, pdf: { removed: true } } }, guide).PdfUploadId, null);
assert.equal(buildGuidePayload({ title: "Title", description: "Description", roleIds: [], slots: { ...slots, pdf: { pending: { id: "new" } } } }, guide).PdfUploadId, "new");
console.log("PASS: summary, superseded activity, detail mapping, guide PATCH payload");

if (process.argv.includes("--logic-only")) process.exit(0);
const { launch, sleep } = await import("./cdp.mjs");
const page = await launch({ width: 1440, height: 900, base: process.env.JG_BASE_URL ?? "http://127.0.0.1:5599/" });
const wait = () => sleep(650);
async function go(path) { await page.goto(path); await wait(); }
async function assertCompact(selector) {
  await page.waitForSelector(selector);
  await page.waitFor(`[...document.querySelectorAll(${JSON.stringify(selector)})].every(node =>
    node.getBoundingClientRect().height === 36 && getComputedStyle(node).fontSize === "14px")`, 4000);
}
const lastDialog = '[...document.querySelectorAll("dialog[open]")].at(-1)';
const dialog = async () => (await page.evaluate(`${lastDialog}?.innerText ?? ""`)) ?? "";
async function clickDialog(name) {
  const wanted = JSON.stringify(name);
  await page.waitFor(`(() => { const root = ${lastDialog}; return Boolean(root && [...root.querySelectorAll("button")].some((button) => button.textContent.replace(/\\s+/g, " ").trim() === ${wanted})); })()`);
  await page.evaluate(`(() => { const root = ${lastDialog}; const el = [...root.querySelectorAll("button")].find((button) => button.textContent.replace(/\\s+/g, " ").trim() === ${wanted}); el.click(); })()`);
  await wait();
}
try {
  await page.login("admin@joegreen.test");
  await page.waitForSelector("#notif-list [data-notif-id]");
  await page.click("#notif-trigger");
  const preview = await page.evaluate(`[...document.querySelectorAll("#notif-list [data-notif-id]")].map(link => link.dataset.notifId)`);
  const unread = await page.evaluate(`(async () => (await (await import("/js/api.js")).api.notifications.list({ status: "unread" })).map(n => String(n.id)))()`);
  assert.ok(unread.length > 5);
  assert.deepEqual(preview, unread.slice(0, 5));
  await page.click("#notif-all");
  await page.waitForSelector("[data-notification]");
  assert.equal(await page.evaluate("location.hash"), "#/notifications");
  assert.equal(await page.evaluate('document.querySelector("#notif-trigger").getAttribute("aria-expanded")'), "false");
  assert.equal(await page.evaluate('document.querySelectorAll("[data-notification]").length'), 10);
  await page.waitFor(`document.querySelector("#notif-count").textContent === "${unread.length - 5} unread"`);
  await page.click('[aria-label="Page 2"]');
  await page.waitFor('location.hash === "#/notifications?page=2"');
  await page.goto("/notifications?page=2");
  await page.waitForSelector('[aria-label="Page 2"][aria-current="page"]');
  await page.click('[aria-label="Page 3"]');
  await page.waitFor('document.querySelectorAll("[data-notification]").length === 5');
  await page.click("#notif-trigger");
  await page.click("#notif-all");
  await page.waitFor('location.hash === "#/notifications" && document.querySelector("#notif-dot").classList.contains("hidden")');
  await page.click("#notif-trigger");
  assert.match(await page.evaluate('document.querySelector("#notif-list").textContent'), /No new notifications/);
  await page.click("#notif-all");
  await page.waitFor('document.querySelectorAll("[data-notification]").length === 10 && !document.querySelector("[data-notification] .badge")');
  console.log("PASS: five newest unread notifications, View all, read state, empty preview and pagination");

  for (const report of ["order-trend", "customer-activity", "product-contribution"]) {
    await go(`/reports/${report}`);
    await assertCompact("#customer-filter-trigger, #product-filter-trigger, #status-filter, #report-from, #report-to, #trend-customer-trigger");
    await page.click("#customer-filter-trigger");
    await assertCompact('[data-app-select] [aria-hidden="false"] input[type="search"]');
  }
  await page.setViewport(390, 844);
  await go("/reports/customer-activity");
  await assertCompact("#customer-filter-trigger, #status-filter, #report-from, #report-to");
  assert.equal(await page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), false);
  await page.setViewport(1440, 900);
  console.log("PASS: report filters and dropdown search are 36 px with no page overflow at 390 px");

  await go("/settings/setting-calendar");
  assert.equal(await page.value('[aria-label="Delivery"]'), "30");
  await page.fill('[aria-label="Delivery"]', ""); await page.click('form[data-field="0"] button[type="submit"]'); await wait();
  assert(await page.evaluate("[...document.querySelectorAll('[role=alert]')].some(alert => !alert.hidden && alert.textContent.trim() === 'Required')"));
  await page.fill('[aria-label="Delivery"]', "5"); await page.click('form[data-field="0"] button[type="submit"]'); await wait();
  assert.equal(await page.evaluate(async () => (await (await import("/js/api.js")).api.settings.leadTimes())[0].value), "5");
  assert((await page.text("#blackouts"))?.includes("No data"));
  await page.reload(); await wait();
  assert.equal(await page.value('[aria-label="Delivery"]'), "5");
  await page.click("#add-blackout"); await wait(); await clickDialog("Save");
  assert((await dialog()).includes("Type is required"));
  await page.select("#blackout-type", "HOLIDAY");
  await page.fill("#blackout-startDate", "2026-12-25"); await page.fill("#blackout-endDate", "2026-12-24");
  await clickDialog("Save"); assert((await dialog()).includes("End date must be on or after start date"));
  await page.fill("#blackout-endDate", "2026-12-26"); await page.fill("#blackout-reason", "QA holiday"); await clickDialog("Save");
  await page.waitFor('document.querySelectorAll("#blackouts [data-edit]").length === 1');
  await page.click("#blackouts [data-edit]"); await wait(); await page.fill("#blackout-reason", "Updated QA holiday"); await clickDialog("Update");
  await page.waitFor('document.body.innerText.includes("Updated QA holiday")');
  await page.uncheck("#blackouts [data-toggle]"); await wait();
  await page.click("#blackouts [data-delete]"); await clickDialog("No");
  await page.click("#blackouts [data-delete]"); await clickDialog("Yes");
  await page.waitFor('document.querySelectorAll("#blackouts [data-edit]").length === 0');
  console.log("PASS: calendar validation, save/reload, empty state, add/edit/toggle/delete");

  await go("/settings/bc-integration-logs"); await page.waitFor('document.querySelectorAll("#logs tbody tr").length === 10');
  const stagedRun = await page.evaluate(async () => (await (await import("/js/api.js")).api.settings.bcLogs({ pageSize: 1 })).data[0]);
  await page.select('[aria-label="Status"]', stagedRun.status); await wait();
  await page.click("#logs [data-detail]"); await wait(); assert((await dialog()).includes("Details")); await clickDialog("Close");
  await page.select('[aria-label="Status"]', "ALL"); await wait();
  await page.select('[aria-label="Search field"]', "RUN_ID"); await wait();
  await page.fill("#search", stagedRun.id); await sleep(1000);
  assert((await page.url()).includes("search=" + stagedRun.id));
  await page.reload(); await wait(); assert.equal(await page.value("#search"), stagedRun.id);
  console.log("PASS: staging BC log filters, details, search and reload");

  await go("/settings/user-guide?page=abc&pageSize=500&format=x"); await wait(); assert((await page.url()).includes("page=1&pageSize=10") && !(await page.url()).includes("format="));
  await assertCompact("#guide-search, #guide-format");
  await page.click("#upload-guide"); await wait();
  await assertCompact("#guide-roles-trigger");
  await page.setFiles('[aria-label="Upload PDF"]', { name: "bad.txt", mime: "text/plain", base64: Buffer.from("invalid").toString("base64") }); await wait();
  assert((await page.text("body"))?.includes("Unsupported File"));
  await page.setFiles('[aria-label="Upload PDF"]', { name: "guide.pdf", mime: "application/pdf", base64: Buffer.from("%PDF-1.4\n%%EOF").toString("base64") }); await wait();
  await clickDialog("Create Guide"); assert((await dialog()).includes("Title is required"));
  await page.fill("#guide-title", "QA Guide"); await page.fill("#guide-description", "QA description");
  await page.click("#guide-roles-trigger"); await sleep(400); await page.clickText("dialog[open] [role=listbox]", "Admin (INTERNAL)", "button"); await wait();
  await clickDialog("Create Guide");
  await page.waitFor('document.body.innerText.includes("QA Guide")');
  await page.click('#guides tbody tr:first-child button[aria-label="More user guide actions"]'); await wait();
  await page.clickText('#guides [data-popover] [role="menu"]', "Edit guide & files", '[role="menuitem"]'); await wait();
  await page.fill("#guide-title", "QA Updated Guide");
  await page.click('[aria-label="Remove PDF"]'); assert((await dialog()).includes("PDF will be deleted when you save."));
  await page.click('[aria-label="Undo PDF removal"]');
  await clickDialog("Cancel"); assert((await dialog()).includes("Discard Changes?"));
  await clickDialog("Continue Editing"); await clickDialog("Save Changes");
  await page.waitFor('document.body.innerText.includes("QA Updated Guide")');
  console.log("PASS: guide URL normalization, invalid/valid upload, validation, create/edit, roles, removal/undo, discard protection");

  for (const path of ["setting-calendar", "bc-integration-logs", "user-guide"]) {
    await go(`/settings/${path}`);
    await page.setViewport(390, 844); await wait();
    assert.equal(await page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), false, `${path}: mobile overflow`);
    await page.evaluate("document.documentElement.classList.add('dark')"); await wait();
    await page.screenshot(join(tmpdir(), `wp8-${path}-mobile-dark.png`));
    await page.setViewport(1440, 900);
    await page.evaluate("document.documentElement.classList.remove('dark')");
    await page.screenshot(join(tmpdir(), `wp8-${path}-desktop.png`));
  }
  // Exercise reduced permissions using a mock session, then restore the customer via real login.
  await page.evaluate(async () => { const { auth } = await import("/js/auth.js"); auth.save({ ...auth.user, permissions: ["settings.system_setting.read"] }); });
  await go("/settings/setting-calendar"); await page.reload(); await wait();
  assert(await page.disabled('[aria-label="Delivery"]')); assert.equal(await page.count('button[type="submit"]'), 0); assert.equal(await page.count("#blackouts"), 0);
  await page.evaluate(async () => (await import("/js/auth.js")).auth.signout()); await page.reload(); await page.login("customer@joegreen.test");
  // Grant the read permission for this visibility check while the real role seeding task (MD-07) is pending.
  await page.evaluate(async () => {
    const { auth } = await import("/js/auth.js");
    auth.save({ ...auth.user, permissions: [...auth.user.permissions, "settings.user_guide.read"] }, auth.activeProjectId);
  });
  await go("/settings/user-guide"); assert.equal(await page.count("#upload-guide"), 0);
  const headings = await page.evaluate("[...document.querySelectorAll('th')].map(th => th.innerText.replace(/\\s+/g, ' ').trim())");
  assert(!headings.includes("VISIBLE TO") && headings.includes("FILES"));
  assert.equal(await page.evaluate(async () => (await (await import("/js/api.js")).api.settings.userGuides({ pageSize: 100 })).meta.total), 0);
  for (const path of ["setting-calendar", "bc-integration-logs"]) { await go(`/settings/${path}`); assert((await page.url()).endsWith("#/403")); }
  assert.deepEqual(page.errors, []);
  console.log("PASS: 390px overflow, dark screenshots, reduced permissions, customer visibility and 403; zero page errors");
} finally { await page.close(); }
