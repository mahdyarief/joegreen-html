# System Settings (ex-Delivery Calendar)

| | |
|---|---|
| Menu path | `/settings/setting-calendar` (sidebar group: Settings) |
| Visible to | INTERNAL |
| Permission | `settings.system_setting.read` (route guard, `route.tsx:24-27`) |
| Work package | WP-8 |
| Depends on | WP-0 `components/modal.js`, `lib/format.js`; existing `confirm()`, `dataTable()`, `toast()` |
| Size | 710 LOC, complexity Low-Med |
| Status | Implemented; logic/API checks PASS; browser NOT RUN — see [verification](../../testing/wp7-wp8-checks.md) |

## Routes
| Hash path | Page file to create | Source | Permission |
|---|---|---|---|
| `/settings/setting-calendar` | `fe-html/js/pages/settings/setting-calendar.js` | `_dashboard.settings.setting-calendar._index/route.tsx`, `blackout-list.tsx`, `partials/modal-form-blackout.tsx`, `hooks/useCalenderSearchParams.tsx` | `settings.system_setting.read` |

## Screens

### `/settings/setting-calendar`
- `document.title = "System Settings | JOE Green"`. `pageTitle({ title: "System Settings", description: "Manage lead time, blackout dates and the planning auto-save interval." })`. No back link, no header action.
- Body: column of two cards, `gap-8`, `py-6` (`blackout-list.tsx:357`).

#### Card 1 — Lead Time Settings (`blackout-list.tsx:358-440`)
- Header (border-b): `Lead Time Settings` (h4).
- 2-column grid (`grid-cols-1 lg:grid-cols-2 gap-6`), each column is its own form:

| Column label (bold) | Setting key | Input | Helper text (muted, xs) |
|---|---|---|---|
| `Delivery` | `delivery.leadTimeDays` | `input type=number min=0`, required, error `Required` | `Minimum number of days required between order date and delivery date` |
| ~~`Self Collection`~~ | `collection.leadTimeDays` | *(hidden from UI post-ORD-07 — panels follow delivery lead time + blackout, accessories allow today; DB/mock row kept for backward compatibility)* | — |

- Input + `SAVE` button (primary, uppercase text exactly `SAVE`) on one row (`flex items-start gap-3`, input `flex-1`).
- Initial value = `Number(setting.value)` from lead-times query (`:57-78`).
- Permission `settings.system_setting.manage`: without it, both forms are disabled (inputs `disabled`) and the `SAVE` buttons are not rendered (`:374, :384, :410, :420`).
- Submit (`:99-137`): if the setting row is missing → toast error `Leadtime not found` (delivery) / `Collection leadtime not found` (collection). Otherwise PUT `{ key, value: String(value), valueType: setting.valueType ?? "STRING", status: setting.status ?? "ACTIVE" }`; button busy during request.
  - Success toast: `Leadtime updated successfully`; error toast: `Failed to update leadtime` (same text for both columns, `:92-95`).

#### Card 2 — Blackout Dates (`blackout-list.tsx:441-492`)
- Whole card rendered only if `auth.has("settings.delivery_blackout.read")`.
- Header: title `Blackout Dates` (h3), subtitle (muted) `Dates when delivery is not available`; right side button (primary) `Add Blackout Date` only if `settings.delivery_blackout.create` → opens modal in add mode.
- Loading: centered spinner (`py-10`) while list loads (`:465-468`) → use `.skeleton` rows or `animate-pulse`.
- Table columns (`:260-354`):

| Title | Field | Render | Align |
|---|---|---|---|
| `Type` | `type` | `HOLIDAY` → `Holiday`, anything else → `Operational` | left |
| `Start Date` | `startDate` | `new Date(v).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })` → e.g. `Jan 5, 2026` | left |
| `End Date` | `endDate` | same | left |
| `Reason` | `reason` | value or `-` | left |
| `Status` | `status` | switch (checked = `ACTIVE`), labels `Active`/`Inactive`; disabled unless `settings.delivery_blackout.update` | center |
| `Actions` | — | width 120; see row actions | center |

- Row actions:
  - Edit (icon pencil, title `Edit`, outline primary, small) — only `settings.delivery_blackout.update` → open modal in edit mode with the row.
  - Delete (icon trash, title `Delete`, destructive, small) — only `settings.delivery_blackout.delete` → `confirm({ title: "Delete blackout date", description: "Are you sure you want to delete this blackout date?", action: "Yes", cancel: "No" })` → DELETE. Toast success `Blackout deleted successfully`, error `Failed to delete blackout`. Reload list.
  - Status switch toggle → PATCH `{ status: checked ? "ACTIVE" : "INACTIVE" }`. Toast success `Status updated`, error `Failed to update status`. On error revert the switch (re-render list). Disable switches while pending.
- Pagination (`:474-487`): list fetched once with `{ page: 1, pageSize: 100 }`; table paginates **client-side** over those ≤100 rows using URL `page` (default 1) and `pageSize` (default 10). AntD "simple" pager + total text `${from}-${to} of ${total}` → `dataTable` meta `{ page, pageSize, total }` with rows sliced locally. Empty table: `dataTable` default empty state.

#### Modal — Add / Edit Blackout Date (`partials/modal-form-blackout.tsx`)
- Title `Add Blackout Date` / `Edit Blackout Date`; OK button `Save` / `Update`; Cancel button (AntD default `Cancel`). Form reset each open (`:35-56`).

| Label | Name | Input | Required | Message | Options |
|---|---|---|---|---|---|
| `Type` | `type` | `select.select`, placeholder `Select type` | yes | AntD default → use `Type is required` | `Holiday`=`HOLIDAY`, `Operational`=`OPERATIONAL` |
| `Start Date - End Date` | `startDate`, `endDate` | two `input type=date` side by side (replaces RangePicker) | yes | `Start Date - End Date is required`; add check end ≥ start (RangePicker enforced it) | — |
| `Reason` | `reason` | `textarea rows=3` | no | — | — |
| (no label) | `active` | Basecoat switch (`input type=checkbox role=switch`) with text `Active`/`Inactive`; default checked on add, `status === "ACTIVE"` on edit | — | — | — |

- Submit payload: `{ type, startDate: "YYYY-MM-DD", endDate: "YYYY-MM-DD", reason, status: active ? "ACTIVE" : "INACTIVE" }` (`:58-73`). Inputs disabled + OK busy while saving.
- Add → POST; success toast `Blackout created successfully`, close; error `Failed to create blackout` (`:143-159`).
- Edit → PUT `/:id` same body (status default `ACTIVE`); success `Blackout updated successfully`, close; error `Failed to update blackout` (`:161-193`).

## Data (mock API)
- Source calls:
  - `queries.systemSetting.orderLeadTimes()` → `apiClient.systemSetting.v1SystemSettingsOrderLeadTimesGet()` (`queries/system-setting.tsx:16-24`), returns array.
  - `apiClient.systemSetting.v1SystemSettingsIdPut({ id, v1SystemSettingsIdPutRequest: { key, value, valueType, status } })`.
  - `queries.deliveryBlackouts.list({ page: 1, pageSize: 100 })` → `v1DeliveryBlackoutsGet` → `{ data: records, total: count }` (`queries/blackout.ts:6-17`).
  - `v1DeliveryBlackoutsPost`, `v1DeliveryBlackoutsIdPut`, `v1DeliveryBlackoutsIdPatch({ status })`, `v1DeliveryBlackoutsIdDelete`.
- `js/api/settings.js` (new domain object `settings`, shared with bc-integration-logs/user-guide docs — first agent creates it, others append functions):
  - `leadTimes()` → `[{ id, key, value, valueType, status, description, createdAt, updatedAt }]`
  - `updateSystemSetting(id, { key, value, valueType, status })` → updated row
  - `blackouts({ page, pageSize })` → `{ data, meta: { page, pageSize, total } }` (backend wraps as `records`/`count`; keep `{data, meta}` per PLAN contract)
  - `createBlackout(body)`, `updateBlackout(id, body)`, `patchBlackoutStatus(id, status)`, `removeBlackout(id)`
- `js/mock/settings.js`:
  - `systemSettings`: 2 rows — `{ id: 1, key: "delivery.leadTimeDays", value: "3", valueType: "INT", status: "ACTIVE", description: null, createdAt, updatedAt: null }`, `{ id: 2, key: "collection.leadTimeDays", value: "1", ... }`.
  - `deliveryBlackouts`: `{ id: number, type: "HOLIDAY"|"OPERATIONAL", startDate: "YYYY-MM-DD", endDate: "YYYY-MM-DD", reason: string|null, status: "ACTIVE"|"INACTIVE", createdAt: ISO, updatedAt: ISO|null }` (`sdk/model/v1-delivery-blackouts-get200-response-data-records-inner.ts`). 14 rows: both types, both statuses, a couple with `reason: null`, to exercise 2 pages at pageSize 10.

## Business logic to port
- None beyond: lead-time key lookup (`DELIVERY_LEADTIME_KEY`, `COLLECTION_LEADTIME_KEY`, `blackout-list.tsx:35-36`) and the payload builder above. Inline in the page.
- Backend consumers of these settings (create-order date validation) are out of this page; mock values may be read by WP-3/WP-4 via `api.settings.leadTimes()`.

## Basecoat mapping notes
- AntD `Switch` with checked/unchecked text → `input type=checkbox role=switch class="input"` + adjacent text label that updates (`Active`/`Inactive`).
- `DatePicker.RangePicker` → two `input type=date` in one `.field` row.
- `Popconfirm` → `confirm()` (modal instead of popover; accepted).
- `message.success/error` → `toast("success"|"error", text)`.

## Acceptance checklist
- [ ] Customer (no `settings.system_setting.read`) hitting `#/settings/setting-calendar` → 403.
- [ ] Lead-time inputs prefilled with `3` / `1`; clearing and pressing `SAVE` shows `Required`; saving shows `Leadtime updated successfully` and value persists after re-render.
- [ ] User without `settings.system_setting.manage` sees disabled inputs and no `SAVE`.
- [ ] Blackout table shows 10 rows, next page shows remaining 4; `?page=2` survives reload.
- [ ] Dates render like `Jan 5, 2026`; empty reason shows `-`.
- [ ] Add modal: empty submit shows required errors; Save creates row + `Blackout created successfully`.
- [ ] Edit modal prefilled (type, dates, reason, switch); `Update` → `Blackout updated successfully`.
- [ ] Toggle switch → `Status updated`; delete confirm `Yes` → `Blackout deleted successfully`.
- [ ] Without `settings.delivery_blackout.*` codes: card hidden (read), Add hidden (create), Edit hidden + switch disabled (update), Delete hidden (delete).

## Out of scope / deviations / open questions
- `useCalenderSearchParams` also parses `search`, `status`, `type`, `startDate`, `endDate` (`hooks/useCalenderSearchParams.tsx:8-12`) but no filter UI uses them — skip.
- Source fetches only the first 100 blackouts and paginates in memory; keep that (mock fetch all, slice client-side). Open question: should server-side paging be used?
- Mock admin has `*`; to test hidden states, temporarily edit mock permissions.


## Requirement changes — 2026-12-05

From [workflow/requirement.md](../../../workflow/requirement.md). Tick `[x]` with the date when done; never delete a task, strike it (`~~…~~`) and say why. Log in [requirement-changes.md](../requirement-changes.md). Line numbers are from 2026-12-05.

### MD-05 Auto-save interval — Gap

- [x] **MD-05.1** (2026-12-05) Add mock setting `planning.autoSaveMinutes`, default 1.
  Where: `js/api/settings.js` system settings. Done when: the value is readable.
- [x] **MD-05.2** (2026-12-05) Settings card to edit it (admin only).
  Where: a card in `pages/settings/setting-calendar.js` or a new settings page. Done when: changing it changes the
  planning auto-save cadence (PRD-06.4).
- Result 2026-12-05 (MD-05): mock setting `planning.autoSaveMinutes` = 1 (`js/mock/settings.js`, source: requirement MD-05;
  not in the backend yet, see backend item B6). New card **Production Planning → Draft auto-save (minutes)** on this
  page, edit needs `settings.system_setting.manage`, allowed integer range **1–60** minutes. The lead-time form now shares one renderer with it
  (same labels and messages as before).
- Alignment update (2026-12-10): renamed menu & page title from **Delivery Calendar** to **System Settings** (route `/settings/setting-calendar` unchanged), hid `Self Collection` lead time input from UI post-`ORD-07` (keeping `collection.leadTimeDays` in data/API for backward compatibility), and bounded `planning.autoSaveMinutes` to `1–60` minutes.
- Verified 2026-12-08 in [planning-draft-check.mjs](../../../scripts/planning-draft-check.mjs). Changing the setting
  from 1 to 2 minutes changes the timer on the next planning wizard. The draft is absent at the old interval and
  saved at the configured one.

### MD-06 Concrete density per panel type (decided 2026-12-05, open question 7)

The current entry point is [Master Data → Product Settings → Panel Types](../master-data/product.md#md-06-concrete-density).
The original tasks record the implementation history.

- [x] **MD-06.1** (2026-12-06, mock) Settings section **Concrete Density**: table panel type → kg/m³, add / edit / remove, seeded with
  today's backend values (XS 2370, X1 900, X2 1300, X3 1600 and their L / T shapes;
  `backend-feat-166/src/constants/AppConstants.ts`, `CONCRETE_DENSITY_KG_PER_M3_BY_PANEL_TYPE`).
  Current page: `js/pages/master-data/concrete-density.js`. Data remains in `js/api/settings.js` and `js/mock/concrete-density.js`. Backend B15.
- [x] **MD-06.2** (2026-12-06, mock) Validation: positive number, one row per panel type; a type without a row keeps the estimate warning using the configured fallback density. Done when: duplicate type and 0 are rejected.
- [x] **MD-06.3** (2026-12-06, mock) Processed plans keep `densityUsedKgPerM3`; only new or edited plans use a changed density.
- [x] **MD-06.4** (2026-12-06) Mock seed = today's backend values with a source comment
  (`CONCRETE_DENSITY_KG_PER_M3_BY_PANEL_TYPE`, `AppConstants.ts:584`) plus a **Default density** row 1000
  (`ESTIMATED_DENSITY_KG_PER_M3`, `ProductionPlanningConstants.ts:30`), used for a type without a row (with the
  estimate warning). Done when: the table shows the 12 seeded types and the default.
