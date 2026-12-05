# QR Authorization (new — INV-06)

New menu item under **Inventory Management**. Requirement: INV-06 (and §7.1) in [workflow/requirement.md](../../../workflow/requirement.md). Route `/inventories/qr-authorization`. Change log: [requirement-changes.md](../requirement-changes.md).

## INV-06 QR authorization under Inventory — Change

- [ ] **INV-06.1** QR Authorization page: list users with stock-in, stock-out and adjust permissions, with a link to
  edit their role. **Blocked (Q10)** own screen vs link. Default: read-only list + link to Role Management.
  Where: new `js/pages/inventories/qr-authorization.js`, `js/routes.js`, menu (MENU.4).
  Done when: the list matches the roles' permissions.
- [ ] **INV-06.2** Only users with the adjust permission can change a QR quantity or repack (checks in INV-02.4 and
  Adjustment). Done when: actions hidden without the permission.
