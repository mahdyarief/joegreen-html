// A saved session gets its role's current permissions when the web app opens (Print QR missing in older sessions).
// Set JG_BASE_URL to the static server; JG_SESSION_SCREENSHOT_DIR keeps screenshots.
import assert from "node:assert/strict";
import { launch, sleep } from "./cdp.mjs";

const KEY = "jg.session.staging-2026-12-07";
const PRINT = ["inventory.production_planning.print", "inventory.production_planning.download"];
const READ = ["inventory.production_plan_report.read", "inventory.production_planning.read"];
const OUT = process.env.JG_SESSION_SCREENSHOT_DIR;
const page = await launch({ width: 1440, height: 900 });
const run = (body) => page.evaluate(`(async () => {
  const { api } = await import("/js/api.js");
  const { auth } = await import("/js/auth.js");
  ${body}
})()`);
const session = () => page.evaluate(`JSON.parse(localStorage.getItem("${KEY}"))`);
const setSession = (value) => page.evaluate(`localStorage.setItem("${KEY}", ${JSON.stringify(JSON.stringify(value))})`);
const reload = async () => {
  await sleep(700); // let the debounced mock save finish
  await page.evaluate(() => { window.__old = true; location.reload(); });
  await page.waitFor('!window.__old && document.querySelector("#app")?.children.length');
};
const buttons = () => page.evaluate(`({
  all: document.querySelectorAll("[data-print-qr]").length - document.querySelectorAll("[data-lane-qr] [data-print-qr]").length,
  lanes: document.querySelectorAll("[data-lane-qr] [data-print-qr]").length,
  downloads: document.querySelectorAll("[data-download-qr]").length,
  disabled: document.querySelectorAll("[data-print-qr]:disabled, [data-download-qr]:disabled").length,
  rows: document.querySelectorAll("[data-lane-qr]").length,
})`);

try {
  await page.login();
  const plan = await run(`const { plannings } = await import("/js/mock/production-plannings.js");
    const row = plannings.find(plan => plan.code === "PP-20261218-008");
    return { id: row.id, lanes: row.lanes.length, printed: row.bundles.every(bundle => bundle.qrPrintedAt) };`);
  assert(plan.printed, "every label of PP-20261218-008 is already printed");
  // Lanes 04-06 are QR Printed; the other rows have no Print QR by status.
  const shown = { all: 1, lanes: 3, downloads: 1, disabled: 0, rows: plan.lanes };
  const hidden = { all: 0, lanes: 0, downloads: 0, disabled: 0, rows: plan.lanes };

  // An Admin session from before the print codes existed.
  const admin = await session();
  await setSession({ ...admin, activeProjectId: 7, user: { ...admin.user, permissions: admin.user.permissions.filter(code => !PRINT.includes(code)) } });
  await page.evaluate(`location.hash = "#/inventories/production-plan-report/${plan.id}?tab=stock-in"`);
  await page.waitForSelector("[data-lane-qr]", 30000);
  assert.deepEqual(await buttons(), hidden, "the old session reproduces the missing buttons");
  await reload();
  await page.waitForSelector("[data-lane-qr]", 30000);
  assert.deepEqual(await buttons(), shown, "print and download are back and enabled for a reprint");
  if (OUT) await page.screenshot(`${OUT}/session-admin-print-1440.png`, { fullPage: false });
  const refreshed = await session();
  assert.deepEqual({ ...refreshed.user, permissions: null }, { ...admin.user, permissions: null }, "user and role are unchanged");
  assert.equal(refreshed.activeProjectId, 7, "active project is unchanged");
  assert.deepEqual([...refreshed.user.permissions].sort(), [...admin.user.permissions].sort(), "no permission outside the role");
  console.log("PASS old Admin session regains Print and Download QR after reload, also when every label is printed");

  // A role that has print, then loses it in Role Management.
  const roleId = await run(`const role = await api.roles.create({ name: "Print Check", roleType: "INTERNAL", PermissionIds: ${JSON.stringify([...READ, ...PRINT])} });
    auth.save(await api.auth.demoUser(role.id)); return role.id;`);
  await reload();
  await page.waitForSelector("[data-lane-qr]", 30000);
  assert.deepEqual(await buttons(), shown, "role with print sees the buttons");
  await run(`await api.roles.update(${JSON.stringify(roleId)}, { name: "Print Check", PermissionIds: ${JSON.stringify(READ)} });`);
  await reload();
  await page.waitForSelector("[data-lane-qr]", 30000);
  assert.deepEqual(await buttons(), hidden, "revoked role loses the buttons");
  await reload();
  await page.waitForSelector("[data-lane-qr]", 30000);
  assert.deepEqual(await buttons(), hidden, "role without print stays without the buttons");
  console.log("PASS role without print has no buttons; a revoked role loses them after reload");

  // A role that no longer exists leaves the session as it was.
  const orphan = { user: { ...(await session()).user, RoleId: "removed-role" }, activeProjectId: 7 };
  await setSession(orphan);
  await reload();
  assert.deepEqual(await session(), orphan, "missing role leaves the session as is");

  // Customer preview (demoAccount) keeps its account, company and project.
  const customer = await run(`const { accounts } = await import("/js/mock/accounts.js");
    const { customers } = await import("/js/mock/customers.js");
    const role = (await api.auth.roles()).find(row => row.name === "Customer Creator");
    accounts.push({ ...accounts[0], id: "customer-check", RoleId: role.id, CustomerId: customers[0].id, ProjectIds: [7], status: "ACTIVE" });
    const user = await api.auth.demoAccount("customer-check");
    auth.save({ ...user, permissions: [] }, 7); return user;`);
  await reload();
  assert.deepEqual(await session(), { user: customer, activeProjectId: 7 }, "customer preview keeps its account and project");
  console.log("PASS missing role and customer preview sessions are preserved");

  // Signed out: nothing is saved.
  await page.evaluate(`localStorage.removeItem("${KEY}")`);
  await reload();
  assert.equal(await session(), null, "no session is created when signed out");

  // Journey mode signs in as the chapter's role.
  await setSession(orphan);
  await page.gotoUrl(`${page.base}?scenario=planning-draft-resume`);
  await page.waitForSelector("[data-tour-host]", 30000);
  assert.equal((await session()).user.roleName, await run(`const { findChapter } = await import("/js/tour/tour.js"); return findChapter("planning-draft-resume").role;`));
  console.log("PASS signed-out and journey sessions are unchanged");
  assert.deepEqual(page.errors, []);
} finally {
  await page.close();
}
