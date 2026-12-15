# Role Management

| | |
|---|---|
| Menu path | `/master-data/role-management` (sidebar group: Master Data) |
| Visible to | INTERNAL |
| Permission | `master_data.role.read` (route guard) |
| Work package | WP-1 |
| Depends on | WP-0 `filter-bar.js`, `lib/format.js` (date `DD MMM YYYY HH:mm`); existing `confirm.js`, `data-table.js`, `page-title.js`, `lib/form.js`. `mock/accounts.js` from user-management (read-only, for the delete guard) |
| Size | 739 source LOC + backend tree helper 130 — Medium (permission tree) |
| Status | Implemented; API/logic/module checks PASS; browser NOT RUN (environment blocks Chrome). See [verification](../../testing/wp1-wp2-checks.md). |

## Routes

| Hash path | Page file (fe-html/js/pages/...) | Source (fe-feat-166/app/routes/...) | Permission |
|---|---|---|---|
| `/master-data/role-management` | `master-data/role-list.js` | `_dashboard.master-data.role-management._index/` | `master_data.role.read` |
| `/master-data/role-management/add` | `master-data/role-form.js` (default = add page; exports `renderRoleForm`) | `…role-management.add/{route,role-form}.tsx` | `master_data.role.create` |
| `/master-data/role-management/:id` | `master-data/role-detail.js` | `…role-management.$id._index/route.tsx` | `master_data.role.read` |
| `/master-data/role-management/:id/edit` | `master-data/role-edit.js` | `…role-management.$id.edit._index/route.tsx` | `master_data.role.update` |

Register `/add` before `/:id` in `js/routes.js`.

## Screens

### List (`_index/route.tsx`, `role-list.tsx`, `role-list-filter.tsx`)
- Title `Role Management`, description `Manage user roles and permissions`. Action `Add New Role` (plus) if `master_data.role.create`.
- Filters (hook `hooks/useMasterDataRoleManagementSearchParams.tsx`). Each change sets `page=1`:
  - button-group `All | Internal | External` → `roleType` (`ALL` removes it), replace history.
  - search input `Search Role`, search icon, clearable, debounce 500 ms → `search` (name LIKE).
- Columns (`role-list.tsx:45-141`): `#` (`(page-1)*pageSize+i+1`, width 48) · `NAME` · `ROLE TYPE` (raw value,
  e.g. `INTERNAL`, no badge) · `CREATED AT` (`DD MMM YYYY HH:mm`, `-` if empty) · `ACTIONS` centered.
- Row actions: Detail (eye) → `/:id`. Edit (pencil) if `master_data.role.update`. Delete if `master_data.role.delete`.
  Confirm copy: `Delete Confirmation` / `Are you sure you want to delete this item? This action cannot be undone.` / `Confirm`.
  Success `Role Deleted Successfully` / `The role has been deleted.`. Error `Unable to Delete Role` /
  `message || "Failed to delete role. Please try again."`.
- Order `createdAt DESC` (`backend usecases/role/ListRolesUseCase.ts:50`).

### Add (`add/route.tsx`, `add/role-form.tsx`)
- Title `Add New Role`, back, breadcrumb `MASTER DATA › ROLE MANAGEMENT › ADD NEW ROLE`.
- Top grid (2 cols):

| Label | name | Input | Required | Messages | Options |
|---|---|---|---|---|---|
| Name | `name` | text, `Enter Role Name` | yes | required → AntD default `Please enter Name`; whitespace-only → `Role name cannot be empty` | — |
| Role Type | `roleType` | select, `Select Role Type`; **disabled in edit** | yes | AntD default `Please enter Role Type` | `INTERNAL` Internal, `EXTERNAL` External |

  Whitespace check: `pattern=".*\S.*"` with `data-invalid="Role name cannot be empty"`.
- **Permissions card** (`role-form.tsx:32-117`): card titled `Permissions` with a shield icon (`security-safe`) and a separator
  under the header. Body is scrollable, `max-h-[600px]`.
  - No role type yet → red alert box (alert icon): `Please select role type to continue.`
  - Loading → spinner + `Please wait while we load permissions.`
  - Loaded → checkable tree, expanded by default, with connector lines:
    level 1 = root group (`label`, e.g. `Master Data`) → level 2 = sub group (`Truck`) → level 3 = permission leaf
    (`label` = registry `name`, e.g. `Read Truck`; an info icon with the `description` as tooltip/`title` when present).
    Leaf value = permission `id`. Group keys are `key__<key>` and are never submitted.
  - Check propagation as in AntD Tree: checking a group checks every descendant. A group is checked when all its
    leaves are, and indeterminate when some are. Initial checked leaves = `PermissionIds`.
  - Changing Role Type reloads the tree for that audience. **Clear the selection** when it changes (deviation: the source keeps
    stale ids, and the backend then rejects them with `PermissionNotAllowedForRoleType`).
- Save (right, `mt-9`) → payload `{ name, roleType, PermissionIds: checked leaf ids }`.
  Success `Role Created Successfully` / `The new role has been added to system.` → list.
  Error `Unable to Create Role` / `message`.

### Detail (`$id._index/route.tsx`)
- Title = role `name` (fallback `Role`), breadcrumb last item `name.toUpperCase()`. Same form, inputs disabled.
  The tree shows the role's checked leaves. Disable its checkboxes too (in the source the AntD Tree stays clickable because
  the form `disabled` does not reach it, but nothing can be saved). Save disabled.

### Edit (`$id.edit._index/route.tsx`)
- Title = role `name` (fallback `Edit Role`), breadcrumb `… › EDIT ROLE`. Role Type disabled.
- Payload `{ name, PermissionIds }` (no roleType). Success `Role Updated Successfully` /
  `The role information has been updated.` → list. Error `Unable to Update Role` / `message`.
- `mapPermissionsToFormValues` (`edit/route.tsx:17-30`) is exported but unused. Skip it.

Loading for detail/edit: skeleton while `api.roles.get`.

## Data (mock API)

Source calls: `queries.roles.list({page,pageSize,search,roleType})`, `queries.roles.detail(id)`,
`queries.permissions.data({ roleType, view: "tree" })` → `GET /v1/permissions`, `apiClient.role.v1RolePost`,
`v1RoleIdPatch`, `v1RoleIdDelete`.

Owned here: `js/api/roles.js` (`api.roles`), `js/api/permissions.js` (`api.permissions`), `js/mock/roles.js`,
`js/mock/permissions.js`. User-management and customer-management read `api.roles.list({ roleType })`.

`api.permissions.list({ roleType, view = "both" })` → `{ roleType, permissionsFlat?, permissionsTree? }`
(`backend usecases/permission/ListPermissionsUseCase.ts`):
- audience filter: INTERNAL → `INTERNAL|BOTH`; EXTERNAL → `EXTERNAL|BOTH`. Sort by `code` ASC before building the tree.
- `permissionsFlat[]`: `{ id, code, name, description, audience, path, implies }`.
- `permissionsTree[]`: output of `buildPermissionTree` (see logic): `{ key, label, children?: [...], permissions?: [{ id, code, label, description, implies }] }`.

`api.roles`:
- `list({ page, pageSize, search, roleType })` → `{ data, meta }`. Rows `{ id, name, roleType, createdAt, updatedAt, deletedAt }`.
- `get(id)` → `{ id, name, roleType, createdAt, updatedAt, deletedAt, PermissionIds: string[], permissions: [{id,code,name}] (sorted by code) }`.
- `create({ name, roleType, PermissionIds })` / `update(id, { name, PermissionIds })`. Rules (`CreateRoleUseCase.ts:20-50`, `UpdateRoleUseCase.ts`):
  duplicate name → `name '<value>' already exists`; any id whose audience does not fit the role type →
  `One or more permissions are not allowed for the selected role type`; **add implied permissions transitively**
  (`implies` codes → their ids, `PermissionPolicyHelper.collectImpliedPermissionCodes`).
- `remove(id)`: protected Admin (`019bc01c-0bcc-744f-83e0-5643f68d4380`) → `This role is protected and cannot be deleted.`;
  any account in `mock/accounts.js` with this `RoleId` → `This role is still assigned to account(s) and cannot be deleted.`
  (`backend locales/en.json:343-344`).

`js/mock/permissions.js`: **the real registry**. Transcribe all 91 `createPermission({...})` entries exactly (code, name,
description, audience, path, implies) from `backend-feat-166/src/constants/permissions/{order,inventory,reports,settings,masterData}.ts`.
`common.ts` entries are commented out, so skip them. `implies` holds codes (resolve the `*_CODE.X.Y` constants to strings). Set `id = code`
(deviation: the backend uses uuidv5(code). Using the code keeps the mock readable and is still unique). Expected counts to verify:

| Root (path[0]) | Sub groups (path[1]) and count | Audience |
|---|---|---|
| Order (19) | Create Order 1, Order Detail 1, Order History 5, Order List & Tracking 8, Order Replacement 4 | 10 INTERNAL, 7 EXTERNAL, 2 BOTH |
| Inventory (22) | Production Plan Report 2, Production Planning Management 4, Production Planning 5, Repacking 2, Sales Order Planning Monitor 1, Scan History 2, Stock Management 5, Stock Report 1 | INTERNAL |
| Reports (4) | Customer Activity, Customer Complaint / Panel Replacement, Order Volume & Trend, Product Contribution (1 each) | INTERNAL |
| Settings (10) | Delivery Calendar 6, User Guide 4 | 9 INTERNAL, 1 BOTH (`settings.user_guide.read`) |
| Master Data (36) | Customer 8, Product Master 4, Project 9, Role Management 4, Truck 4, User Management 4, Yard Configuration 3 | INTERNAL |

Checks: INTERNAL tree = 84 leaves, EXTERNAL tree = 10 leaves. A one-off node/regex extraction is fine, but commit the
resulting plain JS array, not a script.

`js/mock/roles.js`: `{ id, name, roleType, PermissionIds, createdAt, updatedAt, deletedAt: null }`. Seed with the backend ids
(`AppConstants.ts:34-39`): Admin (INTERNAL, all internal ids, protected), Sales, Warehouse (INTERNAL),
Customer Creator, Customer Approver (EXTERNAL). Add about 8 more (mixed types, some with no accounts) so there are 13 rows = 2 pages and
deletable roles. `get()` derives `permissions` from `mock/permissions.js`.

## Business logic to port
- `buildPermissionTree` (`backend-feat-166/src/helpers/PermissionTreeHelper.ts:93-130`) → port verbatim to
  `js/pages/master-data/role-permission-logic.js` (plain JS: `toKeySegment`, `getOrCreateChild`, `mapNode`). Use it
  from `api/permissions.js`. Exporting it from the pages folder is acceptable: the api imports it, and nothing else does.
- `collectImpliedPermissionCodes` (`backend helpers/PermissionPolicyHelper.ts` after line 36): transitive closure over `implies`. Port it into
  the same logic file.
- Tree check state: `leafIds(node)`, `nodeState(node, checkedSet)` → `"checked"|"indeterminate"|"unchecked"`,
  `toggle(node, checkedSet, on)`. Keep the checked state as a `Set` of leaf ids, and re-render the tree (or update
  `checked/indeterminate` props) on every change. Add a tiny assert self-check for `nodeState` (node with 2 leaves, 1 checked
  → indeterminate).

## Basecoat mapping notes
- AntD `Tree checkable showLine defaultExpandAll` → nested `<ul>` with `<details open><summary>` per group. Each row:
  `<label class="flex items-center gap-2"><input type="checkbox" class="input" data-key="key__…">label</label>`.
  Set `indeterminate` via JS (no attribute). Draw lines with `border-l pl-6` on child lists. Use chevron icon `chevronDown`
  in the summary.
- Description tooltip: `title` attribute on an info icon, or Basecoat `data-tooltip`. Add an `info` icon key to `lib/icons.js` (append-only).
- `Card` with icon + separator → `.card > header` (icon + `h2`) + `section`.

## Acceptance checklist
- [ ] Add: before a type is picked, the red `Please select role type to continue.` box shows. Picking Internal shows 5 roots,
      84 leaves, expanded. External shows Order + Settings only (10 leaves).
- [ ] Checking `Master Data` checks all 36 leaves. Unchecking one makes `Master Data` and `Truck` indeterminate.
- [ ] Save sends only leaf ids. Implied ids are added (e.g. `master_data.truck.create` brings in `master_data.truck.read`),
      which is visible in Detail afterwards.
- [ ] Switching role type clears checks.
- [ ] Empty name → `Please enter Name`. Spaces only → `Role name cannot be empty`. Duplicate name → error toast.
- [ ] Edit: Role Type disabled, tree pre-checked, toast `Role Updated Successfully`.
- [ ] Detail: everything read-only, title = role name.
- [ ] List: search debounced, type filter, `CREATED AT` formatted. Deleting Admin or an assigned role shows the backend messages.
- [ ] Permission-gated buttons hide. Direct `/add` without `master_data.role.create` → 403.

## Out of scope / deviations / open questions
- `id = code` for permissions (backend uses UUID v5). Pages never show ids, so no visible difference.
- Selection reset on role-type change is a deliberate fix (see Add).
- Detail tree is disabled (the source leaves it clickable, which has no effect).
- The `label_` filter in `add/route.tsx:46-48` is dead code (keys use `key__`). Ignore it.


## Mock data correction — 2026-12-05

~~Seed Admin, Sales, Warehouse, Customer Creator, Customer Approver plus about 8 more roles (13 rows, 2 pages).~~
Struck 2026-12-05: invented data. `js/mock/roles.js` now holds only the 3 roles a fresh backend seeds
(`backend-feat-166/seeders/20260115000001-seed-roles.js`): Admin (every INTERNAL / BOTH permission, as
`SyncPermissionsUseCase` grants), Customer Creator and Customer Approver (permissions from
`SEEDED_ROLE_PERMISSION_CODE_MAP`, `tests/fixtures/rbac.ts`). Sales / Warehouse are `ROLE_ID` constants only. The
role list is one page now; create roles in the screen to test paging. User-guide "Visible to roles" therefore lists
Admin only (no seeded customer role holds `settings.user_guide.read`).


## Notification Settings · 2026-12-15

- [x] Open `/master-data/role-management/notifications` from Role Management with `master_data.role.read`.
- [x] Preselect eligible order events for each role. Show unavailable events as a dash.
- [x] Require `master_data.role.update` to save or restore defaults. Persist opt-outs with the role.
- [x] Verify save, reload and restore defaults in Chrome at 1440×900.
