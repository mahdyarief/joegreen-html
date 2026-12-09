# User Guide

| | |
|---|---|
| Menu path | `/settings/user-guide` (sidebar group: Settings for admin; top-level item for customer — `fe-html/js/menu.js:12,48`) |
| Visible to | INTERNAL and EXTERNAL |
| Permission | `settings.user_guide.read` (route guard, `route.tsx:209-212`); actions: `settings.user_guide.create` / `.update` / `.delete` (`lib/permission.tsx:89-91,111`) |
| Work package | WP-8 |
| Depends on | WP-0 `components/modal.js`, `components/filter-bar.js`, `components/upload.js` (file pick only), `lib/format.js`; existing `confirm()`, `dataTable()`, `toast()`; `api.roles` dropdown (WP-1) or local mock roles |
| Size | 1556 LOC (of which 126 dev-only mock), complexity Med |
| Status | Implemented in the prototype. Customer visibility and read-only access verified in browser and API checks. |

Source dir = `fe-feat-166/app/routes/_dashboard.settings.user-guide._index/`. Abbrev.: `route:` route.tsx, `list:` user-guide-list.tsx, `filter:` user-guide-list-filter.tsx, `form:` user-guide-form-modal.tsx, `sp:` hooks/useUserGuideSearchParams.tsx, `roles:` hooks/useUserGuideRoleOptions.ts, `const:` user-guide.constants.ts.

## Admin vs customer (same page, different content)
There is no user-type branch in the code; everything is driven by permissions and by backend visibility.
- `canManage = hasAny(create, update, delete)` (`list:66-70`). Mock admin (`*`) = manager; mock customer (only `settings.user_guide.read`) = viewer.
- Backend list (`backend-feat-166/src/usecases/userGuide/ListUserGuidesUseCase.ts:35-95`, `helpers/UserGuideAccessHelper.ts`): manager sees **all** guides with `VisibleToRoles` filled; non-manager sees **only guides whose VisibleToRoles includes their RoleId**, and `VisibleToRoles` comes back `[]`.

| | Manager (admin) | Viewer (customer) |
|---|---|---|
| Header `Upload Guide` button | yes (if `.create`) | no |
| Columns | GUIDE TITLE (44%), FORMAT, VISIBLE TO, UPDATED, ACTIONS | GUIDE TITLE (60%), FORMAT, UPDATED, FILES |
| Missing-file buttons (`Add PDF`/`Add video`) | shown dashed (if `.update`), open edit modal | hidden |
| More-actions menu | yes (if update or delete) | no |
| Empty text (no filters) | `No user guides available yet.` | `No guides are available to your role yet.` |
| Rows | all | filtered by role visibility |

## Routes
| Hash path | Page file to create | Source | Permission |
|---|---|---|---|
| `/settings/user-guide` | `fe-html/js/pages/settings/user-guide.js` (+ `user-guide-form.js` for the modal) | `route.tsx`, `user-guide-list.tsx`, `user-guide-list-filter.tsx`, `user-guide-form-modal.tsx`, hooks, constants, `user-guide-error.ts` | `settings.user_guide.read` |

## Screens

### `/settings/user-guide`
- `document.title = "User Guide | JOE Green"`. `pageTitle({ title: "User Guide", description: "Each topic can carry a PDF manual and a training video. Open, watch, or download for offline use." , action })` (`route:20-21,150-170`).
- Header action (only `settings.user_guide.create`): button (solid default/dark) icon plus, label `Upload Guide` → open form modal in create mode.

#### Filters (`filter:9-61`, URL `sp:30-109`)
The search and format controls are 36 px tall and wrap on narrow screens.

| Control | Param | Details | Default |
|---|---|---|---|
| search input, search icon, clearable, `maxlength=150`, placeholder `Search by guide title`, debounce 500ms, `replace` | `search` | value trimmed + sliced to 150 before writing; empty removes param | "" |
| `select.select` width 210px | `format` | `All Formats`=ALL (removes param), `PDF`=`pdf`, `Video`=`video`, `PDF & Video`=`both` | ALL |
Any filter change sets `page=1`. URL canonicalization on load (`sp:41-67`, `route:62-64`): `page` not a positive int → `1`; `pageSize` not int in 1..100 → `10`; `search` > 150 chars → truncated; invalid `format` → removed; apply with `navigate(..., { replace: true })`.

#### Table (`list:72-314`, `list:345-375`)
Fixed layout, horizontal scroll min-width 900px.

| Title | Render |
|---|---|
| `GUIDE TITLE` | 40px rounded icon tile (book icon, primary-green tint) + bold title + muted description below; both `whitespace-pre-wrap break-words [overflow-wrap:anywhere]` |
| `FORMAT` (12%) | pill `PDF` if `PdfUpload`, pill `Video` if `VideoUpload` (source colors pdf `#c0392b`/video `#2d7fc1` → map to `badge` variants, e.g. destructive-outline / info-outline via tokens) |
| `VISIBLE TO` (16%, manager only) | role pills (green, truncated, `title="{name} ({roleType})"`, text `name`); if none → dashed-underline text `Guide editors only` + info icon, tooltip `Only users with User Guide create, edit, or delete access can see this guide.` (focusable `tabindex=0`) |
| `UPDATED` (11%, center, muted) | `updatedAt ?? createdAt` formatted `YYYY-MM-DD` |
| `ACTIONS` (manager) / `FILES` (viewer) (17%, center) | buttons below |

Action cell buttons (`list:203-310`), small outline icon buttons:
- PDF: if `PdfUpload` → icon file-text, title/aria `View PDF`, opens `PdfUpload.url` via `window.open(url, "_blank", "noopener,noreferrer")`. Else if `canUpdate` → dashed, icon plus, title/aria `Add PDF`, opens edit modal. Else hidden.
- Video: same with `View video` / `Add video`, icon play.
- More (only if update or delete): icon more-vertical, title `More actions`, aria-label `More user guide actions` → `.dropdown-menu` items `Edit guide & files` (pencil, if update) → edit modal; `Delete guide` (trash, destructive, if delete) → delete confirm.

Pagination: server-side, URL `page`/`pageSize` (pageSize capped 100), total text `${from}-${to} of ${total}`. Loading → skeleton.
Empty (`list:351-363`): filters active → `No user guides match the current filters.`; else manager → `No user guides available yet.`; viewer → `No guides are available to your role yet.`
Error (`list:316-332`): replace table with destructive `.alert` title `Unable to load user guides`, description = error message (fallback `Please try again.`), button `Try Again` → reload.

#### Delete confirm (`route:99-132,185-204`)
`confirm({ title: "Delete User Guide", description: "Are you sure you want to delete “{title}”? This action cannot be undone.", action: "Delete Guide", cancel: "Cancel", variant: destructive })`. Double-submit lock. Success toast `Guide Deleted Successfully`; if it was the only row on the page and `page > 1` → go to `page - 1`. Error toast `Unable to Delete Guide` + message.

#### Form modal — Upload Guide / Edit Guide (`form:`)
`openModal({ title: guide ? "Edit Guide" : "Upload Guide", size: 760px })`. Footer: `Cancel` (disabled while saving) and primary `Create Guide` / `Save Changes` — disabled while any file uploading or when no file kept (`form:448-475`). Not closable (Esc/backdrop/X) while saving.

| Label | Name | Input | Required | Validation (exact) | Notes |
|---|---|---|---|---|---|
| `Guide Title` | `title` | text, `maxlength=150`, placeholder `Enter Guide Title` | yes (whitespace-only invalid) | `Title is required`; `Title must not exceed 150 characters` | trimmed on submit |
| `Short Description` | `description` | textarea 4–7 rows auto, `maxlength=500`, placeholder `Enter Guide Description` | yes | `Description is required`; `Description must not exceed 500 characters` | trimmed |
| `Visible to roles` | `visibleToRoleIds` | multi-select with search (max 100), placeholder `Add roles that can view this guide` | no | — | options label `{name} ({roleType})`; help text: 0 selected → `Only users with User Guide create, edit, or delete access can see this guide.`; n selected → `{n} role(s) selected. Users with User Guide create, edit, or delete access can also see this guide.` (singular `role` when 1). Empty list text: error `Unable to load roles`, loading `Loading roles...`, none `No eligible roles found` |

Section `Files (PDF and video)`: two slot cards (PDF, then video), `renderSlot` (`form:266-401`):
- Config (`const:1-28`): PDF label `PDF`, displayName `PDF manual`, ext `pdf`, mime `application/pdf`, max 20 MB; video label `MP4`, displayName `training video`, ext `mp4`, mime `video/mp4`, max 200 MB.
- Slot state `{ existing, pending, uploadingName, removed, uploading, progress }`. Name shown = uploadingName ?? pending.name ?? existing.originalName, else `Upload {displayName}`.
- Sub-text: uploading `Uploading {label}...`; removed `{label} will be deleted when you save.` (red, name struck through); pending `{label} · Ready to save` (green card); has file `{label} · Uploaded`; empty `{label} · maximum {size}` (dashed card).
- Buttons: uploading → `Cancel Upload` (destructive) → toast info `Upload Cancelled`; removed → `Undo` (aria `Undo {label} removal`); idle w/o pending → file picker button `Replace` (has file) / `Browse File` (accept `.pdf,application/pdf` or `.mp4,video/mp4`); has file → trash button aria `Remove {label}` (sets removed) or, when pending replaces existing, `Undo` aria `Undo {label} replacement` (drops pending).
- File checks (`form:121-142`): wrong ext/mime → toast error `Unsupported File` / `Only PDF files are allowed.` (or `MP4`); too big → `File Too Large` / `PDF must not exceed 20 MB.` (`MP4 … 200 MB`). Upload failure → `Upload Failed` / message or `Unable to upload the file. Please try again.`
- Progress bar while uploading (`.progress` or `<progress>`).
- Submit (`form:403-446`): no file kept → toast error `Guide File Required` / `Keep or upload at least one PDF or MP4 file.` Create payload `{ title, description, PdfUploadId?, VideoUploadId?, VisibleToRoleIds }`. Edit payload (PATCH) `{ title, description }` + `PdfUploadId` = pending id or `null` if removed (omit if unchanged), same for video, `VisibleToRoleIds` only if changed (set compare `form:71-72`).
- Close with unsaved changes / uploads (`form:226-264`) → `confirm({ title: "Discard Changes?", description: "Your unsaved changes and temporary uploads will not be attached to a guide.", action: "Discard", cancel: "Continue Editing", destructive })`; discard aborts uploads.
- Save result (`route:66-97`): success toast `Guide Created Successfully` / `Guide Updated Successfully`, close, reload list; error `Unable to Save Guide` + message. Double-submit lock.

## Data (mock API)
- Source calls: `queries.userGuides.list({ page, pageSize, search, format })` → `apiClient.userGuide.listUserGuides` → `{ data: records, total: count, page, pageSize, pageNum }` (`queries/user-guides.ts:34-52`); `queries.userGuides.visibleRoles(search)` → `apiClient.dropdown.v1DropdownRolesGet({ permissionCode: "settings.user_guide.read", pageSize: 100, search })` (`:19-33`); `createUserGuide`, `patchUserGuide`, `deleteUserGuide`; `apiClient.upload.v1UploadPresignedUrlPost({ context: "user-guide:pdf"|"user-guide:video", contentType, originalName, fileSize })` + `axios.put(presignedUrl)`.
- `js/api/settings.js` (shared domain, append):
  - `userGuides({ page, pageSize, search, format })` → `{ data, meta: { page, pageSize, total } }`; search = title contains (case-insensitive); format pdf/video/both as backend; order `updatedAt ?? createdAt` DESC. Visibility: if `!auth.has(create|update|delete)` keep only rows whose `VisibleToRoles` contains the current user's role, and return `VisibleToRoles: []`.
  - `userGuideRoles(search)` → `[{ id, name, roleType }]` (roles that hold `settings.user_guide.read`).
  - `createUserGuide(body)`, `patchUserGuide(id, body)`, `removeUserGuide(id)`; resolve `PdfUploadId`/`VideoUploadId` against a local upload map to build `PdfUpload`/`VideoUpload`.
  - `uploadGuideFile(file, kind, onProgress)` → `{ id, originalName }`: mock with `URL.createObjectURL(file)` as `url`, fake progress via timer, support `AbortSignal` (reject with abort).
- `js/mock/settings.js` → `userGuides` record (`sdk/model/list-user-guides200-response-data-records-inner*.ts`): `{ id: string, title, description, PdfUpload: { id, objectKey, isPublic, originalName, url } | null, VideoUpload: same | null, VisibleToRoles: [{ id, name, roleType: "INTERNAL"|"EXTERNAL" }], createdAt, updatedAt: string|null }`. Port the generator in `user-guide.mock.ts:11-96` (25 rows: pdf-only/video-only/both, long title/description edge rows, empty roles every 5th). Roles: `Production Team` (INTERNAL), `Loading Team` (INTERNAL), `Customer Admin` (EXTERNAL — matches `mock/users.js` customer `roleName`) so the customer sees a subset. URLs: point PDFs/videos at a placeholder (`assets/…`) or `about:blank`.

## Business logic to port
Inline in page / form module:
- URL param parsing + canonicalization (`sp:7-67`), `USER_GUIDE_SEARCH_MAX_LENGTH = 150`.
- `getUserGuideErrorMessage(error, fallback = "Please try again.")` (`user-guide-error.ts`) → `err.message || fallback`.
- Role options merge (`roles:14-59`): union of guide's current roles + previously seen selected + search results, debounced 400ms. Simplify: load all roles once per modal open, filter client-side (list ≤ 100).
- File validation + slot state machine + payload builder (`form:121-446`). Add a small assert self-check for the edit payload builder (removed → `null`, unchanged → omitted, roles only when changed).
- Third-party: `axios` upload progress → mock timer; `use-debounce` → filter-bar debounce.

## Basecoat mapping notes
- AntD multi `Select` with search → Basecoat `.select` combobox multiple if available in 1.3.0; else checkbox list inside `.popover` with a search input + selected chips.
- `Dropdown` row menu → `.dropdown-menu` (`[role=menu] > [role=menuitem]`).
- `Alert` error/info → `.alert` (`data-variant="destructive"`).
- `Upload` (beforeUpload, no list) → hidden `input type=file accept=…` triggered by the button; `components/upload.js` only if it fits the slot UI, otherwise inline.
- `Progress` → `<progress class="w-full">` or Tailwind bar.
- Source pill/tile colors are raw hex → use badge variants/tokens (no raw hex).

## Acceptance checklist
- [ ] Admin: `Upload Guide` visible; table has VISIBLE TO + ACTIONS; customer: no button, columns GUIDE TITLE/FORMAT/UPDATED/FILES, only guides shared with `Customer Admin`.
- [ ] Search debounces 500ms, `?search=` persists on reload, `>150` chars truncated; format select filters pdf/video/both; filter change resets page.
- [ ] `?page=abc&pageSize=500&format=x` canonicalizes to `page=1&pageSize=10` without `format` (replace, no extra history entry).
- [ ] Empty texts per manager/viewer/filtered state are exact.
- [ ] View PDF/View video open new tab; Add PDF/Add video (dashed) open edit modal (admin only).
- [ ] Create: empty submit shows `Title is required` / `Description is required`; OK disabled until a file is ready; wrong type → `Unsupported File`; success → `Guide Created Successfully`.
- [ ] Edit: remove/undo/replace slot states and texts; save → `Guide Updated Successfully`; payload omits unchanged files/roles.
- [ ] Closing with changes asks `Discard Changes?`; Continue Editing keeps modal.
- [ ] Delete last row on page 2 → `Guide Deleted Successfully` and lands on page 1.
- [ ] Roles help text singular/plural correct; `Guide editors only` tooltip on rows with no roles.

## Out of scope / deviations / open questions
- `user-guide.mock.ts` is **dev-only**: used by the route only when `import.meta.env.DEV && ?mockUserGuides=1` (`list:45-62`, `sp:36`), showing info alert `Development mock data is active` and blocking save/delete/edit with `Mock Data Mode` toasts (`route:67-73,101-108,137-144`). Skip that mode and its alert; reuse its generator as the fe-html mock data.
- Real presigned upload cannot be mocked; object URLs are lost on reload (fine).
- Mock users have no `RoleId`; visibility matches on `auth.user.roleName` vs role `name` (shortcut). Open question: add `roleId` to `mock/users.js` (foundation-owned → request in PLAN.md "Requests to foundation").
- Role dropdown uses WP-1 `api.roles.dropdown({ permissionCode: "settings.user_guide.read" })`. Seeded guide roles resolve to the same registry ids; current guide roles are retained in the form options.

## Requirement changes — 2026-12-06 (MD-07 User Guide for customers)

From [workflow/requirement.md MD-07](../../../workflow/requirement.md). Client feedback 11:46: User Guide for
customers, not under Settings.

- [x] **MD-07.1** (2026-12-08, mock) Give Customer Creator and Customer Approver `settings.user_guide.read` from
  `js/mock/staging-preview.js`. Backend B19 migration is prepared for existing environments. Done when the customer login shows **User Guide** as its own sidebar item
  (`js/menu.js:12`, already there).
- [x] **MD-07.2** (2026-12-08, mock) Customers see only guides visible to their role, read-only (open / watch / download; no Upload,
  edit, delete). Where: `js/pages/settings/user-guide*.js`, `js/api` user-guide filter. Done when: Upload hidden for
  customers.
- [ ] ~~**MD-07.3** *(proposed)* Customer route outside `/settings` (e.g. `/user-guide`) so the URL matches the menu;
  keep `/settings/user-guide` for admins. Only if the route change is cheap; the menu placement is what was asked.~~
  Struck 2026-12-06: not needed; the client asked for the menu placement only (MD-07.1).
