# User Management

| | |
|---|---|
| Menu path | `/master-data/user-management` (sidebar group: Master Data) |
| Visible to | INTERNAL |
| Permission | `master_data.account.read` (route guard) |
| Work package | WP-1 |
| Depends on | WP-0 `filter-bar.js` (debounced search); existing `confirm.js`, `data-table.js`, `page-title.js`, `status-badge.js`, `lib/form.js`; `api.roles` (role-management, same WP) |
| Size | 743 source LOC — Low |
| Status | Implemented; API/logic/module checks PASS; browser NOT RUN (environment blocks Chrome). See [verification](../../testing/wp1-wp2-checks.md). |

## Routes

| Hash path | Page file (fe-html/js/pages/...) | Source (fe-feat-166/app/routes/...) | Permission |
|---|---|---|---|
| `/master-data/user-management` | `master-data/user-list.js` | `_dashboard.master-data.user-management._index/` | `master_data.account.read` |
| `/master-data/user-management/add` | `master-data/user-form.js` (default export = add page; also exports `renderUserForm`) | `…user-management.add/{route,user-form}.tsx` | `master_data.account.create` |
| `/master-data/user-management/:id` | `master-data/user-detail.js` | `…user-management.$id._index/route.tsx` | `master_data.account.read` |
| `/master-data/user-management/:id/edit` | `master-data/user-edit.js` | `…user-management.$id.edit._index/route.tsx` | `master_data.account.update` |

Register `/add` **before** `/:id` in `js/routes.js` (first match wins).

## Screens

### List (`_index/route.tsx`, `user-list.tsx`, `user-list-filter.tsx`)
- Title `User Management`, description `Control access, roles, and permissions to keep your system secure.`.
  Action `Add New User` (plus icon) if `master_data.account.create` → `/add`.
- Filters (`user-list-filter.tsx:23-61`, hook `hooks/useMasterDataUserManagementSearchParams.tsx`). Any change sets `page=1`.
  - Status button-group `All | Active | Inactive` → `status` (`ALL` = no filter), replace history.
  - Search input, placeholder `Search User`, search icon prefix, clearable, debounce 500 ms → `search` (matches
    `fullName` OR `email`, LIKE).
  - Role select, placeholder `All Roles`, clearable, min-width 200 → `roleId`. Options come from
    `api.roles.list({ roleType: "INTERNAL", page: 1, pageSize: 100 })`, label `name`, value `id`.
- Columns (exact, `user-list.tsx:48-164`):
  1. checkbox column (header + row checkbox). Purely visual in the source (no handler). Render a disabled-looking
     checkbox, or skip it (see deviations).
  2. `#` = `(page-1)*pageSize + index + 1`, width 48.
  3. `NAME` = `fullName`. 4. `EMAIL` = `email`. 5. `ROLE` = `Role.name`.
  6. `STATUS` = badge: ACTIVE green, everything else **red** (unlike Truck, where it is grey). Label is capitalized. Extend
     `status-badge.js` with an opt-in destructive variant (e.g. `statusBadge(s, { inactive: "destructive" })`) in WP-0, or
     render `.badge[data-variant=destructive]` locally.
  7. `ACTIONS` centered: Detail (eye) → `/:id`. Edit (pencil) if `master_data.account.update`. Delete if
     `master_data.account.delete`.
- Delete confirm: `Delete Confirmation` / `Are you sure you want to delete this item? This action cannot be undone.` /
  `Confirm`. Success `User Deleted Successfully` / `The user has been deleted.`. Error `Unable to Delete User` /
  `message || "Failed to delete user. Please try again."`.
- List always sends `accountType: "INTERNAL"` (only accounts with `CustomerId == null`).

### Add (`add/route.tsx`, `add/user-form.tsx`)
- Title `Add New User`, back, breadcrumb `MASTER DATA › USER MANAGEMENT › ADD NEW USER`.
- 2-column grid, Save right-aligned. `autocomplete="off"` on the form.

| Label | name | Input | Required | Messages (exact) | Options |
|---|---|---|---|---|---|
| Name | `fullName` | text, `Enter User's Name` | yes | `Please enter user name` | — |
| Email | `email` | email, `Enter User's Email` | yes | `Please enter user email`; invalid → `Please enter valid email` | — |
| Role | `RoleId` | select, `Select User's Role` | yes | `Please select role` | `api.roles.list({roleType:"INTERNAL",page:1,pageSize:100})` |
| Status | `status` | select, `Select Status` | yes | `Please select status` | `ACTIVE` Active, `INACTIVE` Inactive |
| Password (edit: `New Password`) | `password` | password, `Enter User's Password`, `autocomplete=new-password` | add only | `Please enter password`; `Password must be at least 8 characters`; pattern `^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$` → `Password must include uppercase, lowercase, number, and special character` | help text in edit: `Leave blank to keep current` |
| Confirm Password | `confirmPassword` | password, `Enter User's Confirm Password` | add only | `Please confirm password`; mismatch → `The two passwords do not match` | — |

  Native constraints cover required/email/minlength/pattern. AntD shows **both** the min and pattern errors, but one
  message per field is enough. Check `minlength` first (`tooShort`), then `pattern` (`patternMismatch`). The
  confirm-match check is custom: call `setCustomValidity` before `validate(form)`. `lib/form.js` reads
  `el.validationMessage`, so the custom message shows. Re-check confirm whenever `password` changes (`dependencies`).
  Password/eye toggle: optional (`Input.Password` has one). Use an `input-group` with an eye button if cheap.
- Submit → `api.accounts.create({ email, password, confirmPassword, fullName, RoleId, status })`.
  Success `User Created Successfully` / `The new user has been added to the system.` → list.
  Error `Error Creating User` / `message` (fallback `Failed to create user.`).

### Detail (`$id._index/route.tsx`)
- Title = `fullName`, breadcrumb last item = `fullName`, document title `Detail User`.
- Same form, all disabled, prefilled `fullName, email, RoleId, status`. Password fields stay empty. `isEdit` is true
  (fullName present), so the label reads `New Password` with the `Leave blank to keep current` hint. Save is disabled.

### Edit (`$id.edit._index/route.tsx`)
- Title `Edit User`, breadcrumb `… › EDIT USER`. Prefilled. Password optional.
- Payload = `{ fullName, email, RoleId, status }`, plus `password`, `confirmPassword` only when **both** are filled (`:62-67`).
- Success `User Update Successfully` / `User has been update to the system.` (sic, keep). Error `Error Updating User`
  / `message` (fallback `Failed to update user.`). Navigate to list.

Loading: `.skeleton` while `get` runs (source `<Loading />`). Empty table text `No data`.

## Data (mock API)

Source calls: `queries.users.list({page,pageSize,search,status,accountType:"INTERNAL",roleId})` → SDK sends `RoleId`.
`queries.users.detail(id)`, `apiClient.account.v1AccountPost`, `v1AccountIdPatch`, `v1AccountIdDelete`,
`queries.roles.list({roleType:"INTERNAL",page:1,pageSize:100})`.

**Ownership:** this menu owns `js/api/accounts.js` + `js/mock/accounts.js`, registered as `api.accounts`. Do not reuse
`mock/users.js`: it holds the login accounts (auth, foundation). Customer-management (WP-2) manages EXTERNAL accounts, so the same
api serves both. It filters by `CustomerId` / `accountType`, and WP-2 can add functions (append-only).

`api.accounts`:
- `list({ page=1, pageSize=10, search, status, RoleId, CustomerId, accountType })` → `{ data, meta }`. Rules from
  `backend usecases/account/ListAccountsUseCase.ts:45-75`: INTERNAL = `CustomerId == null`; EXTERNAL = `CustomerId != null`;
  search on fullName/email (case-insensitive contains); order `createdAt DESC`.
- `get(id)` → record incl. `Role {id,name}`, `Customer` (null for internal), `Projects` (`[]`).
- `create(payload)`: reject a duplicate email with `email '<value>' already exists` (`ValidationHelper.ts:22`, `locales/en.json:103`).
  Fill `Role` from `api.roles` mock data (import `mock/roles.js` read-only).
- `update(id, payload)`: same email check excluding self. Ignore the password, never store it in the list output.
- `remove(id)`: guards → id of the logged-in user (`auth.user.id`) → `You cannot delete your own account.`; protected
  seeded admin → `This account is protected and cannot be deleted.` (`locales/en.json:347-348`).

`js/mock/accounts.js` record: `{ id: string, fullName, email, RoleId, Role: { id, name }, CustomerId: string|null,
Customer: null|{ id, company, registrationNumber }, status: "ACTIVE"|"INACTIVE", createdAt, updatedAt, deletedAt: null }`.
Seed 14 internal accounts (2 pages), spread over the internal roles Admin/Sales/Warehouse plus extras, both statuses, one
protected admin. Add 3 external ones (`CustomerId` set) so the INTERNAL filter is visibly applied. WP-2 may add more.

## Business logic to port
Only the password pattern and the conditional password payload. No `app/lib` helpers.

## Basecoat mapping notes
- `Segmented` → `.button-group` (same as `truck-list.js`). The role filter is a native `select.select`. The "clear" choice is an
  `All Roles` option with value `""`.
- `Input.Password` → `input type=password` (optional eye toggle via `input-group`).
- Checkbox column: `input type=checkbox class="input"`, no behavior.

## Acceptance checklist
- [ ] Search waits 500 ms and updates `?search=`. Status and role update the URL and reset to page 1. Reload keeps all three.
- [ ] Role filter lists only INTERNAL roles. Choosing one filters rows.
- [ ] Only internal accounts appear (seeded external ones never show).
- [ ] `#` keeps counting on page 2 (11, 12, …).
- [ ] Inactive badge is red, active is green.
- [ ] Add: empty submit shows the 6 messages. Weak password shows the pattern/length message. Mismatch shows `The two passwords do not match`.
- [ ] Duplicate email shows `Error Creating User` with the backend text.
- [ ] Edit with blank passwords saves without changing the password. Toast `User Update Successfully`.
- [ ] Deleting your own / the protected account shows the error toast. A normal delete removes the row.
- [ ] Buttons hide without `master_data.account.create/update/delete`. Direct `/add` without create → 403.

## Out of scope / deviations / open questions
- Checkbox column has no bulk action in the source. Render it inert, or drop it and list that as a deviation. Ask the owner.
- Mock passwords are not used for login (login uses `mock/users.js`). Unifying the two is out of scope.
- Coordinate with the customer-management doc: it must call `api.accounts` (this file), not create its own accounts mock.


## Mock data correction — 2026-12-05

~~Spread internal accounts over Admin / Sales / Warehouse plus extras.~~ Struck 2026-12-05: those roles are not seeded.
Internal accounts use Admin (the only seeded internal role); customer accounts alternate Customer Creator / Customer
Approver. See [role-management.md](role-management.md#mock-data-correction--2026-12-05).
