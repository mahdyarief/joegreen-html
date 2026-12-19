# Project Management

| | |
|---|---|
| Menu path | `/master-data/project-management` (sidebar group: Master Data) |
| Visible to | INTERNAL |
| Permission | `master_data.project.read` (route guard) |
| Work package | WP-2 |
| Depends on | WP-0 `modal`, `filter-bar`, `lib/format.js`; `api.customers` (customer-management doc), `mock/products.js` (WP-1 product doc) |
| Size | 2917 source LOC (of which ~936 BC import modal + debug); complexity Med-High |
| Status | Implemented; API/logic/module checks PASS; browser NOT RUN (environment blocks Chrome). See [verification](../../testing/wp1-wp2-checks.md). |

Source root below: `fe-feat-166/app/routes/`. `PM` = `_dashboard.master-data.project-management`.

## Routes

| Hash path | Page file to create (fe-html/js/pages/...) | Source | Permission |
|---|---|---|---|
| `/master-data/project-management` | `master-data/project-list.js` (+ `project-bc-import.js` modal helper) | `PM._index/route.tsx`, `project-list.tsx`, `project-list-filter.tsx`, `bc-project-import-modal.tsx` | `master_data.project.read` |
| `/master-data/project-management/add` | `master-data/project-add.js` | `PM.add/route.tsx` | `master_data.project.read` (sic, `PM.add/route.tsx:49-52`) |
| `/master-data/project-management/:id` | `master-data/project-detail.js` (+ `project-customer-users.js`, `project-allowed-products.js` partials) | `PM.$id._index/**` | `master_data.project.read` |
| `/master-data/project-management/:id/edit` | `master-data/project-edit.js` (+ `project-form.js`) | `PM.$id.edit._index/route.tsx`, `PM.add/project-management-form.tsx` | `master_data.project.update` |

Register `/add` before `/:id` in `js/routes.js`. Shared logic: `master-data/project-bso-status.js` (see Business logic).

## Screens

### 1. List — `/master-data/project-management`

- Title "Project Management", description "Manage customer projects and allowed products." (`PM._index/route.tsx:67-73`). `document.title = "Project Management | JOE Green"`.
- Header actions, both only when `auth.has("settings.system_setting.manage")` (`route.tsx:76-124`):
  - **Import From BC** (outline btn, icon cloud-download, `title`="Select specific projects from Business Central") → opens BC import modal (§1a).
  - **Sync Projects From BC** (outline btn, icon refresh, `title`="Pull all projects from Business Central"). Disabled while `syncStatus.counts.waiting + active > 0`, while pending, or for 30 s after success (`SYNC_SUCCESS_COOLDOWN_MS`, `route.tsx:15,52-63`; clear the timer in page cleanup). Success toast `"Project sync queued"` / `"Project sync from BC has been added to the queue."`; error toast `"Unable to queue project sync"` / err.message or `"Failed to queue project sync. Please try again."` (`route.tsx:97-117`). After success reload list + sync status.
- Filters (`project-list-filter.tsx`, params hook `hooks/useMasterDataProjectManagementSearchParams.tsx:6-12`). Every filter change resets `page` to 1.
  - Status button-group: `All` / `Active` / `Inactive` → `status` = `ALL|ACTIVE|INACTIVE`, default `ALL` (`:12,60-67`).
  - Search input, placeholder "Search project name or code", search icon, debounce 500 ms → `keyword` (`:54-80`).
  - Select placeholder "BSO Status", options `In Progress`=`IN_PROGRESS`, `Completed`=`COMPLETED`, **default `IN_PROGRESS`**, no clear/All option (`:84-93`, hook `:10-11`).
  - Customer searchable select, placeholder "Search Customer", options `customer.company`, clearable; URL value `"<company>__<id>"` in param `customer` (`:14-48`, hook `:49-54`). Use Basecoat `.select` combobox fed by `api.customers.dropdown({ search })`.
- Table (`project-list.tsx:40-187`), pageSize default 10 (`page`, `pageSize` in URL):

| Title | Field | Render |
|---|---|---|
| `#` | — | `(page-1)*pageSize + index + 1` |
| `PROJECT` | `name` / `code` | name bold, line-clamp-2, `title` attr = name; below it `code` in muted xs; `-` when empty (`:46-62`) |
| `CUSTOMER` | `Customer.company` | text |
| `STATUS` | `status` | `statusBadge(status)` (ACTIVE green, else red/secondary) (`:67-83`) |
| `BSO STATUS` | `bsoStatus` | `bsoStatusBadge()` — label via `getProjectBsoStatusLabel`, COMPLETED = orange/warning, else green (`:84-93`) |
| `#USERS` | `accountCount` | right-aligned |
| `#PRODUCTS` | `allowedProductCount` | right-aligned |
| `UPDATED AT` | `updatedAt` | `DD MMM YYYY`, center, muted |
| `ACTIONS` | — | center, see below |

- Row actions (icon-sm outline buttons, `title`/`aria-label` = label, `:121-185`):
  - eye "Detail" → `#/master-data/project-management/:id` (always).
  - people "Customer Users" → `:id?tab=customer-users` — `master_data.project.read_customer_users`.
  - box-check "Allowed Products" → `:id?tab=allowed-products` — `master_data.project.read_allowed_product`.
  - pencil "Edit" → `:id/edit` — `master_data.project.update`.
- No delete action. Loading: skeleton rows. Empty: dataTable default.

#### 1a. Import Projects From BC modal (`bc-project-import-modal.tsx`, rendered by real route `route.tsx:128-131`)

- `openModal`, title "Import Projects From BC", width `min(1180px, calc(100vw - 32px))`; not closable while importing (`:427-433`). Closing resets form/results and stops polling (`:417-424`).
- Search form 2-col grid (`:482-549`), labels above inputs: `Project Code` (name `codePrefix`, ph "Project code"), `BSO No` (`bsoNoPrefix`, "BSO no"), `Project Name` (`projectName`, "Project name"), `Customer No.` (`customerNoPrefix`, "Customer no."); primary **Search** button (search icon). Values trimmed; all empty → error toast `"Unable to Search BC Projects"` / `"Fill at least one search field."` (`:243-279`). Search limit 50; drop rows without `no` (`:268`).
- Hint text (orange, xs): "* Project Code, BSO No, and Customer No. use prefix search. Project Name uses case-insensitive partial search in Business Central." (`:552-555`).
- Counter right-aligned: `${selected}/5 selected` (`:593-597`, `MAX_IMPORT_SELECTION = 5`).
- Results table, checkbox per row (key `no`), client pagination 10 (`:370-415, 598-632`): `PROJECT CODE` (`projectCode`||`-`), `BSO NO` (`no`), `PROJECT NAME` (`displayName || projectName || projectCode || no || "-"`), `CUSTOMER NO.` (`sellToCustomerNo`), `BSO STATUS` (bso badge, or red "Unknown" when null), `STATUS` with help tooltip (`:69-93`, texts in `PROJECT_STATUS_TOOLTIP` `:59-67`) → tag Imported(blue) / Completed(orange) / Unknown(red) / New(default) (`getProjectImportStatusTag :141-152`).
- Checkbox disabled when busy, when `getProjectImportDisableReason(row)` (`:128-138`) returns text (use as `title`), or when 5 already selected → title "Maximum 5 projects can be selected." (`:610-630`).
- Footer: **Close** (disabled while busy), primary **Import Selected** (disabled when none selected) (`:434-480`). Flow: import → no `jobId` → warning toast "Import Submitted" / "Import was submitted but no job status was returned."; else info toast "Importing Projects" / "Selected BC projects are being imported." then poll status every 5 s, timeout 60 s (`:55-56, 293-368`). Finished: `failed` → error "Import Failed" / failedReason or "BC project import failed. Please try again."; `unknown` → "Unable to Confirm Import Status" / "The import job status is no longer available. Please refresh or search again to confirm the project data."; else clear results and toast success "Import Completed" or warning "Import Completed With Notes" with description from `getImportResultSummary` (`:160-203`). Poll error → "Unable to Check Import Status" / "Failed to check import status."; timeout → warning "Import Still Processing" / "The import is taking longer than expected. Please refresh the project list in a moment.". Import error → "Unable to Import Projects" / "Failed to import selected projects.". Reload the list on finish/timeout.
- Skip the Debug button / scenario select (`:557-591`, gated by `VITE_BC_PROJECT_IMPORT_DEBUG_ENABLED`) and `bc-project-import-debug.ts`.

### 2. Add — `/master-data/project-management/add` (`PM.add/route.tsx`)

Static info page, no form. Title "Add Project", back link (history back). `document.title = "Add Project Disabled | JOE Green"`. Breadcrumb `MASTER DATA › PROJECT MANAGEMENT › ADD NEW PROJECT`. Centered `.empty` block with info icon, title "Project Creation Is Managed From Business Central", text "Projects are imported from BC Blanket Sales Orders. Use Import From BC or Sync Projects From BC on Project Management.", primary button "Back to Project Management" → `navigate("/master-data/project-management", { replace: true })` (`:13-44`). Not linked from the list.

### 3. Detail — `/master-data/project-management/:id` (`PM.$id._index/route.tsx`)

- Title = `project.name`, back link; breadcrumb `MASTER DATA › PROJECT MANAGEMENT › <NAME UPPERCASE>` (`:28-38`). `document.title = "Detail Project | JOE Green"`. Loading skeleton until loaded; not found → error toast + empty.
- Tab button-group (`project-management-detail-filter.tsx:29-51`), URL param `tab`, default `overview`, `replace: true`, switching drops all other query params: `Overview`; `Customer Users (${accountCount})` if `master_data.project.read_customer_users`; `Allowed Products (${allowedProductCount})` if `master_data.project.read_allowed_product`. Tab body also rechecks permission (`route.tsx:49-60`).

**Overview** (`partials/project-management-overview.tsx`): card "Project Information" (folder icon), label : value rows in 2-col grid (label column 220px, `-` when empty): `PROJECT CODE`, `BSO NO` (`bcBlanketOrderNo`), `BSO STATUS` (bso badge), `PROJECT NAME`, `CUSTOMER` (link `#/master-data/customer-management/<Customer.id>` text `${Customer.name} - ${Customer.company}`), `STATUS` (status badge); full-width: `SITE ADDRESS`, `POSTAL CODE`, `SHIP-TO CONTACT`, `NOTES`; divider; `CREATED AT`, `UPDATED AT` as `DD MMM YYYY HH:mm` (`:47-133`).

**Customer Users** (`partials/project-management-customer-users.tsx`), `canManage = auth.has("master_data.project.assign_account")` (`:121`):
- If canManage: right-aligned primary "Assign User" (plus icon) → modal (`:154-168`).
- Table from `project.Accounts`, no pagination (`:169-273`): `#`, `NAME` (`fullName`), `EMAIL`, `ROLE` (`Role.name`), `STATUS` (status badge), `ACTIONS`: eye "Detail" → `#/master-data/user-management/:accountId`; if canManage, destructive minus "Remove User" → unassign immediately (no confirm in source), success "User removed" / "Removed from the project successfully.", error "Remove failed" / message or "Unable to remove user from project." (`:228-266`). Reload project after.
- Modal "Assign User to Project", width 700 (`:275-318`), form (`:55-113`): `Project` disabled input = `${code} - ${name}`; `Customer` disabled input = `Customer.company`; `Customer Users` multi-select placeholder "Select User(s)", options = active users of the project's customer (page 1, size 100, status ACTIVE), label `${fullName} - ${Role.name}`, already-assigned options disabled. Buttons "Cancel", "Save". Submit `{ AccountIds }` → success "User Assigned Successfully" / "User has been assigned to this project.", close modal; error "Error Assigning User" / message or "Failed to assign user." (`:297-314`). Multi-select: Basecoat `.select` combobox with `multiple`, or a checkbox list inside the modal.

**Allowed Products** (`partials/project-management-allowed-product.tsx`), `canManage = auth.has("master_data.project.manage_allowed_product")`, `bsoLinked = Boolean(project.externalKey)` (`route.tsx:56-59`, partial `:483-511`):
- Card A "List of Product" — only when `canManage && !bsoLinked`. Card B "Allowed Products" — always; read-only when `!canManage` (`:496-508`).
- Each card: search input ph "Search code, name" (debounce 500 ms) + select ph "All Category" (`Panel`=`PANEL`, `Accessory`=`ACCESSORY`, clearable, w-200px) (`:18-21, 214-249`). State is local (not URL), pageSize 20 (`:73-78`).
- Card A starts collapsed: text "Click the search field above to browse and add products"; focusing search or changing category opens the table; a close (x-circle) button collapses it (`:221-247, 473-477`). (If `bsoLinked` the collapsed text is "Allowed products are generated from the linked BC Blanket Sales Order." — only reachable in card B logic; keep for parity.)
- Card A queries all products (`isAllowed` unset), table scroll height 250; Card B queries `isAllowed: "true"`.
- Columns (`:254-354`): `#`, `PRODUCT MASTER CODE` (`code`), `PRODUCT NAME` (`name`), `CATEGORY` (dot badge: PANEL green, ACCESSORY blue, `capitalize`), `DIMENSION` (`displaySpecification`, muted); Card B also `BSO LINES` (`bsoLineCount ?? 0`) and `SELF COLLECTION` (switch, disabled when `!canManage`).
- Row checkbox column (checked = `isAllowed`) when `canManage && !bsoLinked`; toggling computes add/remove diff (`:355-406`) → PATCH; success toast "Product Added" / "Product added to allowed products" or "Product Removed" / "Product removed from allowed products"; error "Error" / "Failed to update allowed products". Reload both cards after.
- Self-collection switch → PATCH `{ items: [{ ProductMasterId, selfCollectionEnabled }] }`; success "Allowed Product Updated" / "Allowed product self collection updated successfully"; error "Error" / "Failed to update self collection status" (`:98-151, 324-347`). Optimistic toggle then revert on error.
- Card B rows with `bsoLineSummary.length` are expandable (`:408-456`): sub-table `BSO No`, `BSO Line No`, `BC Item No` (`?? "-"`), `Length` (`${v} mm` or `-`), `STATUS` with tooltip "ACTIVE: line still exists from the latest BC Project sync/import and can be used for SO." / "INACTIVE: line is kept for visibility/history but is not selectable for SO." (`:23-56`). Inactive = grey dot "Inactive", else green dot "Active".

### 4. Edit — `/master-data/project-management/:id/edit` (`PM.$id.edit._index/route.tsx`, form `PM.add/project-management-form.tsx`)

Title "Edit Project", back link; breadcrumb `MASTER DATA › PROJECT MANAGEMENT › EDIT PROJECT`; `document.title = "Edit Project | JOE Green"`. Form 2-col grid, Save button right (`form.tsx:56-155`). Identity fields locked (`identityLocked`, `route.tsx:72`). When `externalKey` is set, show hint under Site Address / Postal Code / Ship-to Contact: "This field may be overwritten by the next Business Central sync." (`form.tsx:14-15`).

| Label | name | Input | Required | Validation message | Notes |
|---|---|---|---|---|---|
| Project Code | `code` | text, max 20, **disabled** | yes | AntD default ("Please enter Project Code") | followed by empty grid cell (`:68`) |
| Project Name | `name` | text, max 150, **disabled** | yes | "Enter Project Name" | |
| Customer | `customer` | disabled input, value `${Customer.name} - ${Customer.company}` | yes | "Select Customer" | `route.tsx:60-65` |
| Site Address | `siteAddress` | textarea rows 4, max 500, ph "Enter Site Address" | yes | "Enter Site Address" | |
| Notes | `notes` | textarea rows 4, ph "Enter Additional Notes" | no | — | |
| Postal Code | `postalCode` | text, max 20, ph "Enter Postal Code" | no | — | |
| Ship-to Contact | `shipToContact` | text, max 100, ph "Enter Ship-to Contact" | no | — | |
| Status | `status` | `select.select` ph "Select Status", `Active`/`Inactive` | yes | "Please select Status" | `ACTIVE`/`INACTIVE` |

Submit payload only `{ status, siteAddress, notes, postalCode, shipToContact }` (`route.tsx:75-82`). Success toast "Project Updated Successfully" / "The project information has been updated." → navigate `/master-data/project-management`; error "Error Updating Project" / message or "Failed to update project. Please try again." (`:84-98`).

## Data (mock API)

Source calls:
- `queries.projects.list({ page, pageSize, search, status, bsoStatus, customerId })` → `GET /v1/projects` → `{ records, count }` (`app/queries/projects.ts:10-26`).
- `queries.projects.detail(id)` → `GET /v1/projects/:id`; `apiClient.project.v1ProjectsIdPut` (edit).
- `v1ProjectsIdAssignAccountsPost` / `UnassignAccountsPost` `{ AccountIds: string[] }`.
- `queries.projects.listAllowedProduct({ id, page, pageSize, search, category, isAllowed })`, `v1ProjectsIdAllowedProductsPatch { add, remove }`, `v1ProjectsIdAllowedProductsSelfCollectionPatch { items }`.
- `queries.customers.dropdown({ search })`, `queries.customers.detail(id)._ctx.users({ page:1, pageSize:100, status:"ACTIVE" })`.
- `queries.bcIntegration.bsoSyncStatus()`, `enqueueBcBsoSync()`, `searchBcProjects(filters)`, `importBcProjects({ bsoNos })`, `queries.bcIntegration.projectImportStatus(jobId)` (`app/queries/bc-integration.ts:95-103,162-172,255-292`).
- Backend permissions: `backend-feat-166/src/routes/v1/ProjectRouter.ts:40-140`.

`js/api/projects.js` — **extend, keep `listMine(user)` unchanged** (used by `dashboard-layout.js:90`):

| Function | Returns |
|---|---|
| `list({ page, pageSize, search, status, bsoStatus, customerId })` | `{ data: ProjectListRow[], meta }`; search on `name`/`code` (case-insensitive); sort `updatedAt` desc |
| `listByCustomer(customerId, params)` | same as `list({ ...params, customerId })` — for customer-management detail Projects tab |
| `get(id)` | `ProjectDetail` (with `Customer`, `Accounts`) or `fail("Project not found")` |
| `update(id, { status, siteAddress, notes, postalCode, shipToContact })` | updated detail; bump `updatedAt` |
| `assignAccounts(id, { AccountIds })` / `unassignAccounts(id, { AccountIds })` | `{ ok: true }` |
| `listAllowedProducts(id, { page, pageSize = 20, search, category, isAllowed })` | `{ data: AllowedProductRow[], meta }` |
| `updateAllowedProducts(id, { add, remove })` / `updateSelfCollection(id, { items })` | `{ ok: true }` |
| `bcSyncStatus()` | `{ queueName: "BC_BSO_PULL_SYNC", isQueuedOrRunning, counts: { waiting, active, delayed } }` |
| `bcSync()` | `{ ok: true }` (set a fake active job for ~5 s so the button disables) |
| `bcSearch({ codePrefix, bsoNoPrefix, projectName, customerNoPrefix, limit })` | `{ items: BcProjectRow[] }` |
| `bcImport({ bsoNos })` | `{ jobId, bsoNos, queueName: "BC_PROJECT_IMPORT", triggerType: "MANUAL" }`; creates projects |
| `bcImportStatus(jobId)` | `{ jobId, state: "active"→"completed", isFinished, result: { summary: {...} }, failedReason: null }` (finish on 2nd poll) |

BC functions live in `api/projects.js` (not a `bc-integration` domain) to avoid depending on WP-8.

`js/mock/projects.js` — **extend the foundation array in place, do not replace it.** Keep ids `1` and `2`, their `name`s, and numeric ids (customer user `projectIds: [1, 2]` in `js/mock/users.js` must still resolve). Change their `bsoStatus` from `"OPEN"`/`"CLOSED"` to `"IN_PROGRESS"`/`"COMPLETED"` **in the same change as the `menu.js` fix below**. Record shape (backend field names, `app/sdk/model/v1-projects-id-get200-response-data.ts`):

```js
{ id: 1, code: "PRJ-0001", name: "Green Residence Tower A",
  bsoStatus: "IN_PROGRESS",            // "IN_PROGRESS" | "COMPLETED"
  status: "ACTIVE",                    // "ACTIVE" | "INACTIVE"
  bcBlanketOrderNo: "BSO-24001" | null, externalKey: "BSO-24001" | null,   // externalKey set => BC-linked
  siteAddress: "Jl. ...", postalCode: "12950" | null, shipToContact: "..." | null, notes: null,
  selfCollectionMode: "NONE",          // NONE | ACCESSORY_ONLY | PANEL_ONLY | BOTH
  customerId: 1,                       // -> Customer {id, company, registrationNumber, name, phone} resolved from mock/customers.js
  accountIds: [2],                     // -> Accounts [{id, fullName, email, status, Role:{id,name}}] resolved from customer users mock
  allowedProducts: [{ productMasterId: 1, selfCollectionEnabled: false,
    bsoLineSummary: [{ bcBlanketOrderNo, bcBlanketOrderLineNo: 10000, bcBlanketOrderLineItemNo, lengthMm, status: "ACTIVE"|"INACTIVE" }] }],
  createdAt: ISO, updatedAt: ISO, deletedAt: null }
```

`api` derives `Customer`, `Accounts`, `accountCount = accountIds.length`, `allowedProductCount = allowedProducts.length`. Allowed-product rows join `mock/products.js` (reuse WP-1 product data, read-only import; fields `id, code, name, description, category: PANEL|ACCESSORY, displaySpecification, unitWeightKg, status`) with `isAllowed`, `selfCollectionEnabled`, `bsoLineCount = bsoLineSummary.length`, `bsoLineSummary`. No extra function needed in `api.products`; need ≥ 25 products (2 pages at size 20) with both categories — if WP-1's mock has fewer, ask WP-1 to extend it rather than creating a second product mock.

Sample rows: 24 projects — ids 1, 2 belong to the customer with company "PT Bangun Hijau" (customer id 1, coordinate with customer-management mock); 4+ customers; ≥ 12 `IN_PROGRESS` (2 pages under the default filter) and ≥ 4 `COMPLETED`; ~1/4 `INACTIVE`; half BC-linked (`externalKey` set) and half manual; at least one with 0 accounts and 0 products. 8 BC search candidates (`no, projectCode, projectName, displayName, sellToCustomerNo, status, bsoStatus, localStatus: { isImported, projectId, externalKey, status, deletedAt }`) covering New / Imported / Completed / Unknown (`bsoStatus: null`).

Customer data: reuse `api.customers.dropdown({ search })` and the customer-users list (`api.customers.listUsers(customerId, { page, pageSize, status })` — name per customer-management doc).

## Business logic to port

- `PM._index/project-bso-status.ts:1-32` → `js/pages/master-data/project-bso-status.js` (pure): `PROJECT_BSO_STATUS = { IN_PROGRESS, COMPLETED }`, `projectBsoStatusOptions` (`In Progress`, `Completed`), `getProjectBsoStatusLabel(v)` (unknown → `"-"`), `getProjectBsoStatusColor(v)` (COMPLETED → orange, else green), `isProjectBsoCompleted(v)`, **`isProjectBsoOrderable(v) = v === "IN_PROGRESS"`**. Also export `bsoStatusBadge(v)` rendering via `status-badge` (extend its MAP with `IN_PROGRESS`/`COMPLETED`; label from the options, not `capitalize`).
- Orderable rule is used by the customer sidebar (`routes/_dashboard/sidebar.tsx:362-364` hides `/projects/create-order` when not orderable) and by customer pages: `projects.create-order/route.tsx:20`, `projects.order-history._index/route.tsx:16`, `projects.order-history.$id._index/route.tsx:45`, `projects.order-replacement._index/route.tsx:16`, `projects.order-replacement.create._index/route.tsx:20`. WP-4 must import the same function. `null`/`undefined` → not orderable.
- BC import helpers in `bc-project-import-modal.tsx`: `normalizeSearchValues :95-100`, `isProjectAlreadyImported :120-121`, `isProjectBsoStatusImportable :124-125`, `getProjectImportDisableReason :128-138`, `getProjectImportStatusTag :141-152`, `getImportResultSummary :160-203` — port inline in `project-bc-import.js`.
- Allowed-products add/remove diff `:364-375`.
- No third-party libs. `use-debounce` → small `setTimeout` in page (or WP-0 filter-bar).

**Request to foundation** (append to PLAN.md "Requests to foundation"; do not edit `menu.js` directly): `fe-html/js/menu.js:62` uses `activeProject?.bsoStatus !== "OPEN"`, but `"OPEN"` is not a valid value — real enum is `IN_PROGRESS | COMPLETED`. Replace with `!isProjectBsoOrderable(activeProject?.bsoStatus)` imported from `pages/master-data/project-bso-status.js`, and update `mock/projects.js` ids 1/2 to `IN_PROGRESS`/`COMPLETED` together. Also update PLAN.md §1 customer row text ("only when active project `bsoStatus === "IN_PROGRESS"`").

## Basecoat mapping notes

- AntD `Result status="info"` (add page) → `.empty` with info icon + title + text + button.
- Tag colors → `status-badge.js` MAP entries: `IN_PROGRESS` (success/chart-2), `COMPLETED` (warning/chart-4 style), BC import tags `IMPORTED` (blue/chart-1), `NEW` (secondary), `UNKNOWN` (destructive). Category dot badges: `.badge` outline + small dot span.
- Table `rowSelection` / `expandable`: `dataTable()` has neither. Render a checkbox as the first column via `render()` (`<input type=checkbox class="input" data-select="<id>">`), header select-all not needed. Expandable BSO lines: an extra column cell with a `<details>` containing the sub-table, or a toggle button that inserts a following `<tr>` — keep inside the page module.
- `Switch` → `<input type="checkbox" role="switch" class="input">`.
- `Segmented` tabs on detail → `.button-group` with `aria-pressed` (matches truck list), not `.tabs`, because state is in the URL.
- AntD `Tooltip` on column headers → `title` attribute on a help icon (`aria-label` with the same text).
- Multi-select (assign users) → Basecoat `.select` combobox multiple, or checkbox list in the modal; disabled options for assigned users.
- Simple pagination with "x-y of total": dataTable's Prev/Next footer is acceptable.

## Acceptance checklist

- [ ] List opens with BSO Status = "In Progress" and Status = All; URL changes to `?bsoStatus=COMPLETED` show only completed; reload keeps filters; any filter change resets page to 1.
- [x] (2026-12-06) Keyword search matches name and code after 500 ms. Customer uses the shared 36 px searchable control, focuses its search input on open, and supports Enter, Escape and clearing. The URL retains both filters and clearing removes `customer=<company>__<id>`. Verified at 1440, 1024 and 390 px.
- [ ] 2 pages exist under the default filter; `#` numbering continues on page 2.
- [ ] Admin without `settings.system_setting.manage` sees no BC buttons; without `read_customer_users` / `read_allowed_product` / `update` the corresponding row icons and detail tabs are hidden.
- [ ] Sync button shows "Project sync queued" toast and stays disabled ~30 s.
- [ ] BC modal: empty search → "Fill at least one search field."; Imported/Completed/Unknown rows not selectable with their tooltip text; 6th selection blocked with "Maximum 5 projects can be selected."; import → "Importing Projects" then "Import Completed", new project appears in list.
- [ ] `/add` shows the BC info page; button returns to list with replace.
- [ ] Detail tabs show counts, `?tab=` drives the tab; customer link goes to customer detail.
- [ ] Assign User: assigned users disabled in the select; save → toast + list and `Customer Users (n)` update; Remove User → "User removed".
- [ ] Allowed products: BC-linked project shows no "List of Product" card and no checkboxes; manual project allows add/remove with "Product Added"/"Product Removed"; self-collection switch toasts "Allowed Product Updated"; expanding a row shows BSO lines.
- [ ] Edit: code/name/customer disabled; empty Site Address shows "Enter Site Address"; BC hint shown only when `externalKey`; save → "Project Updated Successfully" and back to list.
- [ ] Customer login: project 1 (`IN_PROGRESS`) shows "Create Order" in sidebar, project 2 (`COMPLETED`) hides it (after foundation request is applied).

## Out of scope / deviations / open questions

- Skip `PM._index/bc-project-import-debug.ts` and the Debug controls in the modal (env-gated).
- `project-management-form.tsx` supports `disabledForm` / non-locked create mode but no route uses it for create; build only the edit variant.
- Backend has delete/restore/bulk endpoints (`ProjectRouter.ts`) with no UI — not ported.
- Remove User has no confirm in source; keep parity (open question: add `confirm()`?).
- Source list page component is misnamed `MasterDataCustomerManagementPage` (`route.tsx:17`) — irrelevant.
- Resolved with customer-management doc: customer users = `api.customers.listUsers(customerId, { search, status, roleId, page, pageSize })`; customer dropdown = `api.customers.dropdown({ search })`; "PT Bangun Hijau" = customer id 1.


## Requirement changes — 2026-12-05

From [workflow/requirement.md](../../../workflow/requirement.md). Tick `[x]` with the date when done; never delete a task, strike it (`~~…~~`) and say why. Log in [requirement-changes.md](../requirement-changes.md). Line numbers are from 2026-12-05.

### MD-03 Project under Customer, with load cap — Change

- [x] (2026-12-06) **MD-03.1** Project form gets "Max number of loads per order" (number, ≥ 1, empty = 20).
  Where: `pages/master-data/project-page.js`, `js/api/projects.js`, `js/mock/projects.js` (same field as ORD-03.1).
  Done when: the value saves and shows on project detail.
- [x] (2026-12-06) **MD-03.2** The field is editable only by admin / sales (permission `master_data.project.update` or a new code). The field lives on the edit route, which is guarded by that code.
  Done when: hidden or read-only for other users.
- [x] **MD-03.3** (2026-12-06) Customer → Projects tab links to project detail / edit (tab exists at `customer-page.js:26`).
  Done when: a project can be viewed and edited from its customer.
- [x] ~~**MD-03.4** (2026-12-06) Project Management removed from the menu (task MENU.6).~~ Superseded 2026-12-06 by the decision to keep both paths.
- [x] **MD-03.6** (2026-12-06) Project Management is accessible from the Master Data sidebar and the Customer → Projects tab. Both paths use the same project routes and permissions. Back follows the entry path.

- [x] **MD-03.5** (2026-12-06) Import and sync BC projects from the selected customer. Populate Allowed Products from active BSO lines and preserve the local settings across pulls.


## Requirement changes — 2026-12-07 (MD-03)

- [x] (2026-12-07) ~~Seed all 353 staged projects and their owners using the database foreign key.~~ Replaced the full list with 64 linked project examples on 2026-12-07 to keep the mock small. Preserve project IDs, customer ownership, order references, and the BSO lines needed by the sample.

## Requirement changes — 2026-12-19 (ORD-10)

- [x] (2026-12-19, prototype) Postal Code was already optional on the project. A blank value is now saved as `null`
  instead of an empty string. The customer form shows it read-only, so it needs no change.
