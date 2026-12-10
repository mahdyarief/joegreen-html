# QR Authorization (new — INV-06)

New menu item under **Inventory Management**. Requirement: INV-06 (and §7.1) in [workflow/requirement.md](../../../workflow/requirement.md). Route `/inventories/qr-authorization`. Change log: [requirement-changes.md](../requirement-changes.md).

## INV-06 QR authorization under Inventory — Change

- [ ] ~~**INV-06.1** QR Authorization page: list users with stock-in, stock-out and adjust permissions, with a link to
  edit their role. **Blocked (Q10)** own screen vs link. Default: read-only list + link to Role Management.
  Where: new `js/pages/inventories/qr-authorization.js`, `js/routes.js`, menu (MENU.4).
  Done when: the list matches the roles' permissions.~~ Struck 2026-12-05: Q10 decided, QR access stays in Role
  Management; no new page.
- [x] **INV-06.2** (2026-12-09) Only users with the adjust permission (`inventory.repacking.create`) can change a QR
  quantity or repack (`canChangeBundleQuantity` in `js/api/stock-bundle-quantity.js`, `+ Add Adjustment` in
  `adjustment-list.js` and `mobile/screens/adjustments.js`). Verified in browser by `scripts/access-check.mjs`.

## Requirement changes — 2026-12-05 (SYNC: web ↔ mobile)

From [workflow/requirement.md §3.2](../../../workflow/requirement.md#32-target-journey-and-web--mobile-sync-sync).
The meeting's journey: the planner plans once on the web, the packer scans **the same QR** in the mobile app. The
mobile mock is `mobile/` (mirrors `../inventory-scanner`); plan only, code later. Tick `[x]` with the date when done;
never delete a task. Log in [requirement-changes.md](../requirement-changes.md).

### SYNC-09 Same users and permissions — Verify

- [x] **SYNC-09.1** (2026-12-09) Mobile login uses the web mock users and roles (`mobile/data.js` → `js/mock/users.js`);
  tabs and actions follow the same codes (`inventory.qr_batch.*`, `inventory.stock_movement.*`,
  `inventory.repacking.*`). Verified in browser by `scripts/access-check.mjs`: granting Stock In shows only Stock In on
  Mobile, and revoking Stock In in Role Management removes access (`No active scanner permissions assigned.`) on re-login.
- [ ] ~~**SYNC-09.2** QR Authorization (INV-06.1) lists who can use each app action. Done when: list matches the app.~~
  Struck 2026-12-09: `INV-06.1` was struck on 2026-12-05 (Q10 decided QR access stays in Role Management; no separate page).

### Decision 2026-12-05 (open question 10): Role Management + Warehouse role

- [x] **INV-06.3** (2026-12-05: `js/mock/roles.js`, `js/mock/users.js` warehouse@joegreen.test, `AGENTS.md`; web menu = Adjustment, Broken Product; mobile tabs Home, Planning, Adjustment, no create) Add a **Warehouse** role to the mock roles for app users (packer, picker, repacking team):
  `inventory.qr_batch.read`, `.print`, `.download`, `inventory.stock_movement.stock_in`, `.stock_out`,
  `inventory.repacking.read`, `.create` (confirmed by the user). Source: `ROLE_ID.WAREHOUSE` in
  `backend-feat-166/src/constants/AppConstants.ts` + user decision 2026-12-05 (backend B16 seeds it). Update the
  "3 seeded roles" rule in `AGENTS.md` when done. Where: `js/mock/roles.js`, `js/mock/users.js` (one Warehouse login),
  `mobile/data.js`. Done when: the Warehouse login opens the mobile app (Home, Planning read-only, Adjustment) and the
  web login role switcher shows its menu.
