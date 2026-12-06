// Local WP-8 regression checks. Reuses the workspace's existing Playwright install.
// Run a server on 127.0.0.1:5599, then: node scripts/settings-check.mjs
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSummaryText, mapApiLogToUi, mapDetailRows } from "../js/pages/settings/bc-integration-logs-logic.js";
import { buildGuidePayload } from "../js/pages/settings/user-guide-form.js";

assert.equal(buildSummaryText({}), "No item-level counts recorded");
assert.equal(buildSummaryText({ totalCount: 4, successCount: 4 }), "4 successful");
assert.equal(buildSummaryText({ totalCount: 4, successCount: 2, failedCount: 1, skippedCount: 1 }), "2 successful, 1 failed, 1 skipped");
assert.deepEqual([mapApiLogToUi({ lastErrorCode: "RESOURCE_SYNC_SUPERSEDED", actions: { canRetry: true } }).status, mapApiLogToUi({ lastErrorCode: "RESOURCE_SYNC_SUPERSEDED", actions: { canRetry: true } }).retryable], ["SKIPPED", false]);
assert.equal(mapDetailRows({ details: { syncLogs: [{ status: "CONFLICT" }] } })[0].status, "PARTIAL_SUCCESS");
const guide = { PdfUpload: { id: "old" }, VisibleToRoles: [{ id: "role" }] };
const slots = { pdf: { removed: false, pending: null }, video: { removed: false, pending: null } };
assert.deepEqual(buildGuidePayload({ title: " Title ", description: " Description ", roleIds: ["role"], slots }, guide), { title: "Title", description: "Description" });
assert.equal(buildGuidePayload({ title: "Title", description: "Description", roleIds: [], slots: { ...slots, pdf: { removed: true } } }, guide).PdfUploadId, null);
assert.equal(buildGuidePayload({ title: "Title", description: "Description", roleIds: [], slots: { ...slots, pdf: { pending: { id: "new" } } } }, guide).PdfUploadId, "new");
console.log("PASS: summary, superseded activity, detail mapping, guide PATCH payload");

if (process.argv.includes("--logic-only")) process.exit(0);
const { chromium } = await import(process.env.JG_PLAYWRIGHT_MODULE ?? "../../test-case/node_modules/playwright/index.mjs");
const browser = process.env.WP8_CDP ? await chromium.connectOverCDP(process.env.WP8_CDP) : await chromium.launch({ channel: "chrome", headless: true });
const context = process.env.WP8_CDP && browser.contexts()[0] ? browser.contexts()[0] : await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage(), errors = [];
await page.setViewportSize({ width: 1440, height: 1000 });
page.on("pageerror", e => errors.push(e.message));
const base = "http://127.0.0.1:5599/";
const wait = () => page.waitForTimeout(650);
async function go(path) { await page.goto(`${base}#${path}`); await wait(); }
async function login(email) {
  await go("/auth/login"); await page.locator('[name="email"]').fill(email);
  await page.locator('[name="password"]').fill("password"); await page.locator('button[type="submit"]').click(); await wait();
}
const dialog = () => page.locator("dialog[open]").last();
async function clickDialog(name) { await dialog().getByRole("button", { name, exact: true }).click(); await wait(); }
try {
  await login("admin@joegreen.test");
  await go("/settings/setting-calendar");
  assert.equal(await page.getByLabel("Delivery", { exact: true }).inputValue(), "3");
  await page.getByLabel("Delivery", { exact: true }).fill(""); await page.getByRole("button", { name: "SAVE", exact: true }).first().click();
  assert(await page.getByRole("alert").filter({ hasText: /^Required$/ }).count());
  await page.getByLabel("Delivery", { exact: true }).fill("5"); await page.getByRole("button", { name: "SAVE", exact: true }).first().click(); await wait();
  assert.equal(await page.evaluate(async () => (await (await import("/js/api.js")).api.settings.leadTimes())[0].value), "5");
  assert.equal(await page.locator("#blackouts tbody tr").count(), 10);
  await page.getByRole("button", { name: "Next", exact: true }).click(); await wait();
  assert.equal(await page.locator("#blackouts tbody tr").count(), 4);
  await page.reload(); await wait(); assert.equal(await page.locator("#blackouts tbody tr").count(), 4);
  await page.getByRole("button", { name: "Add Blackout Date", exact: true }).click(); await clickDialog("Save");
  assert(await dialog().getByText("Type is required", { exact: true }).count());
  await dialog().getByLabel("Type", { exact: true }).selectOption("HOLIDAY");
  await dialog().getByLabel("Start Date", { exact: true }).fill("2026-12-25"); await dialog().getByLabel("End Date", { exact: true }).fill("2026-12-24");
  await clickDialog("Save"); assert(await dialog().getByText("End date must be on or after start date").count());
  await dialog().getByLabel("End Date", { exact: true }).fill("2026-12-26"); await dialog().getByLabel("Reason", { exact: true }).fill("QA holiday"); await clickDialog("Save");
  assert.equal(await page.locator("#blackouts tbody tr").count(), 5);
  await page.locator("#blackouts [data-edit]").last().click(); await dialog().getByLabel("Reason", { exact: true }).fill("Updated QA holiday"); await clickDialog("Update");
  assert(await page.getByText("Updated QA holiday", { exact: true }).count());
  await page.locator("#blackouts [data-toggle]").last().uncheck(); await wait();
  await page.locator("#blackouts [data-delete]").last().click(); await clickDialog("No");
  await page.locator("#blackouts [data-delete]").last().click(); await clickDialog("Yes"); assert.equal(await page.locator("#blackouts tbody tr").count(), 4);
  console.log("PASS: calendar validation, save, pagination/reload, add/edit/toggle/delete");

  await go("/settings/bc-integration-logs"); assert.equal(await page.locator("#logs tbody tr").count(), 10);
  await page.getByLabel("Status", { exact: true }).selectOption("FAILED"); await wait();
  const before = await page.locator("#logs tbody tr").count();
  await page.locator('#logs [data-retry][aria-disabled="false"]').first().click(); await wait();
  assert.equal(await page.locator("#logs tbody tr").count(), before - 1);
  await page.getByLabel("Status", { exact: true }).selectOption("SKIPPED"); await wait();
  assert(await page.getByText("Resource Sync superseded by a newer attempt", { exact: true }).count());
  await page.locator("#logs [data-detail]").first().click(); await wait(); assert(await dialog().getByText("Details", { exact: true }).count()); await clickDialog("Close");
  await page.getByLabel("Status", { exact: true }).selectOption("ALL"); await wait();
  await page.getByLabel("Search field", { exact: true }).selectOption("SOURCE_ID"); await wait();
  await page.getByLabel("Search logs").fill("SRC-1"); await page.waitForTimeout(1000); assert(page.url().includes("search=SRC-1"));
  await page.reload(); await wait(); assert.equal(await page.getByLabel("Search logs").inputValue(), "SRC-1");
  console.log("PASS: BC filters, retry, superseded status, details, search/reload");

  await go("/settings/user-guide?page=abc&pageSize=500&format=x"); await wait(); assert(page.url().includes("page=1&pageSize=10") && !page.url().includes("format="));
  await page.getByRole("button", { name: "Upload Guide", exact: true }).click();
  await dialog().getByLabel("Upload PDF", { exact: true }).setInputFiles({ name: "bad.txt", mimeType: "text/plain", buffer: Buffer.from("invalid") }); await wait();
  assert(await page.getByText("Unsupported File", { exact: true }).count());
  await dialog().getByLabel("Upload PDF", { exact: true }).setInputFiles({ name: "guide.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") }); await wait();
  await clickDialog("Create Guide"); assert(await dialog().getByText("Title is required", { exact: true }).count());
  await dialog().getByLabel("Guide Title", { exact: true }).fill("QA Guide"); await dialog().getByLabel("Short Description", { exact: true }).fill("QA description");
  await dialog().getByRole("combobox", { name: "Visible to roles", exact: true }).click(); await dialog().getByText("Admin (INTERNAL)", { exact: true }).click(); await clickDialog("Create Guide");
  assert(await page.getByText("QA Guide", { exact: true }).count());
  await page.locator("#guides tbody tr").first().getByRole("button", { name: "More user guide actions" }).click();
  await page.getByRole("menuitem", { name: "Edit guide & files" }).first().click();
  await dialog().getByLabel("Guide Title", { exact: true }).fill("QA Updated Guide");
  await dialog().getByRole("button", { name: "Remove PDF", exact: true }).click(); assert(await dialog().getByText("PDF will be deleted when you save.", { exact: true }).count());
  await dialog().getByRole("button", { name: "Undo PDF removal", exact: true }).click();
  await clickDialog("Cancel"); assert(await dialog().getByText("Discard Changes?", { exact: true }).count());
  await clickDialog("Continue Editing"); await clickDialog("Save Changes"); assert(await page.getByText("QA Updated Guide", { exact: true }).count());
  console.log("PASS: guide URL normalization, invalid/valid upload, validation, create/edit, roles, removal/undo, discard protection");

  for (const path of ["setting-calendar", "bc-integration-logs", "user-guide"]) {
    await go(`/settings/${path}`);
    await page.setViewportSize({ width: 390, height: 844 }); await wait();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false, `${path}: mobile overflow`);
    await page.evaluate(() => document.documentElement.classList.add("dark")); await wait();
    await page.screenshot({ path: join(tmpdir(), `wp8-${path}-mobile-dark.png`), fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.evaluate(() => document.documentElement.classList.remove("dark"));
    await page.screenshot({ path: join(tmpdir(), `wp8-${path}-desktop.png`), fullPage: true });
  }
  // Exercise reduced permissions using a mock session, then restore the customer via real login.
  await page.evaluate(async () => { const { auth } = await import("/js/auth.js"); auth.save({ ...auth.user, permissions: ["settings.system_setting.read"] }); });
  await go("/settings/setting-calendar"); await page.reload(); await wait();
  assert(await page.getByLabel("Delivery", { exact: true }).isDisabled()); assert.equal(await page.getByRole("button", { name: "SAVE", exact: true }).count(), 0); assert.equal(await page.locator("#blackouts").count(), 0);
  await page.evaluate(async () => (await import("/js/auth.js")).auth.signout()); await page.reload(); await login("customer@joegreen.test");
  // Grant the read permission for this visibility check while the real role seeding task (MD-07) is pending.
  await page.evaluate(async () => {
    const { auth } = await import("/js/auth.js");
    auth.save({ ...auth.user, permissions: [...auth.user.permissions, "settings.user_guide.read"] }, auth.activeProjectId);
  });
  await go("/settings/user-guide"); assert.equal(await page.getByRole("button", { name: "Upload Guide", exact: true }).count(), 0);
  assert.equal(await page.getByRole("columnheader", { name: "VISIBLE TO", exact: true }).count(), 0); assert(await page.getByRole("columnheader", { name: "FILES", exact: true }).count());
  assert(await page.evaluate(async () => { const rows = (await (await import("/js/api.js")).api.settings.userGuides({ pageSize: 100 })).data; const mock = await import("/js/mock/settings.js"); const { auth } = await import("/js/auth.js"); return rows.length > 0 && rows.every(r => !r.VisibleToRoles.length && mock.userGuides.find(g => g.id === r.id).VisibleToRoles.some(role => role.name === auth.user.roleName)); }));
  for (const path of ["setting-calendar", "bc-integration-logs"]) { await go(`/settings/${path}`); assert(page.url().endsWith("#/403")); }
  assert.deepEqual(errors, []);
  console.log("PASS: 390px overflow, dark screenshots, reduced permissions, customer visibility and 403; zero page errors");
} finally { await browser.close(); }
