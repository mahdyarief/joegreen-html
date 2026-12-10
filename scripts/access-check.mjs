// INV-06 & SYNC-09 browser acceptance: grant Stock In only, verify adjust permission gate (INV-06.2),
// revoke Stock In in Role Management, and confirm Mobile Scanner loses access on next login (SYNC-09.1).
// Run with the HTTP server on port 5599.
import assert from "node:assert/strict";
import { launch, sleep } from "./cdp.mjs";

const BASE = process.env.JG_BASE_URL ?? "http://localhost:5599/";
const ROLE_NAME = "Stock In Revoke Check";
const STOCK_IN = "inventory.stock_movement.stock_in";

const page = await launch({ width: 1440, height: 900, base: BASE });

try {
  // 1. Sign in as Admin on Web (fresh Chrome profile has clean localStorage/sessionStorage).
  await page.login();

  // 2. Create "Stock In Revoke Check" with ONLY inventory.stock_movement.stock_in.
  await page.goto("/master-data/role-management/add");
  await page.waitForSelector('[data-tour="role-name"]', 15000);
  await page.fill('[data-tour="role-name"]', ROLE_NAME);
  await page.select('[data-tour="role-type"]', "INTERNAL");
  await page.waitForSelector(`[data-tour="role-perm-${STOCK_IN}"]`, 15000);
  await page.check(`[data-tour="role-perm-${STOCK_IN}"]`);
  await page.click('[data-tour="role-save"]');
  await page.waitFor('location.hash === "#/master-data/role-management"', 15000);

  // 3. Sign out to Web login role switcher and verify preview for the new role.
  await page.evaluate('(async () => { const { auth } = await import("/js/auth.js"); auth.signout(); })()');
  await page.goto("/auth/login");
  await page.waitForSelector('section[aria-labelledby="role-switch-title"] select', 15000);
  const roleId = await page.evaluate(`(() => {
    const sel = document.querySelector('section[aria-labelledby="role-switch-title"] select');
    const opt = [...sel.options].find((o) => o.textContent.trim() === ${JSON.stringify(ROLE_NAME)});
    if (!opt) return null;
    sel.value = opt.value;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    return opt.value;
  })()`);
  assert.ok(roleId, "Created role should appear in the login role switcher");
  await page.waitFor('document.querySelector("a[data-mobile]")?.getAttribute("aria-disabled") === "false"', 15000);
  const grantedPreview = await page.evaluate('document.querySelector("[data-preview]").textContent');
  assert.match(grantedPreview, /Stock In/, "Role switcher mobile preview should list Stock In");
  assert.doesNotMatch(grantedPreview, /Stock Out|Adjustment/, "Role switcher should not list Stock Out or Adjustment");

  // 4. Open Mobile Scanner as the new role: ONLY Stock In card, Home + Profile tabs only.
  await page.gotoUrl(`${BASE}mobile/#/login?role=${encodeURIComponent(roleId)}`);
  await page.waitForSelector('[data-tour="mobile-stock-in"]', 15000);
  const mobileGranted = await page.evaluate(`({
    stockIn: Boolean(document.querySelector('[data-tour="mobile-stock-in"]')),
    stockOut: Boolean(document.querySelector('[data-tour="mobile-stock-out"]')),
    tabs: [...document.querySelectorAll('nav[aria-label="Tabs"] a')].map((a) => a.textContent.trim()),
  })`);
  assert.equal(mobileGranted.stockIn, true, "Stock In card should be visible");
  assert.equal(mobileGranted.stockOut, false, "Stock Out card should be hidden");
  assert.deepEqual(mobileGranted.tabs, ["Home", "Profile"], "Only Home and Profile tabs should be visible");

  // 5. INV-06.2: Verify canChangeBundleQuantity is false without inventory.repacking.create,
  //    and true for Repacking Team (which has inventory.repacking.create).
  const qtyGate = await page.evaluate(`(async () => {
    const { api } = await import("/js/api.js");
    const { canChangeBundleQuantity } = await import("/js/api/stock-bundle-quantity.js");
    const { bundles } = await import("/js/mock/stock.js");
    const { plannings } = await import("/js/mock/production-plannings.js");
    const planIds = new Set(plannings.map((p) => p.id));
    const qrBundle = bundles.find((b) => b.status === "QR_GENERATED" && !b.validationLocked && planIds.has(b.ProductionPlanning?.id));
    const stockInOnlyUser = await api.auth.demoUser(${JSON.stringify(roleId)});
    const roles = await api.auth.roles();
    const repackingRole = roles.find((r) => r.name === "Repacking Team");
    const repackingUser = await api.auth.demoUser(repackingRole.id);
    return {
      hasBundle: Boolean(qrBundle),
      withoutAdjustPerm: qrBundle ? canChangeBundleQuantity(qrBundle, stockInOnlyUser) : null,
      withAdjustPerm: qrBundle ? canChangeBundleQuantity(qrBundle, repackingUser) : null,
    };
  })()`);
  assert.equal(qtyGate.hasBundle, true, "Seed should have a QR_GENERATED plan bundle");
  assert.equal(qtyGate.withoutAdjustPerm, false, "INV-06.2: user without inventory.repacking.create cannot change QR quantity");
  assert.equal(qtyGate.withAdjustPerm, true, "INV-06.2: user with inventory.repacking.create can change QR quantity");

  // 6. Sign back in as Admin on Web and REVOKE inventory.stock_movement.stock_in from the role.
  await page.login();
  await page.goto(`/master-data/role-management/${encodeURIComponent(roleId)}/edit`);
  await page.waitForSelector(`[data-tour="role-perm-${STOCK_IN}"]`, 15000);
  const wasChecked = await page.evaluate(`document.querySelector('[data-tour="role-perm-${STOCK_IN}"]').checked`);
  assert.equal(wasChecked, true, "Stock In permission should start checked on edit");
  await page.uncheck(`[data-tour="role-perm-${STOCK_IN}"]`);
  await page.click('[data-tour="role-save"]');
  await page.waitFor('location.hash === "#/master-data/role-management"', 15000);

  // 7. Re-open Web login role switcher: Mobile preview must now say "no access" and disable mobile link.
  await page.evaluate('(async () => { const { auth } = await import("/js/auth.js"); auth.signout(); })()');
  await page.goto("/auth/login");
  await page.waitForSelector('section[aria-labelledby="role-switch-title"] select', 15000);
  await page.select('section[aria-labelledby="role-switch-title"] select', roleId);
  await page.waitFor('(document.querySelector("[data-preview]")?.textContent ?? "").includes("no access")', 15000);
  const mobileLinkDisabled = await page.evaluate('document.querySelector("a[data-mobile]").getAttribute("aria-disabled")');
  assert.equal(mobileLinkDisabled, "true", "Open mobile scanner should be disabled after revoking Stock In");

  // 8. Re-login to Mobile Scanner as the revoked role (next permission load): Stock In MUST be gone.
  await page.gotoUrl(`${BASE}mobile/#/login?role=${encodeURIComponent(roleId)}`);
  await page.waitFor('document.body.innerText.includes("No active scanner permissions assigned.")', 15000);
  await sleep(200);
  const mobileRevoked = await page.evaluate(`({
    stockIn: Boolean(document.querySelector('[data-tour="mobile-stock-in"]')),
    stockOut: Boolean(document.querySelector('[data-tour="mobile-stock-out"]')),
    tabs: [...document.querySelectorAll('nav[aria-label="Tabs"] a')].map((a) => a.textContent.trim()),
    hasEmptyNotice: document.body.innerText.includes("No active scanner permissions assigned."),
  })`);
  assert.equal(mobileRevoked.stockIn, false, "Stock In card must disappear after permission revocation");
  assert.equal(mobileRevoked.stockOut, false, "Stock Out card must remain hidden");
  assert.deepEqual(mobileRevoked.tabs, ["Home", "Profile"], "Only Home and Profile tabs should remain");
  assert.equal(mobileRevoked.hasEmptyNotice, true, "Mobile Home should show empty scanner permissions notice");

  console.log("PASS INV-06 & SYNC-09: grant Stock In, INV-06.2 adjust gate, revoke Stock In, and Mobile Scanner re-login removal");
} finally {
  await page.close();
}
