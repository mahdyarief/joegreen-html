# Yard Configuration

| | |
|---|---|
| Menu path | `/master-data/yard-configuration` (sidebar group: Master Data) |
| Visible to | INTERNAL |
| Permission | `master_data.yard_configuration.read` (route guard) |
| Work package | WP-2 |
| Depends on | WP-0 `lib/format.js` (number); foundation `pageTitle`, `dataTable`, `lib/form.js`. No modal/steps/upload/charts. |
| Size | ~470 LOC real source (routes 209 + `components/yard-configuration-form.tsx` 262); complexity Med (lane-capacity form state) |
| Status | Implemented; API/logic/module checks PASS; browser NOT RUN (environment blocks Chrome). See [verification](../../testing/wp1-wp2-checks.md). |

Read first: `fe-feat-166/docs/features/master_data/yard-configuration.md` (behavior contract; summarised below).

## Routes

| Hash path | Page file to create (fe-html/js/pages/...) | Source (fe-feat-166/app/routes/...) | Permission |
|---|---|---|---|
| `/master-data/yard-configuration` | `master-data/yard-list.js` | `_dashboard.master-data.yard-configuration._index/route.tsx` | `master_data.yard_configuration.read` |
| `/master-data/yard-configuration/add` | `master-data/yard-form.js` (mode `create`) | `_dashboard.master-data.yard-configuration.add/route.tsx` → `components/yard-configuration-form.tsx` | `master_data.yard_configuration.create` |
| `/master-data/yard-configuration/:id` | `master-data/yard-detail.js` | `_dashboard.master-data.yard-configuration.$id._index/route.tsx` | `master_data.yard_configuration.read` |
| `/master-data/yard-configuration/:id/edit` | `master-data/yard-form.js` (mode `edit`) | `_dashboard.master-data.yard-configuration.$id.edit/route.tsx` → same form | `master_data.yard_configuration.update` |

Register `/add` before `/:id` in `js/routes.js`. One page module serves add + edit: register two routes pointing to two
thin modules (`yard-add.js`, `yard-edit.js`) that each call `yardForm(el, ctx, "create"|"edit")` exported from
`yard-form.js`, or one module that reads mode from `ctx.path.endsWith("/add")` — pick the latter (fewer files).
`_dashboard.master-data.yard-configuration/route.tsx` is only an `<Outlet />` shell — nothing to port.

## Screens

Shared constants (copy from `components/yard-configuration-form.tsx:25-30` / `$id._index/route.tsx:20-26`):
lane status labels `CONFIGURED`→"Configured", `NEW`→"New", `NEEDS_CONFIGURATION`→"Needs Configuration",
`MISSING_FROM_BC`→"Missing from BC". Lane badge color: CONFIGURED green, MISSING_FROM_BC red, NEW/NEEDS_CONFIGURATION
orange (`$id._index/route.tsx:57`). Yard status badge: `statusBadge("ACTIVE"|"INACTIVE")` (labels "Active"/"Inactive").
Numbers: `formatNumber` = `Intl.NumberFormat("en-SG", { maximumFractionDigits })` (`app/lib/utils.ts:137-162`),
null → "-". Meters use `maximumFractionDigits: 3`.

### List — `_index/route.tsx`
- Title "Yard Configuration" (`document.title = "Yard Configuration | JOE Green"`), no description, no back link (`:92-93`).
- Header actions (`:94-111`):
  - "Sync From BC" (outline btn, refresh icon) — only if `auth.has("settings.system_setting.manage")`. `title` tooltip:
    "Pull all Resources from Business Central. View results in BC Integration Logs." While busy label "Syncing…",
    disabled + spinner. Disabled while sync status loading or errored. Click → `api.yards.enqueueResourceSync()` →
    toast success "Resource Sync queued"; error toast "Unable to queue Resource Sync", description = error message or
    "Please try again." (`:70-71`). Busy = request pending OR `status.isQueuedOrRunning`. Poll status every 5000 ms
    while `isQueuedOrRunning` (`:61`); when it goes busy→idle or `lastSuccess.runId` changes, reload the table (`:78-90`).
    Clear the interval in the page cleanup.
  - "Add New Yard Configuration" (primary btn, plus icon) → `#/master-data/yard-configuration/add`; only with
    `master_data.yard_configuration.create`.
- Warning alert when user can sync AND status load failed AND list loaded: "Resource Sync is unavailable. Refresh the page to try again." (`:113`).
- Filters (`:114-117`):
  - Segmented status → `.button-group`: All / Active / Inactive, query `status` (`ACTIVE`|`INACTIVE`, absent = All); change resets `page=1`.
  - Search input, placeholder "Search Yard Code or Name", aria-label "Search yards", search icon prefix, clearable;
    query `search` (trimmed), debounced 500 ms, resets `page=1`. Keep the input value in sync with `query.get("search")`.
- Query params: `page` (min 1), `pageSize` (1..100, default 10) (`:39-40`).
- Table (`:118-125`, fixed layout, wrap long text):

  | Title | Field | Render | Align |
  |---|---|---|---|
  | YARD CODE | `code` | text | left |
  | YARD NAME | `name` | text, break words | left |
  | AVAILABLE LANES | `availableLaneCount` | formatNumber | right |
  | YARD CAPACITY (m) | `yardCapacityMeters` | null → "Needs Configuration", else formatNumber(max 3) | right |
  | STATUS | `status` | statusBadge | left |
  | ACTIONS | — | eye btn (title "View detail", aria-label `View ${code}`) → `/:id`; pencil btn (title "Edit", aria-label `Edit ${code}`) → `/:id/edit` only with `.update` | center |

- Empty text: filters active (search or status) → "No Yard Configurations match the selected filters.", else "No Yard Configurations found." (pass as `dataTable({ empty })`).
- Load error replaces the table: error alert "Unable to load Yard Configurations. Please refresh the page." with the API message as description (`:118`). Loading: skeleton rows.
- Pagination: source shows `${from}-${to} of ${total}` + quick jumper; use `dataTable` Prev/Next with `meta = { page, pageSize, total: count }` (accepted deviation).

### Detail — `$id._index/route.tsx`
- Title = `detail.name` (fallback "Yard Configuration"), back link (history back → use `backUrl: "#/master-data/yard-configuration"`), `document.title` same (`:38-39`).
- Header action "Edit" (outline, pencil) → `/:id/edit`, only with `master_data.yard_configuration.update` (`:39`).
- Breadcrumb MASTER DATA / YARD CONFIGURATION / `{code}` (`:40`) — render only if `pageTitle` supports it; otherwise skip (no breadcrumb component in foundation).
- States (`:42`, `:61`): loading → skeleton; not found (mock `fail` with status 404) → error alert "Yard Configuration not found."; other error → "Unable to load Yard Configuration. Please refresh the page." + message.
- Info grid (`:44-50`, `dl` 1/2/4 cols): Yard Code (`code`), Yard Name (`name`), Status (badge), Available Lanes
  (formatNumber `availableLaneCount`), Yard Capacity (null → "Needs Configuration", else `${formatNumber(v,3)} m`).
- Lanes section (`:52-59`): heading "Lanes"; lane-status `select` (aria-label "Filter lane status", first option
  "All Lane Statuses" = no filter, options = 4 labels); counter `${visible} of ${total} ${total === 1 ? "lane" : "lanes"}`.
  Filter is local state (not URL). Table, not paginated, max-height ~440px scroll:
  LANE CODE (`no`), LANE NAME (`name`), STATUS (lane badge), CAPACITY (m) (`capacityMeters`, null → "-", formatNumber 3, right).
  `MISSING_FROM_BC` rows muted: `class="bg-muted text-muted-foreground"` on the `tr` (needs a `rowClass` — see Basecoat notes).

### Add / Edit form — `components/yard-configuration-form.tsx`
- Title "Add New Yard Configuration" / "Edit Yard Configuration" (`:183`), back link to list, same `document.title`.
- Load error (edit: detail; create: candidate lanes) replaces the form: "Unable to load Yard Configuration. Please refresh the page." + message (`:190`).
- Fields (3-column grid on md, `:192-228`):

  | Label | name | Input | Required | Message | Options / source |
  |---|---|---|---|---|---|
  | Yard Code | `YardCandidateId` (create) | create: searchable select, placeholder "Select Yard"; edit: read-only input showing `detail.code` | yes | "Select Yard" | `api.yards.candidates({ search })`, label `${code} - ${suggestedName}`, search debounced 500 ms |
  | Yard Name | `name` | text, placeholder "Enter Yard Name", maxlength 150 | yes, not whitespace-only | "Enter Yard Name" | create: prefilled with `suggestedName` on candidate load; edit: `detail.name` |
  | Status | `status` | select, placeholder "Select Status", default ACTIVE | yes | "Select Status" | Active (disabled when lanes loaded and 0 available lanes), Inactive |

  Name and Status disabled until lanes are loaded (create) / detail loaded (edit), and while saving (`:164-165`).
- Candidate select states (`:203-211`): "Searching Yards…", "No Yards match your search." (search non-empty), "No available Yards.";
  on error: "Unable to load Yards." + "Retry" button (refetch). Changing candidate resets name, capacities, lane filter and helper (`:213-222`), then loads `api.yards.candidateLanes(id)`; all lanes become `laneStatus: "NEW", capacityMeters: null` (`:72-76`).
- Alerts above lanes (`:229-230`): if lanes loaded and 0 non-missing lanes → warning: edit "No available lanes. This Yard can only be saved as Inactive." / create "No available lanes. Select another Yard or refresh the page.". Else in edit mode, info alert joining (space-separated) "New and returning lanes require capacity." (any NEW/NEEDS_CONFIGURATION) and "Missing lanes are excluded from Yard Capacity." (any MISSING_FROM_BC) (`:167-172`).
- Edit only: lane-status filter + counter, identical to Detail (`:231`).
- Initial capacity helper (`:232-251`), shown while any non-missing lane has no entry in `capacities` (untouched): number input id `initial-lane-capacity`, label "Initial Lane Capacity (m)", placeholder "Enter initial capacity", min ~~0.001~~ 0 (2026-12-19) max 9999.999; button "Apply to Lanes" (disabled unless `validCapacity(helper)`) fills only untouched lanes, then clears helper. A lane the user cleared still counts as touched (key present with null) — keep that.
- Lanes table (`:252-257`): LANE CODE, LANE NAME, STATUS (edit only), CAPACITY (m): missing → "-", else `input type=number step=0.001 min=0 max=9999.999 inputmode=decimal`, right-aligned, aria-label `Capacity for ${no}`, `aria-invalid` when touched and invalid. Not paginated.
- Sticky footer (`:258`): "Available Lanes" = non-missing count; "Valid Lane Capacities" = `${valid} of ${available}`; "Yard Capacity" = all valid ? `${formatNumber(total,3)} m` : "Needs Configuration". Total sums in integer millimetres (`Math.round(v*1000)`/1000). Buttons "Cancel" (→ list) and "Save" (primary, submit, disabled unless `canSave`, `:178-182`).
- Submit (`:103-158`): build payload lanes (non-missing) `{ BcResourceId, capacityMeters }`; create → `api.yards.create({ YardCandidateId, membershipVersion, name: name.trim(), status, lanes })`; edit → `api.yards.update(id, { version, membershipVersion, name, status, lanes })`.
  - Success toast "Yard Configuration Created Successfully" / "Yard Configuration Updated Successfully" → navigate to list.
  - Error toast: status 409 → "Yard Configuration Changed" / "The Yard or Resource membership changed. Your input is preserved; reload the latest data before saving again."; `INVALID_CAPACITY` → "Complete all available lane capacities." / "Use a value from 0 to 9999.999 meters with up to three decimals."; else "Unable to Save Yard Configuration" / API message or "Please review the data and try again.". Inputs are kept on error.
- Edit initialisation (`:79-88`): only CONFIGURED lanes seed `capacities`; NEW/NEEDS_CONFIGURATION start untouched. Load once per page mount (no background refetch in this port, so the "do not overwrite draft" rule is automatic).

## Data (mock API)

Source calls (`app/queries/yard-configuration.ts`): `yardConfiguration.v1YardConfigurationsGet({ page, pageSize, search, status })`,
`v1YardConfigurationsIdGet({ id })`, `v1YardConfigurationsPost({ yardCreateRequest })`, `v1YardConfigurationsIdPut({ id, yardUpdateRequest })`,
`dropdown.v1DropdownYardCandidatesGet({ search, pageSize: 100 })`, `dropdown.v1DropdownYardCandidatesIdLanesGet({ id })`,
`bcIntegration.v1BcResourceSyncResourcesStatusGet()`, `bcIntegration.v1BcResourceSyncResourcesPost({ body: {} })`.

`js/api/yards.js` (key `yards` in `js/api.js`) — note the backend list shape is NOT `{data, meta}`:
- `list({ page, pageSize, search, status })` → `{ count, records: YardConfigurationRecord[], page, pageSize, pageNum }`; search = case-insensitive on `code` or `name`.
- `get(id)` → `YardConfigurationDetail`; unknown id → reject `Error("Yard Configuration not found.")` with `err.status = 404`.
- `candidates({ search })` → `YardCandidateOption[]` `{ id, code, suggestedName }` — only candidates without a configuration.
- `candidateLanes(candidateId)` → `{ YardCandidateId, code, suggestedName, membershipVersion, lanes: [{ BcResourceId, no, name }] }`.
- `create(body)` → `{ id }`; reject 409 if `membershipVersion` mismatches; derives `availableLaneCount`, `yardCapacityMeters` (sum), all lanes CONFIGURED, `version: 1`; removes candidate from `candidates`.
- `update(id, body)` → `{ id }`; reject 409 if `version` or `membershipVersion` mismatches; set given lanes CONFIGURED with capacity, keep MISSING_FROM_BC rows, `version++`.
- `resourceSyncStatus()` → `{ queueName: "BC_RESOURCE_PULL_SYNC", isQueuedOrRunning, counts: { waiting, active, delayed }, lastSuccess: { runId } | null }`.
- `enqueueResourceSync()` → sets `isQueuedOrRunning = true`, flips back to false after ~6 s with a new `lastSuccess.runId`.

`js/mock/yards.js`:
- `yards` (detail records): `{ id: string(uuid-like), code, name, status: "ACTIVE"|"INACTIVE", availableLaneCount, yardCapacityMeters: number|null, YardCandidateId, version, membershipVersion, lanes: [{ BcResourceId, no, name, laneStatus, capacityMeters: number|null }] }`. List records are the same object without `YardCandidateId/version/membershipVersion/lanes`. `availableLaneCount` = lanes not MISSING_FROM_BC; `yardCapacityMeters` = null if any available lane lacks capacity.
- 12 yards (2 pages at 10): mix ACTIVE/INACTIVE; at least one with all lanes CONFIGURED, one with NEW + NEEDS_CONFIGURATION lanes (capacity null → "Needs Configuration"), one with a MISSING_FROM_BC lane, one INACTIVE with 0 available lanes, one with a 150-char name. Lanes 3–12 each, codes like `YRD-A-L01`, capacities with 3 decimals (e.g. 12.345).
- `yardCandidates`: 4 unconfigured candidates `{ id, code, suggestedName, membershipVersion, lanes }`, one with 0 lanes (exercises the "No available lanes" warning).

## Business logic to port

Into `js/pages/master-data/yard-logic.js` (pure, add a small assert self-check):
- `validCapacity(v)` — `yard-configuration-form.tsx:21-23` (~~0.001~~ 0..9999.999 since 2026-12-19, max 3 decimals, finite).
- `laneTotals(lanes, capacities)` → `{ available, valid, total, complete }` — `:166-176` (exclude MISSING_FROM_BC, mm-integer sum).
- `canSave(...)` — `:178-182`; `laneNotice(lanes)` — `:167-172`.
- `LANE_STATUS_LABELS`, lane badge variant map.
State (`capacities` as a plain object keyed by `BcResourceId`; "touched" = `Object.hasOwn`) lives in the page closure. Re-render only the footer + Save disabled state on capacity `input` events (do not re-render the table, or focus is lost).

No third-party libs. `use-debounce` → a 500 ms `setTimeout` in the page.

## Basecoat mapping notes

- Segmented status → `.button-group` like `truck-list.js`. Search → `.field`-less `input.input` with search icon (or WP-0 `filter-bar.js`).
- Searchable candidate Select → Basecoat `.select` combobox with a search input; async options: re-render the listbox on debounced input. Fallback: `input` + `<datalist>` is not acceptable (needs id mapping) — use the combobox.
- Lane status filter (allowClear) → native `select.select` with first option `value=""` "All Lane Statuses".
- AntD `InputNumber` per row → `input.input type=number step=0.001` (`text-right tabular-nums`), invalid via `aria-invalid="true"`.
- `Alert` → Basecoat `.alert` / `.alert[data-variant=destructive]` with icon; warning/info use `.alert` + icon.
- `Tag` colors → `.badge` variants: green = same classes as `statusBadge` ACTIVE, red = `data-variant="destructive"`, orange = outline with `chart-4`/warning token. Add `CONFIGURED/NEW/NEEDS_CONFIGURATION/MISSING_FROM_BC` to `status-badge.js` MAP only if WP-0 allows; otherwise a local `laneBadge()` in `yard-logic.js`.
- `dataTable` has no row class or max-height; for the lane tables render a local `<table class="table">` inside `.table-container max-h-[440px] overflow-y-auto` (allowed, page-local markup) instead of extending `dataTable`.
- `components/yard-configuration.css` → Tailwind utilities only (missing-row muted, right-aligned capacity, sticky footer `sticky bottom-0 bg-background border-t`). No CSS file.
- Icons needed: `refresh` (sync) — append to `js/lib/icons.js`.

## Acceptance checklist

- [ ] List: status button-group and search (500 ms debounce) write `status`/`search` to URL and reset `page`; reload keeps them.
- [ ] "Sync From BC" hidden without `settings.system_setting.manage`; click → "Resource Sync queued", label "Syncing…" and disabled until mock finishes, then table reloads.
- [ ] "Add New Yard Configuration" and row Edit hidden without create/update permission; detail Edit hidden without update.
- [ ] Empty states show the two exact copies depending on filters; capacity null shows "Needs Configuration".
- [ ] Detail: title = yard name; lane filter changes rows and "x of y lanes" counter (singular "lane" for 1); missing rows muted; unknown id → "Yard Configuration not found."
- [ ] Add: candidate search works; picking one fills Yard Name and lanes; changing candidate clears capacities; 0-lane candidate shows the warning and Save stays disabled.
- [ ] "Apply to Lanes" fills only untouched lanes; cleared lane stays empty; footer counts and total (3 decimals, "m") update live; Save enabled only when all available lanes valid.
- [ ] Capacity ~~0,~~ blank, -1, 10000, or 1.2345 marks the input invalid and blocks Save.
- [ ] Empty/whitespace Yard Name → "Enter Yard Name"; no candidate → "Select Yard".
- [ ] Edit: only CONFIGURED lanes prefilled; info notice texts shown; Active option disabled when 0 available lanes.
- [ ] Save → exact success toast and redirect to list; Cancel → list. Mock 409 (bump version in console) → "Yard Configuration Changed" toast and inputs preserved.

## Out of scope / deviations / open questions

- Skip prototype: `components/yard-configuration-demo-page.tsx`, `yard-configuration-demo.css`, `app/lib/yard-configuration-demo.ts`, `app/lib/use-yard-demo.ts`. Verified: no route imports the demo page (`grep yard-configuration-demo-page` only matches itself); the real routes use `yard-configuration-form.tsx`.
- Breadcrumbs (`Breadcrumb` component) — not in foundation; skip unless WP-0 adds one.
- Source simple pagination, quick jumper and total range are implemented; size chooser appears above 50 rows, matching the source default.
- Sync history and failures live in BC Integration Logs (WP-8); mock only toggles busy state.
- Open: should the mock reuse BC integration status from WP-8 `api/bc-integration.js`? Kept inside `api.yards` to avoid the dependency.

## Requirement changes — 2026-12-19 (MD-13)

Source: WA feedback #3.

- [x] **MD-13.1** (2026-12-19, prototype) Accept 0 as a lane capacity. The lane is Configured and counts as 0 in the
  total. Auto Lane and Production Plan Report show **No capacity** and the lane cannot be selected. Verified by
  `scripts/master-data-check.mjs` and `scripts/wa-feedback-3-check.mjs`.
- [ ] **MD-13.2** FE / BE: lower the minimum to 0 in form and API validation (and any database check), keep `null`
  separate from `0`, and reject a 0 m lane in plan allocation.
