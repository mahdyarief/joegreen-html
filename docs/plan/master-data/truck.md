# Truck

| | |
|---|---|
| Menu path | `/master-data/truck` (sidebar group: Master Data) |
| Visible to | INTERNAL |
| Permission | `master_data.truck.read` (route guard) |
| Work package | WP-1 |
| Depends on | WP-0 `upload.js`, `image-zoom.js`; existing `confirm.js`, `data-table.js`, `page-title.js`, `status-badge.js`, `lib/form.js` |
| Size | 849 source LOC (list 337, add 322, detail 91, edit 127) — Low |
| Status | Implemented; API/logic/module checks PASS; browser NOT RUN (environment blocks Chrome). See [verification](../../testing/wp1-wp2-checks.md). |

## Routes

| Hash path | Page file (fe-html/js/pages/...) | Source (fe-feat-166/app/routes/...) | Permission |
|---|---|---|---|
| `/master-data/truck` | `master-data/truck-list.js` (exists, fix gaps) | `_dashboard.master-data.truck._index/` | `master_data.truck.read` |
| `/master-data/truck/add` | `master-data/truck-form.js` (new, shared add/edit/detail) | `_dashboard.master-data.truck.add/{route,truck-form}.tsx` | `master_data.truck.create` |
| `/master-data/truck/:id` | `master-data/truck-detail.js` (exists, rewrite to use form) | `_dashboard.master-data.truck.$id._index/route.tsx` | `master_data.truck.read` |
| `/master-data/truck/:id/edit` | `master-data/truck-edit.js` (new, thin wrapper) | `_dashboard.master-data.truck.$id.edit._index/route.tsx` | `master_data.truck.update` |

`js/routes.js` matches first hit (`router.js:17`). The `/master-data/truck/add` line must go **above** the existing
`/master-data/truck/:id` line. This is the one allowed exception to append-only. Put `/:id/edit` anywhere: it has more
segments, so `/:id` cannot match it.

Suggested split: `truck-form.js` exports `renderTruckForm(el, { initial, onSubmit })` (no `onSubmit` = read-only) and a
default `TruckAddPage`. `truck-detail.js` and `truck-edit.js` import `renderTruckForm`. All files stay inside `pages/master-data/truck-*`.

## Gaps in the existing fe-html list/detail (fix these)

| # | Where | Source says | fe-html now |
|---|---|---|---|
| 1 | description | "Manage truck sizes, maximum load and load tolerance." (Owner decision 2026-11-30: source copied the user-mgmt text by mistake; fixed) | "Manage truck sizes and load tolerance." |
| 2 | header button | `Add New Truck`, icon plus (`_index/route.tsx:32`) | `Add Truck` |
| 3 | size enum | `STANDARD`, `MEDIUM`, `LARGE` (`sdk/model/v1-trucks-post-request.ts:61`, backend `AppConstants.ts:228`) | `SMALL/MEDIUM/LARGE/TRAILER` in page + mock |
| 4 | size filter | `select` placeholder "Select Size", first option `All Size` value `ALL`, clearable (`truck-list-filter.tsx:35-48`) | ok, but enum wrong |
| 5 | image field | `record.ImageUpload?.url` with zoom; "No Image" text (8px, muted) when no url (`components/zoom-image.tsx`) | `r.imageUrl`, no zoom |
| 6 | image cell | `size-12 rounded-md border bg-muted` box, `alt="truck-image"` (`truck-list.tsx:51-53`) | ok apart from zoom |
| 7 | delete confirm | title `Delete Confirmation`, text `Are you sure you want to delete this item? This action cannot be undone.`, ok `Confirm`, cancel `Cancel` (`components/confirm-action.tsx:20-37`) | "Delete truck?" / "Delete" |
| 8 | pagination | `page` and `pageSize` in URL. Footer text `${from}-${to} of ${total}` (`truck-list.tsx:170-182`) | `Total N`, no pageSize param. Changing `dataTable` is foundation work, so only read `pageSize` from the query here and put the footer text under Requests to foundation |
| 9 | filter change | always resets `page=1` (`hooks/useMasterDataTruckSearchParams.tsx:21`) | resets with `page: ""` (fine) |
| 10 | status badge | ACTIVE green, anything else default/grey (`truck-list.tsx:74-85`) | ok |
| 11 | detail page | renders the **same form, disabled** (no Save handler), title `${capitalize(size)} (${maxLoadTon} tons)`, back = history back, breadcrumb `MASTER DATA / TRUCK / <title>` (`$id._index/route.tsx:39-83`) | custom `<dl>` card, title "Truck Detail" |
| 12 | list order | backend sorts by `maxLoadTon ASC` (`backend usecases/truck/ListTrucksUseCase.ts:48`) | mock order |
| 13 | loading | table loading while fetching (`truck-list.tsx:167`) | none; add `.skeleton` rows or `aria-busy` |

## Screens

### List `/master-data/truck` (`_index/route.tsx`, `truck-list.tsx`, `truck-list-filter.tsx`)
- Title `Truck`, description per gap 1, action `Add New Truck` → `#/master-data/truck/add` if `master_data.truck.create`.
- Filters: status button-group `All | Active | Inactive` → `status` (`ALL` = removed from URL), `replace: true`.
  Size select → `size`. Each change sets `page=1`.
- Columns (exact): `SIZE` (thumb + `capitalize(size)`), `MAXIMUM LOAD (Ton)`, `BELOW TOLERANCE (Ton)`,
  `ABOVE TOLERANCE (Ton)`, `STATUS` (badge), `ACTIONS` (centered, width 100).
- Row actions: Detail (eye, title "Detail") → `/:id`. Edit (pencil) if `master_data.truck.update` → `/:id/edit`.
  Delete (trash, destructive outline) if `master_data.truck.delete` → confirm (gap 7). Success toast
  `Truck Deleted Successfully` / `The truck has been deleted.`. Error toast `Unable to Delete Truck` / `err.message ||
  "Failed to delete truck. Please try again."`.

### Add `/master-data/truck/add` (`truck.add/route.tsx`, `truck-form.tsx`)
- Title `Add New Truck`, back link (history back; use `backUrl: "/master-data/truck"`), breadcrumb
  `MASTER DATA › TRUCK › ADD NEW TRUCK` (`MASTER DATA` → `/master-data`, which redirects to truck).
- Layout: white section, `grid md:grid-cols-2 gap-x-9`, Save button right-aligned (`w-[138px]`, primary solid).
- Form (`truck-form.tsx:104-214`), `requiredMark` hidden:

| Label | name (form → payload) | Input | Required | Validation messages (exact) | Options |
|---|---|---|---|---|---|
| Size | `size` → `size` | select, placeholder `Select Size` | yes | `Please enter truck size` | `STANDARD/MEDIUM/LARGE`, label capitalize |
| Maximum Load (Ton) | `maximumLoad` → `maxLoadTon` | number min 0 max 999, placeholder `Enter Maximum Load` | yes | `Please enter maximum load`; `Maximum load must be a positive number` | — |
| Below Tolerance (Ton) | `belowToleranceTon` | number 0–999, `Enter Below Tolerance` | yes | `Please enter below tolerance`; `Below tolerance must be a positive number` | — |
| Above Tolerance (Ton) | `aboveToleranceTon` | number 0–999, `Enter Above Tolerance` | yes | `Please enter above tolerance`; `Above tolerance must be a positive number` | — |
| Status | `status` | select, `Select Status` | yes | `Please select status` | `ACTIVE/INACTIVE` → `Active/Inactive` |
| Image | `imageUpload` → `ImageUploadId` | WP-0 upload, accept `image/png, image/jpeg`, max 1 file, placeholder `Upload Image` (`Uploading...` while busy), button `Upload File` | yes | `Please upload image` | — |

  Put the `min/max` messages in `data-invalid` (rangeUnderflow). Number inputs need `step="any"`.
- Submit: read `values(form)` first, then upload (mock returns `{ id, url, originalName }`), then `api.trucks.create`.
  Success toast `Truck Created Successfully` / `The new truck has been added to the system.` → navigate `/master-data/truck`.
  Error toast `Unable to Create Truck`, description: the message, or if it starts with `truck_size_maxload_unique`
  → `This truck configuration already exists. Please choose a different size or maximum load.` (`add/route.tsx:66-75`).
  Upload error toast `Upload Failed` / `Something went wrong, please try again.`.

### Detail `/master-data/truck/:id`
Same form, all controls `disabled`, Save button shown but disabled (the AntD form is disabled). The upload preview
row still shows the file name and an "open" link (`upload-form-item.tsx:110-160`). Title/breadcrumb per gap 11.
Loading: `.skeleton` block while `api.trucks.get` runs. Not found → toast error + empty state.

### Edit `/master-data/truck/:id/edit` (`$id.edit._index/route.tsx`)
- Title `${capitalize(size)} (${maxLoadTon} tons)`, breadcrumb `MASTER DATA › TRUCK › EDIT TRUCK`.
- Same form prefilled. The existing image counts as "uploaded" (keep `ImageUploadId = initial id` unless replaced; `truck-form.tsx:66`).
- Success `Truck Updated Successfully` / `The truck information has been updated.` → `/master-data/truck`.
  Error `Unable to Update Truck`, same unique-message mapping. Fallback `Failed to update truck. Please try again.`.

## Data (mock API)

Source calls: `queries.trucks.list({page,pageSize,status,size})`, `queries.trucks.detail(id)`,
`apiClient.truck.v1TrucksPost`, `v1TrucksIdPut`, `v1TrucksIdDelete`, `apiClient.upload.v1UploadPresignedUrlPost` (context `truck:image`).

`js/api/trucks.js` (owned here, extend):
- `list({ status, size, page, pageSize })` → `{ data, meta }`, sorted `maxLoadTon` asc (exists; add sort).
- `get(id)` (exists). `remove(id)` (exists). Add: when the truck is in use, the backend refuses with
  `This truck is still assigned to active delivery order(s) and cannot be deleted.`. Mock this for one seeded id.
- `create(payload)` / `update(id, payload)`: payload `{ size, status, maxLoadTon, belowToleranceTon, aboveToleranceTon, ImageUploadId }`.
  Validate as the backend does (`backend locales/en.json:184-189`): duplicate `size+maxLoadTon` → reject
  `truck_size_maxload_unique` (so the page mapping runs); `belowToleranceTon > maxLoadTon` →
  `Below tolerance must not exceed max load`. Resolve `ImageUpload` from the upload store (see below).
- Upload: the WP-0 `upload.js` returns an object URL. Turn it into `{ id: "up-<n>", url, originalName }` inside the page
  or a tiny `api.trucks.upload(file)`. Do **not** add a shared uploads api in this WP.

`js/mock/trucks.js` (rewrite to the backend shape, `ListTrucksUseCase.ts:61-80`):
`{ id: string(uuid-like), size: "STANDARD"|"MEDIUM"|"LARGE", maxLoadTon: number, belowToleranceTon: number,
aboveToleranceTon: number, status: "ACTIVE"|"INACTIVE", ImageUploadId, ImageUpload: { id, objectKey, isPublic, originalName, url: "assets/truck.png" } | null,
createdAt, updatedAt, deletedAt: null }`. Keep 12 rows: all 3 sizes, both statuses, one with `ImageUpload: null`
(tests "No Image"). That gives 2 pages at pageSize 10. Ids become strings, so `Number(id)` in `api/trucks.js` must go.
Other WPs (orders) read trucks via `api.trucks.list({ status: "ACTIVE" })` and can rely on this shape.

## Business logic to port
None beyond the form payload mapping (`maximumLoad` → `maxLoadTon`) and the unique-error message mapping.
`app/lib/truck-tolerance.ts` belongs to orders (WP-3), not this menu.

## Basecoat mapping notes
- `InputNumber` → `<input type="number" min=0 max=999 step="any" class="input">` in `.field`.
- `UploadFormItem` → WP-0 `upload.js`: a 79px filled box showing label + placeholder + `Upload File` button, and below it a file row
  (folder icon, name, size, open link, trash). If WP-0 is not ready, build the same markup locally and say so.
- Breadcrumb: no Basecoat component. Use a small `nav` with `text-xs uppercase` links separated by `/`. It is not in
  `page-title.js`, so render it under the title inside the page (same for every master-data form page).

## Acceptance checklist
- [ ] `/master-data/truck/add` opens the add form, not the detail page for id "add".
- [ ] List shows `Add New Truck` only with `master_data.truck.create`. Edit/Delete icons follow `.update`/`.delete`.
- [ ] Size filter lists `All Size, Standard, Medium, Large`. The status group and size update the URL, reset page, and survive reload.
- [ ] Clicking a thumbnail opens a zoom dialog. A truck without an image shows "No Image".
- [ ] The delete confirm uses the exact ConfirmAction copy. The success toast shows and the row disappears. The in-use truck shows the backend error.
- [ ] Submitting an empty add form shows all 6 required messages. Max load 1000 shows the range message.
- [ ] A duplicate size+max load shows `This truck configuration already exists...`.
- [ ] Create/update toasts match and redirect to the list. Edit is prefilled, with the image row visible.
- [ ] Detail shows the disabled form, titled `Medium (8 tons)`.
- [ ] Direct URL `/master-data/truck/x/edit` without `master_data.truck.update` → 403.

## Out of scope / deviations / open questions
- Real presigned S3 upload is not mocked. The object URL is lost on reload (accepted).
- Pagination footer copy `1-10 of 12` needs a `dataTable` change (foundation request).
- Owner decision 2026-11-30: the list description bug is fixed (see gap 1).
