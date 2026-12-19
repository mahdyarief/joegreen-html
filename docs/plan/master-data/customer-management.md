# Customer Management

| | |
|---|---|
| Menu path | `/master-data/customer-management` (sidebar group: Master Data) |
| Visible to | INTERNAL |
| Permission | `master_data.customer.read` (route guard) |
| Work package | WP-2 |
| Depends on | WP-0 `modal.js` (BC import), `filter-bar.js` (search + status), `lib/format.js` (date). Other APIs: `api.projects` (project-management doc, same group), `api.roles` (role-management, WP-1) |
| Size | 2684 LOC source (≈2440 without the debug file), complexity Med |
| Status | Implemented; API/logic/module checks PASS; browser NOT RUN (environment blocks Chrome). See [verification](../../testing/wp1-wp2-checks.md). |

Source root below: `fe-feat-166/app/routes/` (abbreviated `cm.` = `_dashboard.master-data.customer-management.`).

## Routes

Register in `js/routes.js` in this order (static before `:id`, `users/add` before `users/:userId`).

| Hash path | Page file to create (fe-html/js/pages/...) | Source | Permission |
|---|---|---|---|
| `/master-data/customer-management` | `master-data/customer-list.js` | `cm._index/route.tsx` | `master_data.customer.read` |
| `/master-data/customer-management/add` | `master-data/customer-add.js` | `cm.add/route.tsx` | `master_data.customer.read` |
| `/master-data/customer-management/:id` | `master-data/customer-detail.js` | `cm.$id._index/route.tsx` | `master_data.customer.read` |
| `/master-data/customer-management/:id/edit` | `master-data/customer-edit.js` | `cm.$id.edit._index/route.tsx` | `master_data.customer.update` |
| `/master-data/customer-management/:id/users/add` | `master-data/customer-user-add.js` | `cm.$id.users.add/route.tsx` | `master_data.customer.create` |
| `/master-data/customer-management/:id/users/:userId` | `master-data/customer-user-detail.js` | `cm.$id.users.$userId._index/route.tsx` | `master_data.customer.read` |
| `/master-data/customer-management/:id/users/:userId/edit` | `master-data/customer-user-edit.js` | `cm.$id.users.$userId.edit._index/route.tsx` | `master_data.customer.update` |

Shared, not routed: `master-data/customer-form.js` (from `cm.add/customer-form.tsx`), `master-data/customer-user-form.js`
(from `cm.$id.users.add/customer-user-form.tsx`), `master-data/customer-bc-import-modal.js` (from `cm._index/bc-customer-import-modal.tsx`).

Note the guard mismatch kept from source: user add/edit routes guard on `master_data.customer.create/update`, but the
buttons that lead there check `master_data.account.create/update` (`cm.$id._index/users/index.tsx:101,214`). Keep both as is.

## Screens

### 1. Customer List — `cm._index/route.tsx`
- `document.title` "Customer List | JOE Green". Title "Customer List", description "View and manage customer information, history, and interactions seamlessly." (`route.tsx:67-73`). No back link. **No "Add Customer" button.**
- Header actions, both only if `auth.has("settings.system_setting.manage")` (`route.tsx:76`):
  - "Import From BC" (icon cloud-download, tooltip/`title` "Select specific customers from Business Central") → opens BC import modal (screen 1a).
  - "Sync From BC" (icon refresh, `title` "Pull all customers from Business Central"). Disabled while `syncStatus.counts.waiting + active > 0`, while request pending, and for 30 s after success (`SYNC_SUCCESS_COOLDOWN_MS`, `route.tsx:15,52-63,91-95`; clear the timer in page cleanup). Success toast "Customer sync queued" / "Customer sync from BC has been added to the queue."; error toast "Unable to queue customer sync" / `err.message` or "Failed to queue customer sync. Please try again." (`route.tsx:101-115`). After success re-fetch sync status and the list.
- Filters (`customer-list-filter.tsx`, URL query via `setQuery`, every change resets `page`):
  - Status button-group "All" / "Active" / "Inactive" → `status` = `ACTIVE`/`INACTIVE`, absent = ALL (`:6,18-25`, hook `:8,16`).
  - Search input, placeholder "Search Customer", search icon, clearable, debounce 500 ms → `search` (`:12-14,33-39`).
  - Pagination `page` (default 1), `pageSize` (default 10) (hook `:5-6`).
- Table (`customer-list.tsx:33-151`):

| Title | Field | Render |
|---|---|---|
| `#` | — | `(page-1)*pageSize + index + 1` |
| `CUSTOMER NO.` | `registrationNumber` | text |
| `PIC NAME` | `name` | text |
| `COMPANY` | `company` | text |
| `PHONE` | `phone` | value or `-` |
| `EMAIL` | `email` | value or `-` |
| `STATUS` | `status` | `statusBadge()` (ACTIVE green, else red/secondary) |
| `ACTIONS` (center) | — | icon buttons below |

- Row actions (outline `icon-sm`, `title` = label): "Detail" (eye) → `/:id`; "Projects" (folder/box icon, `master_data.customer.read_projects`) → `/:id?tab=Projects`; "Users" (users icon, `master_data.customer.read_users`) → `/:id?tab=Users`; "Edit" (pencil, `master_data.customer.update`) → `/:id/edit` (`:87-147`). No delete.
- Loading: skeleton rows; empty: dataTable default "No data".

### 1a. BC import modal — `bc-customer-import-modal.tsx` (rendered by the real route, `route.tsx:128`)
- `openModal({ title: "Import Customer From BC", size: "xl" })` (width 1100, `:357-362`). While importing: no close by X/Esc/backdrop, "Close" disabled (`:346-347,360-364`). Close resets form, rows, selection, stops polling.
- Search form (2-col grid): "Customer No." placeholder "C-00001" → `customerNo`; "Customer Name" placeholder "Customer name" → `customerName`; "Business Reg. No." placeholder "Business reg. no." → `businessRegistrationNumber`; primary button "Search" (search icon) (`:417-465`). Values trimmed; all empty → error toast "Unable to Search BC Customers" / "Fill at least one search field." (`:78-83,176-183,202-208`). Helper text (orange, xs): "* Customer No. uses prefix search. Customer Name and Business Reg. No. use case-insensitive partial search in Business Central." (`:467-470`).
- Counter right-aligned "`{n}`/5 selected" (`:509-513`, `MAX_IMPORT_SELECTION = 5`).
- Table with a leading checkbox column, client-side pagination 10 (`:300-344,515-535`): `CUSTOMER NO.` (`no`), `CUSTOMER NAME` (`name` or `-`), `BUSINESS REGISTRATION NO.` (or `-`), `EMAIL` (or `-`), `PHONE` (`phoneNo` or `-`), `STATUS` with help icon `title` = "New: This BC customer does not exist in E-Ordering yet and can be selected for import. Imported: This BC customer already exists in E-Ordering and cannot be selected for import." → badge "Imported" (blue/info) or "New" (secondary). Checkbox disabled when busy, no `no`, `localStatus.isImported`, or 5 already selected and row not selected.
- Footer: "Close" (outline), "Import Selected" (primary, disabled when 0 selected or busy) (`:363-409`). Flow (`:372-405`, `:223-298`):
  1. `api.customers.bcImport({ customerNos })`. Error → "Unable to Import Customers" / message or "Failed to import selected customers.". No `jobId` → warning "Import Submitted" / "Import was submitted but no job status was returned.", refresh list.
  2. Info toast "Importing Customers" / "Selected BC customers are being imported."; poll `api.customers.bcImportStatus(jobId)` immediately then every 5 s, timeout 60 s.
  3. Finished + `state` `failed` → error "Import Failed" / `failedReason` or "BC customer import failed. Please try again."; `unknown` → "Unable to Confirm Import Status" / "The import job status is no longer available. Please refresh or search again to confirm the customer data.".
  4. Finished OK → clear rows + selection, refresh list; toast "Import Completed" (success) or "Import Completed With Notes" (warning if missing/conflicted/skipped/failed > 0), description `Found X, synced X, merged X, missing X, conflict X, skipped X, failed X` (`getImportResultSummary`, `:98-129`); no summary → "BC customer import has finished processing.".
  5. Poll error → "Unable to Check Import Status" / message or "Failed to check import status."; timeout → warning "Import Still Processing" / "The import is taking longer than expected. Please refresh the customer list in a moment.".
- Skip the Debug button + scenario select (`:471-506`, `bc-customer-import-debug.ts`).

### 2. Add Customer — `cm.add/route.tsx` (creation is disabled)
- Title "Add Customer", back link (history back → use `/master-data/customer-management`). `document.title` "Add Customer Disabled".
- Body: `.empty` / card with info icon, heading "Customer Creation Is Disabled", text "Customer data is managed from Business Central. Use Import From BC on the customer list to add customers.", primary button "Back to Customer List" → `navigate("/master-data/customer-management", { replace: true })` (`:26-44`). No form.

### 3. Customer Detail — `cm.$id._index/route.tsx`
- Title = `customer.company` (empty while loading), back link to list. `document.title` "Detail Customer". Loading: skeleton (`:39`).
- Tabs (`customer-management-detail-list-filter.tsx`, button-group or `.tabs`), query `tab`: "Overview" (default, removes `tab`), "Projects (`{projectCount}`)" only with `master_data.customer.read_projects`, "Customer Users (`{accountCount}`)" only with `master_data.customer.read_users`; counts with `toLocaleString()`. Tab values `Overview`/`Projects`/`Users` (capitalized, as used by list row actions). Switching tab **replaces the whole query** (drops users filters) (`hooks/useCustomerManagementTabs.ts:17-25`).
- Overview: `customerForm({ values, readonly: true })` — all fields disabled, no Save.
- Projects tab (`projects/index.tsx`): `api.projects.list({ customerId, page: 1, pageSize: 100 })`, no pagination, no filters. Columns: `#` (index+1), `PROJECT CODE` (`code`), `PROJECT NAME` (`name`), `STATUS` (statusBadge), `BSO STATUS` (badge via `getProjectBsoStatusLabel/Color` from project-management logic: IN_PROGRESS "In Progress" green, COMPLETED "Completed" orange/warning, else `-`), `#USERS` (`accountCount`, right), `#PRODUCTS` (`allowedProductCount`, right), `UPDATED AT` (`DD MMM YYYY`, right, muted), `ACTIONS`: "Detail" → `/master-data/project-management/:id`; "Customer Users" (`master_data.project.read_customer_users`) → `...?tab=customer-users`; "Allowed Products" (`master_data.project.read_allowed_product`) → `...?tab=allowed-products`; "Edit" (`master_data.project.update`) → `/master-data/project-management/:id/edit` (`:43-171`).
- Users tab (`users/index.tsx`), query: `search`, `role`, `status`, `page`, `pageSize` (hook `useCustomerManagementUserSearchParams.tsx:5-9`, change resets page):
  - Search placeholder "Search User" (debounce 500 ms); select "All Roles" (options `api.roles.list({ roleType: "EXTERNAL", page: 1, pageSize: 100 })` name/id, value → `role`); select "All Status" (Active/Inactive → `ACTIVE`/`INACTIVE`) (`:62-100`).
  - Right: "Add User" (plus, `master_data.account.create`) → `/:id/users/add` (`:101-117`).
  - Columns: `#` (page offset), `NAME` (`fullName`), `EMAIL`, `ROLE` (`Role.name`), `PROJECT` (comma-separated bold links to `/master-data/project-management/:projectId`, `:143-168`), `STATUS` (statusBadge), `ACTIONS`: "Detail" (`master_data.account.read`) → `/:id/users/:userId`; "Edit" (`master_data.account.update`) → `.../edit`; "Delete" (destructive, `master_data.account.delete`) → `confirm({ title: "Delete Confirmation", description: "Are you sure you want to delete this item? This action cannot be undone.", action: "Confirm" })` (`components/confirm-action.tsx:20-36`) → `api.customers.removeUser(userId)`; success "User Deleted Successfully" / "The user has been removed from this customer."; error "Unable to Delete User" / message or "Failed to delete user. Please try again." (`:234-269`). Reload table after success.

### 4. Edit Customer — `cm.$id.edit._index/route.tsx`
- Title "Edit Customer", back link to list. `document.title` "Edit Customer". Form = customer form with `isBcLinked = true` **always** and `requireEmail = false` (`:69-70`): only "Other Details" and "Status" editable.
- Submit sends only `{ otherDetails: values.otherDetails ?? "", status }` (`:72-75`) → `api.customers.update(id, payload)`. Success "Customer Update Successfully" / "Customer has been update to the system." → navigate to list. Error "Error Updating Customer" / message or "Failed to update customer." (`:78-92`). Keep the typos.

### Customer form — `cm.add/customer-form.tsx` (2-col grid, Save button bottom-right, `.btn` label "Save")

| Label | name | Input | Required | Disabled when |
|---|---|---|---|---|
| Customer No. | `registrationNumber` | text, ph "Enter Customer No." | only if not BC-linked | readonly or BC-linked |
| Business Registration No. | `businessRegistrationNumber` | text, ph "Business Registration No." | no | always |
| PIC Name | `name` | text, ph "Enter PIC Name" | if not BC-linked | readonly or BC-linked |
| Company | `company` | text, ph "Enter Company Name" | if not BC-linked | readonly or BC-linked |
| Phone | `phone` | text, ph "Enter Phone Number" | no | readonly or BC-linked |
| Email | `email` | email, ph "Enter Email" | `requireEmail && !BC` + email format | readonly or BC-linked |
| Full Address | `fullAddress` | textarea rows 4, ph "Enter Full Address" | no | readonly or BC-linked |
| Other Details (e.g Block / Unit No., Landmarks) | `otherDetails` | textarea rows 4, ph "Enter Other Details" | no | readonly only |
| Postal Code | `postalCode` | text, ph "Enter Your Postal Code" | no | readonly or BC-linked |
| Status | `status` | select, ph "Select Status", options Active/Inactive (`ACTIVE`/`INACTIVE`) | yes | readonly only |

Source rules have no custom messages (AntD default "'status' is required"); use "Please select status" style messages via `validate()` — only Status is required in every reachable screen. Readonly (detail) hides nothing but disables all fields; Save button is rendered disabled (`:46,145-154`) — render it hidden instead (minor deviation).

### 5. Add / Detail / Edit Customer User — `cm.$id.users.*`
- Add: title "Add New User", `document.title` "Add New User". Detail: title = `user.fullName`, `document.title` "Detail User", readonly form. Edit: title "Edit User", `document.title` "Edit User". Back link → `/master-data/customer-management/:id?tab=Users`. Load customer (`api.customers.get(id)`) for the project options; detail/edit also load `api.customers.getUser(userId)`; skeleton while either is pending.
- Form (`customer-user-form.tsx:82-175`), `isEdit = Boolean(initialValues.fullName)` (true for detail and edit):

| Label | name | Input | Required | Validation message (exact) | Options |
|---|---|---|---|---|---|
| Name | `fullName` | text, ph "Enter User's Name" | yes | "Please enter user name" | — |
| Email | `email` | email, ph "Enter User's Email", autocomplete off | yes | "Please enter user email" / "Please enter valid email" | — |
| Role | `RoleId` | select, ph "Select User's Role" | yes | "Please select role" | `api.roles.list({ roleType: "EXTERNAL", page: 1, pageSize: 100 })` |
| Status | `status` | select, ph "Select Status" | yes | "Please select status" | Active `ACTIVE`, Inactive `INACTIVE` |
| Project | `ProjectIds` | multi-select, ph "Select Project(s)", clearable | no | — | `customer.Projects` (name/id) |
| (empty grid cell) | | | | | |
| Password / "New Password" when isEdit | `password` | password, autocomplete new-password, ph "Enter User's Password", help "Leave blank to keep current" when isEdit | `!isEdit` | "Please enter password"; "Password must be at least 8 characters"; "Password must include uppercase, lowercase, number, and special character" (regex `^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{8,}$`, only when non-empty) | — |
| Confirm Password | `confirmPassword` | password, ph "Enter User's Confirm Password" | `!isEdit` | "Please confirm password"; "The two passwords do not match" (when non-empty and ≠ password) | — |

- Add submit → `api.customers.createUser({ CustomerId: id, email, password, confirmPassword, fullName, RoleId, status, ProjectIds })`; success "User Created Successfully" / "The user has been successfully added to this customer." → `/:id?tab=Users`; error "Error Creating User" / message or "Failed to create user." (`cm.$id.users.add/route.tsx:58-88`).
- Edit submit → `api.customers.updateUser(userId, values)`; include `password`/`confirmPassword` only when both filled; success "User Updated Successfully" / "The user’s information has been updated for this customer." (curly apostrophe) → `/:id?tab=Users`; error "Error Updating User" / message or "Failed to update user." (`edit._index/route.tsx:75-100`).

## Data (mock API)

Source calls: `queries.customers.list({ page, pageSize, search, status })`, `queries.customers.detail(id)` (+ `_ctx.projects({page:1,pageSize:100})`, `_ctx.users({page,pageSize,search,status,roleId})`) (`app/queries/customers.ts`); `apiClient.customer.v1CustomerIdPatch`; `apiClient.account.v1AccountPost / v1AccountIdPatch / v1AccountIdDelete`; `queries.users.detail(userId)` (`v1AccountIdGet`); `queries.roles.list({ roleType: "EXTERNAL", page: 1, pageSize: 100 })`; `queries.bcIntegration.customerSyncStatus()`, `enqueueBcCustomerSync()`, `searchBcCustomers({ ...filters, limit: 50 })`, `importBcCustomers({ customerNos })`, `queries.bcIntegration.customerImportStatus(jobId)` (`app/queries/bc-integration.ts:77,140,204,223,275`).

`js/api/customers.js` (new, owned here). Lists return the PLAN contract `{ data, meta }` via `paginate` (backend's `{ records, count }` is already unwrapped by the source queries):

| Function | Returns |
|---|---|
| `list({ search, status, page, pageSize })` | `{ data: Customer[], meta }`; search case-insensitive over `registrationNumber`, `name`, `company`, `email` |
| `get(id)` | Customer + `projectCount`, `accountCount`, `Projects: [{ id, code, name, status, bsoStatus }]` derived from `mock/projects.js` (by `customerId`) and `customerUsers`; `fail("Customer not found")` |
| `update(id, { otherDetails, status })` | updated Customer (sets `updatedAt`) |
| `dropdown({ search })` | `[{ id, company }]` of ACTIVE customers, search over `company` — used by project-management filter/form |
| `listUsers(customerId, { search, status, roleId, page, pageSize })` | `{ data: CustomerUser[], meta }`; search over `fullName`, `email` |
| `getUser(userId)` | CustomerUser; `fail("User not found")` |
| `createUser(payload)` | CustomerUser; `fail("Email already exists")` on duplicate email; builds `Role` and `Projects` from ids |
| `updateUser(userId, payload)` | CustomerUser (password not stored back in reads) |
| `removeUser(userId)` | `{ ok: true }` |
| `syncStatus()` | `{ queueName: "BC_MASTER_PULL_SYNC", syncDomain: "CUSTOMER", isQueuedOrRunning, counts: { waiting, active, delayed } }` |
| `syncFromBc()` | `{ queueName, syncDomain, triggerType: "MANUAL", deduplicationId }`; mock: set `active: 1` for ~5 s then back to 0 |
| `bcSearch({ customerNo, customerName, businessRegistrationNumber, limit })` | `{ count, hasMore, limit, items: [{ no, name, businessRegistrationNumber, address, postCode, phoneNo, email, localStatus: { isImported, customerId, externalKey, deletedAt } }] }`; `no` prefix match, others contains, case-insensitive; `isImported` = a customer with that `registrationNumber` exists |
| `bcImport({ customerNos })` | `{ queueName: "BC_CUSTOMER_IMPORT", jobId, triggerType: "MANUAL", customerNos }`; pushes new customers immediately |
| `bcImportStatus(jobId)` | `{ jobId, state: "completed", isProcessing: false, isFinished: true, result: { summary: { foundCustomerNos, missingCustomerNos: [], synced, merged: 0, conflicted: 0, skipped: 0, failed: 0 } }, failedReason: null }` (first call may return `state: "active", isFinished: false` to exercise polling) |

`js/mock/customers.js` exports:
- `customers` — 14 rows. `{ id: number, registrationNumber: "C-00001", businessRegistrationNumber: string|null, company, name, email: string|null, phone: string|null, postalCode, fullAddress, otherDetails, status: "ACTIVE"|"INACTIVE", externalKey: string (all BC-linked), createdAt, updatedAt, deletedAt: null }`. Mix: ≥3 INACTIVE, ≥2 with null phone/email. Customer `id: 1` = company "PT Bangun Hijau" (matches foundation `mock/users.js` customer user, owner of projects 1 and 2).
- `customerUsers` — ≥12 rows for customer 1 (2 pages), 1–3 for a few others: `{ id: number, email, fullName, status, RoleId, CustomerId, Role: { id, name }, Customer: { id, company }, Projects: [{ id, name }], createdAt, updatedAt, deletedAt: null }`.
- `bcCustomers` — ~8 BC rows; 3 share `no` with existing `customers.registrationNumber` (Imported), rest New.

Decision: customer users live in `mock/customers.js` (not `mock/users.js`, which is the foundation auth list, and not user-management's mock) because this menu only needs accounts scoped to one customer; user-management (WP-1) lists accounts separately. If WP-1 later builds a shared `api/accounts.js`, switch `listUsers/getUser/createUser/updateUser/removeUser` to it.

Reuse:
- `api.projects` from project-management (same group) — needs `list({ customerId, page, pageSize, search, status })` returning records with `id, code, name, status, bsoStatus ("IN_PROGRESS"|"COMPLETED"), accountCount, allowedProductCount, updatedAt, customerId`. The project mock **extends** `fe-html/js/mock/projects.js` (keep ids 1, 2 and fields `id, name, bsoStatus`); give projects 1, 2 `customerId: 1`.
- `api.roles.list({ roleType: "EXTERNAL", page, pageSize })` from role-management (WP-1). `customerUsers[].RoleId` must use EXTERNAL role ids in that mock (coordinate; see open questions).

## Business logic to port

- `cm._index/bc-customer-import-modal.tsx:78-129` `normalizeSearchValues`, `getImportResultSummary` → inline in `customer-bc-import-modal.js`.
- `cm._index/route.tsx:40-63` sync disabled/cooldown rule → inline in `customer-list.js`.
- `cm.$id.users.add/customer-user-form.tsx:134-169` password regex + confirm match → inline in `customer-user-form.js` (custom check after `validate(form)`).
- `routes/_dashboard.master-data.project-management._index/project-bso-status.ts` → reuse the port from project-management (`getProjectBsoStatusLabel`, `getProjectBsoStatusColor`); do not duplicate.
- `app/lib/customer-source.ts` (`getCustomerSource(externalKey)` → `{ label: "BC"|"E-Ordering", color, isBcLinked }`) is **not used anywhere** in routes (grep): do not port; edit screen hard-codes `isBcLinked`.
- `components/allow-customer-edit-button.tsx` belongs to orders (`order-list.tsx:209`), not this menu.
- No third-party libs.

## Basecoat mapping notes

- Detail tabs: source uses AntD `Segmented` → `.button-group` with `aria-pressed` (as truck list status filter), not `.tabs`.
- Multi-select "Project": native `<select multiple class="select">` sized to options, or a checkbox list in a `.popover`; read with `form.querySelectorAll` / `FormData.getAll("ProjectIds")` (`values(form)` uses `Object.fromEntries(new FormData(form))` and keeps only the last value, `lib/form.js:22`).
- Password with visibility toggle (`Input.Password`) → `input type=password`; toggle optional.
- BC modal row selection → first column `<input type=checkbox class="input" data-no=...>` rendered by `dataTable` column `render`; client-side paging over the `items` array (render slice yourself, `paginate()` helper is fine).
- `Tooltip` on header buttons → `title` attribute (or Basecoat `data-tooltip`).
- Source Master Data breadcrumbs are implemented.
- `Result status="info"` (add page) → `.empty` block with info icon.

## Acceptance checklist

- [ ] List: no Add button; Import/Sync buttons only for `settings.system_setting.manage`.
- [ ] Status button-group and debounced search write `status` / `search` to the URL and reset `page`; reload keeps them; 14 rows → 2 pages.
- [ ] Phone/email null render `-`; status badges ACTIVE vs INACTIVE.
- [ ] Row Projects/Users buttons open detail with `?tab=Projects` / `?tab=Users`; hidden without `read_projects` / `read_users`.
- [ ] Sync From BC: success toast, button disabled during mock active job and 30 s cooldown; timer cleared on route leave.
- [ ] BC modal: empty search → "Fill at least one search field." toast; Imported rows not selectable; max 5 selected; counter updates; Import → info toast → "Import Completed" toast, list shows new customer; modal not closable while importing.
- [ ] `/add` shows "Customer Creation Is Disabled" + "Back to Customer List" (replace navigation).
- [ ] Detail: title = company; tab labels include counts; tabs hidden without permission; Overview form fully disabled.
- [ ] Projects tab: BSO badge "In Progress"/"Completed"; action buttons follow project permissions and link to project-management.
- [ ] Users tab: search/role/status filters in URL; Project column links; Delete confirm "Delete Confirmation" → success toast and row removed.
- [ ] Edit customer: only Other Details + Status enabled; payload only those two; toast "Customer Update Successfully"; back on list.
- [ ] User add: all required messages exact; weak password message; mismatch "The two passwords do not match"; success → `?tab=Users`.
- [ ] User edit: label "New Password" + "Leave blank to keep current"; empty password allowed; success toast with curly apostrophe.
- [ ] User detail: title = full name, all fields disabled, no Save.

## Out of scope / deviations / open questions

- Skip `cm._index/bc-customer-import-debug.ts` and the Debug UI in the modal (`:471-506`).
- Real BC sync/import is async on the backend; mock completes instantly (or after one poll). Polling interval/timeout still ported.
- Save button on readonly forms hidden instead of disabled.
- Open: role ids — role-management mock must expose ≥2 EXTERNAL roles (e.g. "Customer Admin", "Customer Staff"); agree ids before seeding `customerUsers`.
- Open: should `createUser` also make the new account able to log in (`mock/users.js`)? Proposed: no.
- Open: route guard vs button permission mismatch (customer.* vs account.*) is source behavior — confirm with owner.


## Requirement changes — 2026-12-05

- [x] (2026-12-06) **MD-03.3** Customer → Projects tab (exists, `customer-page.js:26`) links to project detail / edit; it provides customer-scoped access alongside Project Management (MENU.10). Done when: a project can be viewed and edited from its customer. Verified in the Journey 0 · 0.4 walk (Projects tab → Edit → load cap saved). Cap field: MD-03.1 in [project-management.md](project-management.md#requirement-changes--2026-12-05).


## Requirement changes — 2026-12-07 (MD-03)

- [x] (2026-12-07) ~~Seed Customer Management and BC customer lookup with the 188 staging customers referenced by at least one project.~~ Replaced the full owner list with 63 customers linked to the sampled projects on 2026-12-07. The earlier seed-1 upgrade still retains edits and owners for saved projects.
- [x] (2026-12-07) Check each sampled customer's postal code. Preserve its actual code, then fall back to the matching
  BC record or to a repeatable sample from `tb_bc_customers.postCode`. A mock sync with a blank code keeps the
  saved value. ~~Create Order uses the customer's code when the project postal code is blank.~~ Struck 2026-12-19
  (owner decision): it stays blank (ORD-10).
