# BC Integration Logs

| | |
|---|---|
| Menu path | `/settings/bc-integration-logs` (sidebar group: Settings) |
| Visible to | INTERNAL |
| Permission | `settings.system_setting.manage` (route guard, `route.tsx:24-27`; menu uses the same code, `fe-html/js/menu.js:47`) |
| Work package | WP-8 |
| Depends on | WP-0 `components/modal.js`, `components/filter-bar.js` (debounced search), `lib/format.js`; extend `status-badge.js`; existing `dataTable()`, `toast()` |
| Size | 1198 LOC, complexity Med |
| Status | Implemented; logic/API checks PASS; browser NOT RUN — see [verification](../../testing/wp7-wp8-checks.md) |

Source dir below = `fe-feat-166/app/routes/_dashboard.settings.bc-integration-logs._index/`. Main file `integration-log-list.tsx` (abbrev. `list:`), constants `integration-log-constants.ts` (abbrev. `const:`).

## Routes
| Hash path | Page file to create | Source | Permission |
|---|---|---|---|
| `/settings/bc-integration-logs` | `fe-html/js/pages/settings/bc-integration-logs.js` (+ `bc-integration-logs-logic.js`) | `route.tsx`, `integration-log-list.tsx`, `integration-log-constants.ts`, `hooks/useBcIntegrationLogSearchParams.tsx` | `settings.system_setting.manage` |

## Screens

### `/settings/bc-integration-logs`
- `document.title = "BC Integration Logs | JOE Green"`. `pageTitle({ title: "BC Integration Logs", description: "Monitor sync, import, and push activity between E-Ordering and Business Central." })` (`route.tsx:9-17`). No back link, no header action.
- Layout: `py-6 flex flex-col gap-6` → summary tiles, filter block, table, detail modal (`list:611-891`).

#### Summary tiles (`list:307-375`, `list:489-498`, `list:613-626`, themes `const:89-122`)
4 cards, grid `1 / sm:2 / xl:4` columns. Each: icon square (48px, tinted bg), title (600), big number (28px bold), helper text (muted 13px), 4px left accent border.

| Key | Title | Helper text | Value | Icon (Lucide) | Tint token |
|---|---|---|---|---|---|
| total | `Total Activities` | `All sync activity records` | `summary.totalCount ?? logs.count ?? 0` | file-sync → `refresh-cw` / `file` | blue (`--chart-*` or info) |
| processing | `In Progress` | `Pending or currently running` | `pendingCount + processingCount` | `clock` | cyan |
| partial | `Needs Review` | `Completed with items to check` | `partialSuccessCount` | `circle-alert` | amber/warning |
| failed | `Failed / Retry` | `Failed or scheduled for retry` | `failedCount + retryScheduledCount` | `triangle-alert` | red/destructive |

Source uses raw hex (`#2563eb`, `#0891b2`, `#d97706`, `#dc2626`); PLAN forbids raw hex → map to existing tokens (`--chart-1..5`, `--destructive`) or add tokens to `css/theme.css` only.

#### Filters (`list:628-736`, options `const:46-68, 150-183`, URL hook `hooks/useBcIntegrationLogSearchParams.tsx`)
All in URL query; changing any filter (except page/pageSize) resets `page` to 1; value `ALL`/empty deletes the param (`hook:19-37`).

Row 1:
| Control | Query param | Options / placeholder | Default |
|---|---|---|---|
| `select.select` (aria-label `Search field`, width 168px) joined to search input (input-group) | `searchField` | `All fields`=ALL, `Run ID`=RUN_ID, `Source ID`=SOURCE_ID, `Reference ID`=REFERENCE_ID, `Queue Job ID`=QUEUE_JOB_ID, `Error`=ERROR. Invalid value → `ALL` (`const:70-76`) | ALL |
| search input with search icon, clearable, debounced 500ms, `replace: true` (`list:384-386`) | `search` | placeholder depends on searchField: ALL `Search run, source, reference, queue job, or error`; RUN_ID `Enter exact run ID`; SOURCE_ID `Search source ID prefix`; REFERENCE_ID `Search reference ID prefix`; QUEUE_JOB_ID `Search queue job ID`; ERROR `Search error code or message` | "" |
| Date range: two `input type=date` (placeholders `Start date`, `End date`) | `dateRange` = `YYYY-MM-DD,YYYY-MM-DD` (set only when both chosen, cleared otherwise) | — | none |

Row 2 (4 selects, grid `1 / sm:2 / xl:4`):
| Placeholder | Param | Options |
|---|---|---|
| `Status` | `status` | `All statuses`, `Pending`, `Processing`, `Successful`=SUCCESS, `Partially successful`=PARTIAL_SUCCESS, `Failed`, `Retry scheduled`=RETRY_SCHEDULED, `Cancelled` |
| `Direction` | `direction` | `All directions`, `BC to E-Ordering`=BC_TO_EORDERING, `E-Ordering to BC`=EORDERING_TO_BC |
| `Data` | `domain` | `All data`, `Customer`, `Products`=ITEM, `Blanket Sales Order`, `Production Order`, `Resource Sync`=RESOURCE, `Sales Order`=SO_STAGING, `Production Output`=PRODUCTION_ENTRY (no INVENTORY_BALANCE/SYSTEM option) |
| `Action` | `action` | `All actions`, `Pull`, `Import`, `Push` |

API params built in `list:393-432`: `{ page, pageSize, search, searchField, status, direction, domain, action, createdFrom: startOfDay(from).toISOString(), createdTo: endOfDay(to).toISOString() }`; summary uses the same minus page/pageSize.

#### Table (`list:505-609`, `list:738-761`)
Horizontal scroll (`scroll x 1300`) → `.table-container overflow-x-auto`, table `min-w-[1300px]`. Column titles with info icon + tooltip (`title` attr / Basecoat tooltip `data-tooltip`) show `columnHelpText` (`const:124-136`).

| Title | Width | Render | Tooltip |
|---|---|---|---|
| `TIME` | 160 | `createdAt` as `DD MMM YYYY HH:mm` (bold), `-` if empty (`list:139-141`) | — |
| `ACTIVITY` | 260 | bold `activityLabel`; below muted xs `${domain.replaceAll("_"," ")} / ${action}` (`-` fallbacks) | `The integration activity being processed, such as pulling master data or sending an order to BC.` |
| `DIRECTION` | 170 | `directionLabel` | `Shows whether data moves from Business Central to E-Ordering or from E-Ordering to Business Central.` |
| `STATUS` | 170 | badge with `statusLabel`, color per status (below) | multi-line: `Current result of the integration activity.` then `Pending: Waiting for the worker to start processing.` / `Processing: Currently running.` / `Successful: Completed without issues.` / `Partially successful: Completed, but some records need review.` / `Failed: Stopped because of an error.` / `Retry scheduled: Retry has been scheduled.` / `Cancelled: Stopped before completion.` / `Skipped: Skipped because a newer Resource Sync superseded this attempt.` (`list:108-137`, `const:138-148`) |
| `SUMMARY` | auto | `summaryText`; if `totalCount > 0` muted xs `Total {t} \| Success {s} \| Failed {f} \| Skipped {k}` | `Processing counts for the activity. Failed and skipped records may need admin review.` |
| `TRIGGERED BY` | 150 | `triggerTypeLabel` or `-` | `Shows whether the activity was started by schedule, system process, or an admin user.` |
| `ACTIONS` | 130, center | Detail + Retry buttons | `Open details for investigation. Retry is only available for failed retryable activities.` |

Status badge colors (`const:185-207`) → add to `status-badge.js` MAP under a `bc` namespace: SUCCESS green; PARTIAL_SUCCESS, RETRY_SCHEDULED, STALE orange/warning; FAILED, CANCELLED red/destructive; PROCESSING blue; PENDING, SKIPPED default/secondary. Label always comes from API (`statusLabel`), not the MAP.

Row actions:
- Detail: icon `eye`, title `Detail`, tooltip `View integration details`, outline primary → open detail modal.
- Retry: icon `rotate-ccw`/`refresh-cw`, title `Retry`. Tooltip: retryable → `Retry this failed activity`; else `retryDisabledReason` or `Retry is not available for this activity`. Non-retryable: muted look + `cursor-not-allowed`, click does nothing (source does not set `disabled`, keeps tooltip; use `aria-disabled="true"` so the tooltip still shows). Retryable: destructive-outline look. Busy while any retry pending (`list:500-503, 584-605`). No extra permission check (page already requires manage).
- Retry success toast: title `Retry queued`, description `The BC integration activity has been queued for retry.`; error: `Retry failed` / `The activity could not be queued for retry.` (`list:445-470`). On success reload list + summary (+ detail if open).

Pagination: server-side, URL `page` (1) / `pageSize` (10); size changer present in source → optional `select` 10/20/50/100; total text `${from}-${to} of ${total}` (`list:743-756`). Loading while fetching. Empty: `.empty` with `No BC integration activity yet` (`list:757-759`).

#### Modal — BC Activity Detail (`list:763-890`)
- `openModal({ title: "BC Activity Detail", size: ~860px })`. Footer: `Close` (outline) and `Retry` (destructive, icon, disabled unless `activeDetailLog.retryable`, busy during retry).
- On open, fetch `logDetail(runId)`; header data = mapped `detail.run` when loaded, else the clicked row (`list:480-488`).
- Descriptions grid (2 cols, bordered, small): `Activity`, `Status` (badge), `Direction`, `Triggered by`, `Created` (datetime), `Finished` (datetime or `-`), `Summary` (span 2), `Last error` (span 2, `lastErrorMessage` or `-`). Use `<dl class="grid grid-cols-2">` in a bordered table-like layout.
- Section `Details` (h5): while fetching → muted centered `Loading details...`; rows → small table (no pagination) columns `Item` (220), `Status` (160, badge; text `Skipped` when SKIPPED else raw status code), `Message`, `Reference` (180, `-` fallback); none → `.empty` `No details available for this activity`.
- Footer text (muted xs) if technicalReference: `Technical reference: {ref}`.

## Data (mock API)
- Source calls (`queries/bc-integration.ts`):
  - `queries.bcIntegration.logs(filters)` → `apiClient.bcIntegration.v1BcIntegrationLogsGet(filters)` → `data.data` = `{ records, count }` (`:173-181`).
  - `queries.bcIntegration.logSummary(filters)` → `v1BcIntegrationLogsSummaryGet` (`:182-190`).
  - `queries.bcIntegration.logDetail(runId)` → `v1BcIntegrationLogsRunIdGet({ runId })` (`:191-201`).
  - `retryBcIntegrationLog(runId)` → `v1BcIntegrationLogsRunIdRetryPost` (`:298-305`).
- `js/api/settings.js` (shared domain, append): 
  - `bcLogs(filters)` → `{ data: records, meta: { page, pageSize, total: count } }` (filter by status on `displayStatus ?? status`, direction, domain, action, createdAt range, search by searchField: RUN_ID exact `id`, SOURCE_ID/REFERENCE_ID prefix, QUEUE_JOB_ID contains, ERROR contains in `lastErrorCode`/`lastErrorMessage`, ALL any of those; newest first).
  - `bcLogSummary(filters)` → `{ totalCount, pendingCount, processingCount, successCount, partialSuccessCount, failedCount, retryScheduledCount, cancelledCount, retryableCount, byStatus: [{status,count}], byDomain: [{domain,count}] }`.
  - `bcLogDetail(runId)` → `{ run, details: { syncLogs: [], outbox: obj|null, soStagingEntries: [], detailLimit: 100 } }`.
  - `retryBcLog(runId)` → `{ originalRunId, retry: { runId, queueName, jobId, triggerType: "RETRY", deduplicationId: null, reusedActiveRun: false } }`; mock: set original row `status = "RETRY_SCHEDULED"`, `actions.canRetry = false`; `fail()` if not retryable.
- `js/mock/settings.js` → `bcIntegrationLogs` record (`sdk/model/v1-bc-integration-logs-get200-response-data-records-inner.ts`): `{ id: uuid string, direction, directionLabel, domain, domainLabel, action, actionLabel, activityLabel, triggerType: MANUAL|SCHEDULED|EVENT|RETRY, triggerTypeLabel, status, statusLabel, displayStatus (adds STALE), displayStatusLabel, sourceType, sourceId, referenceType: "OUTBOX"|null, referenceId, queueName, queueJobId, totalCount, successCount, failedCount, skippedCount, retryable, retryCount, lastErrorCode, lastErrorMessage, startedAt, finishedAt, createdAt, updatedAt, actions: { canRetry, retryDisabledReason } }`. Run detail adds `context`, `createdBy`.
  - 24 rows: every displayStatus (incl. STALE), both directions, each domain option, all 3 actions, all trigger types; ≥3 FAILED with `canRetry: true`; 1 FAILED with `canRetry: false, retryDisabledReason: "..."`; 1 with `lastErrorCode: "RESOURCE_SYNC_SUPERSEDED"`; 2 with `totalCount: 0`; dates spread over 30 days.
  - Detail fixtures (keyed by runId, fallback empty): one PUSH run with `outbox` (flowType SO_STAGING + soStagingEntries 2 rows), one PULL run with 4 `syncLogs` (SYNCED, MERGED, CONFLICT, FAILED, SKIPPED), one PRODUCTION_ENTRY outbox with `bcEntryNo`. Field shapes in `sdk/model/v1-bc-integration-logs-run-id-get200-response-data-details-*.ts`.

## Business logic to port
Port to `js/pages/settings/bc-integration-logs-logic.js` (pure, add a tiny assert self-check for `mapApiLogToUi`/`buildSummaryText`):
- `formatDateTime` (`list:139-141`) → use `lib/format.js` datetime `DD MMM YYYY HH:mm`.
- `parseDateRange` (`list:147-153`), `optionalFilter` (`list:143-145`), `parseBcIntegrationLogSearchField` (`const:70-76`).
- `buildSummaryText` (`list:155-172`): total ≤ 0 → `No item-level counts recorded`; failed>0 or skipped>0 → `{s} successful, {f} failed, {k} skipped`; else `{s} successful`.
- `mapApiLogToUi` (`list:174-212`): `lastErrorCode === "RESOURCE_SYNC_SUPERSEDED"` → status `SKIPPED`, label `Skipped`, summary `Resource Sync superseded by a newer attempt`, retryable false. Status = `displayStatus ?? status ?? "PENDING"`; label `displayStatusLabel ?? statusLabel ?? status`; retryable = `actions.canRetry`; technicalReference = `${referenceType} #${referenceId}` else `${sourceType} #${sourceId}`.
- `mapDetailRows` (`list:214-274`): outbox row (label `Production Output`/`Sales Order Push`/`BC Push` by flowType; message = error msg || code || `BC entry no: X` || `BC document no: X` || `Outbox processed.`; reference = bcEntryNo || bcDocumentNo || idempotencyKey || `Outbox #id`), syncLogs rows (status SYNCED/MERGED→SUCCESS, CONFLICT→PARTIAL_SUCCESS, SKIPPED→SKIPPED, else raw/FAILED; label externalNo||externalKey||`${entityType} #id`; message message||reasonCode||`-`; reference localEntityId||externalKey), soStaging rows (label `${externalDocumentNo ?? "Order"} / line ${blanketOrderLineNo ?? "-"}`; message error||code||(`Staging entry was created in BC.` if bcStagingId else `-`); reference `BC staging id: X` or blanketOrderNo). Order: outbox, sync, so.
- Third-party: `use-debounce` → filter-bar debounce; `dayjs` → `lib/format.js`.

## Basecoat mapping notes
- `Space.Compact` select + input → flex row with shared border (`.input-group` if present in Basecoat 1.3.0, else `flex` with `rounded-r-none`/`rounded-l-none`).
- `RangePicker` → two `input type=date`; write `dateRange` only when both set.
- Column-title info tooltips → `<span data-tooltip="...">` with info icon (Basecoat tooltip); the STATUS tooltip is multi-line — if `data-tooltip` can't do multi-line, use a `.popover` on the icon.
- `Descriptions` → 2-col `dl` grid with borders.
- Retry button "disabled but tooltip" → `aria-disabled` + guard in handler, not `disabled`.
- AntD `notification` → `toast(category, title, description)`.

## Acceptance checklist
- [ ] Customer and users without `settings.system_setting.manage` → 403; menu item hidden.
- [ ] 4 tiles show counts that change with filters (summary uses same filters, no paging).
- [ ] Changing search field updates the placeholder; typing debounces 500ms and sets `?search=`; reload restores all filters + page.
- [ ] Each select filters rows; choosing `All …` removes the param; any filter change resets page to 1.
- [ ] Date range sets `dateRange=YYYY-MM-DD,YYYY-MM-DD` only when both dates picked.
- [ ] Superseded row shows `Skipped` badge, `Resource Sync superseded by a newer attempt`, retry inert.
- [ ] Summary text rules (0 total / with failures / all success) render correctly; counts line only when total > 0.
- [ ] Retry on retryable row → `Retry queued` toast, row becomes Retry scheduled; non-retryable shows reason tooltip and does nothing.
- [ ] Detail modal: descriptions filled, `Loading details...` then detail table or `No details available for this activity`; `Technical reference:` line when present; footer Retry disabled when not retryable.
- [ ] Empty result → `No BC integration activity yet`. Table scrolls horizontally at 390px without page scroll.

## Out of scope / deviations / open questions
- No raw hex: tile/retry colors map to tokens (visual deviation accepted).
- Owner decision 2026-11-30: source gap fixed — add `Skipped` (`SKIPPED`) and `Stale` (`STALE`) to the Status filter options; the mock filter handles them.
- Real queueing/worker progress cannot be mocked; retry just flips status.
- Rest of `queries/bc-integration.ts` (customer/item/project search & import, sync status) is used by other menus, not this page.
