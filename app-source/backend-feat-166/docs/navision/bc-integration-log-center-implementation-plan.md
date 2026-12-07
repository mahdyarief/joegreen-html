# BC Integration Log Center Implementation Plan

Purpose: historical execution checklist for Settings > BC Integration Logs, covering pull/import/push activity between JoeGreen E-Ordering and Business Central/Navision.

Status: Historical implementation plan. The current source of truth is `docs/navision/features/bc-integration-log-center.md`.

Repos:

- Backend/API: `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping`
- Worker/integration: `D:\Work\Nusantech\JoeGreen\QR\integration`
- FE: `D:\Work\Nusantech\JoeGreen\QR\fe`

Primary references:

- Backend rules: `.agent/workflows`, `.agent/rules`, `.agent/skills`
- Architecture plan: `docs/navision/bc-integration-architecture-plan.md`
- Log center source of truth: `docs/navision/features/bc-integration-log-center.md`
- Foundation summary: `docs/navision/ai-handoff/foundation-summary.md`
- Entity handoff: `docs/navision/ai-handoff/entity-implementation-handoff.md`
- SO staging source of truth: `docs/navision/features/so-staging.md`

## Implementation Principles

- MySQL is the durable source of truth for admin/audit logs.
- Redis/BullMQ is used only for queue transport and short-lived job state.
- Keep list queries light: Log Center list should read from run-level rows, not join large detail tables by default.
- Keep run rows small. Do not store raw BC payloads, request payloads, response payloads, or stack traces in the run table.
- `context` may store small retry metadata only, such as selected `customerNos` or `itemNos`; it must not store raw BC payloads.
- Keep existing tables responsible for details:
  - `tb_bc_integration_outbox` for BC push payload/retry state.
  - `tb_bc_so_staging_entry_logs` for SO staging item-level push details.
  - `tb_bc_sync_logs` for pull/import row-level anomaly/detail logs.
- Add a run-level table only for admin-friendly audit summary.
- Avoid N+1 queries. Detail endpoints should load detail rows with bounded, indexed queries.
- Reuse existing retry/enqueue use cases. Do not duplicate retry logic.
- Use existing MVP permission: `settings.system_setting.manage`.
- Admin-facing responses must use understandable labels and hide technical IDs by default.

## Final Decisions For MVP

| Topic | Decision | Status | Notes |
| --- | --- | --- | --- |
| Run table name | `tb_bc_integration_runs` | agreed | Covers pull/import/push, not only sync. |
| Run table PK | `BIGINT UNSIGNED autoIncrement` | agreed | Matches existing BC log/outbox tables. |
| Run table scope | Header/run summary only | agreed | No raw payload duplication. |
| Permission | `settings.system_setting.manage` | agreed | No new permission for MVP. |
| Pull run detail link | Add nullable `BcIntegrationRunId` to `tb_bc_sync_logs` | recommended | Makes detail query precise and light. |
| Push run detail link | `referenceType = OUTBOX`, `referenceId = outboxId` | agreed | Outbox remains push source of truth. |
| Redis history | Not source of truth | agreed | Queue status can supplement current processing only. |
| Retry logic | Dispatch to existing domain retry/enqueue logic | agreed | Keep DRY and consistent. |
| FE labels | Backend returns technical fields plus display fields | agreed | FE can render admin-friendly activity names/statuses. |
| Manual run creation | Backend creates/finds active run before enqueue | agreed | Prevents duplicate/orphan manual runs. |
| Scheduled run creation | Worker creates run when scheduled job starts | agreed | Scheduler registration is not an execution event. |
| Run context | Small JSON retry metadata only | agreed | Needed for selected customer/item import retry. |

## Proposed Run Table Fields

`tb_bc_integration_runs`:

- `id`
- `direction`
- `domain`
- `action`
- `triggerType`
- `status`
- `sourceType`
- `sourceId`
- `referenceType`
- `referenceId`
- `queueName`
- `queueJobId`
- `startedAt`
- `finishedAt`
- `totalCount`
- `successCount`
- `failedCount`
- `skippedCount`
- `retryable`
- `retryCount`
- `lastErrorCode`
- `lastErrorMessage`
- `context`
- `createdBy`
- `createdAt`
- `updatedAt`

Not included in MVP:

- `warningCount`
- `requestPayload`
- `responsePayload`
- `rawPayload`
- `stackTrace`

## Status And Label Mapping

Run statuses:

- `PENDING`
- `PROCESSING`
- `SUCCESS`
- `PARTIAL_SUCCESS`
- `FAILED`
- `RETRY_SCHEDULED`
- `CANCELLED`

Admin labels:

| Technical | Admin label |
| --- | --- |
| `PENDING` | Pending |
| `PROCESSING` | Processing |
| `SUCCESS` | Successful |
| `PARTIAL_SUCCESS` | Partially successful |
| `FAILED` | Failed |
| `RETRY_SCHEDULED` | Retry scheduled |
| `CANCELLED` | Cancelled |

Activity labels:

| Domain + Action | Admin label |
| --- | --- |
| `CUSTOMER` + `PULL` | Sync Customers from BC |
| `CUSTOMER` + `IMPORT` | Import Customers from BC |
| `ITEM` + `PULL` | Sync Products from BC |
| `ITEM` + `IMPORT` | Import Products from BC |
| `BLANKET_SALES_ORDER` + `PULL` | Sync Blanket Sales Orders from BC |
| `PRODUCTION_ORDER` + `PULL` | Sync Production Orders from BC |
| `SO_STAGING` + `PUSH` | Send Sales Order to BC |
| `PRODUCTION_ENTRY` + `PUSH` | Send Production Output to BC |

## API Shape

Planned endpoints:

- `GET /v1/bc/integration-logs`
- `GET /v1/bc/integration-logs/summary`
- `GET /v1/bc/integration-logs/:id`
- `POST /v1/bc/integration-logs/:id/retry`

Default list behavior:

- Default date range: latest 7 or 30 days, to be finalized with FE/PM.
- Pagination required.
- Sort default: `createdAt DESC`.
- Filters: `status`, `direction`, `domain`, `action`, `triggerType`, `dateFrom`, `dateTo`, `search`.
- List response should not include raw payloads or long technical details.

Detail behavior:

- Pull/import detail loads `tb_bc_sync_logs` by `BcIntegrationRunId`.
- Push SO detail loads `tb_bc_integration_outbox` and `tb_bc_so_staging_entry_logs` by `referenceId`.
- Technical detail can be returned separately or nested under a clearly named object so FE can hide it by default.

Retry behavior:

- Pull `FAILED`: enqueue the same domain sync again.
- Import `FAILED`: enqueue selected import using small keys stored in `context.customerNos` or `context.itemNos`.
- Push SO `FAILED` or `RETRY_SCHEDULED`: use existing SO staging retry/outbox flow.
- `PARTIAL_SUCCESS`: no generic retry in MVP; show details and require data correction.
- `SUCCESS`: not retryable.

Run creation behavior:

- Manual pull/import: backend creates a run before enqueueing and passes `runId` in job data.
- Manual pull/import active guard: if an equivalent run is already `PENDING` or `PROCESSING`, backend returns the existing run instead of creating a new row.
- Manual enqueue failure: if queue enqueue fails after run creation, mark the run `FAILED`, `retryable = true`, `lastErrorCode = QUEUE_ENQUEUE_FAILED`.
- Scheduled pull: worker creates a run at job start when no `runId` exists in job data.
- Event push SO: backend creates a run when the SO staging outbox is created or requeued.
- Stale pending recovery: Log Center should detect old `PENDING` runs and present them as not started/needs retry; a cleanup job can be added later if needed.

## Confirmed

- Existing BC pull/import status endpoints are queue-only.
- Existing push SO is durable through `tb_bc_integration_outbox`.
- Existing item-level push details live in `tb_bc_so_staging_entry_logs`.
- Existing row-level pull/import details live in `tb_bc_sync_logs`.
- Success row logs are intentionally suppressed by default for pull/import.
- MVP permission is `settings.system_setting.manage`.
- Worker summaries already expose enough counters to populate `totalCount`, `successCount`, `failedCount`, and `skippedCount` without expensive detail-table aggregation.

## Assumptions

- Admin users need a durable run history, not only live queue status.
- A run-level table is enough for FE list/summary without scanning detail tables.
- `BcIntegrationRunId` on `tb_bc_sync_logs` is acceptable as nullable for backward compatibility.
- Existing queue deduplication should remain unchanged; `runId` should not be part of dedupe keys unless a batch proves otherwise.
- FE can use backend display fields to avoid duplicating label logic.
- Retry rows can be represented as new run rows while old failed runs remain available for audit history.

## Need Confirm Later

- Default date range: 7 days or 30 days.
- Whether `PARTIAL_SUCCESS` should ever expose a retry action after data correction.
- Whether Inventory Balance should be included in the first FE version or hidden until backend flow exists.
- Whether generated SDK is required immediately after backend API batch or can wait until all backend endpoints are stable.
- Exact stale pending threshold, e.g. 30 minutes or 60 minutes.

## Batch 0 - Preflight And Plan Finalization

Goal: lock the implementation surface before editing runtime code.

- [x] Audit existing BC tables and responsibilities.
- [x] Audit existing queue-only status endpoints.
- [x] Audit existing permission pattern.
- [x] Confirm permission for MVP: `settings.system_setting.manage`.
- [x] Confirm 3 repos are impacted.
- [x] Confirm `context JSON` is allowed for small retry metadata only.
- [x] Confirm summary counters are worth keeping for lightweight list rendering.
- [x] Create this implementation plan.
- [x] Final review with user before implementation starts.

Done criteria:

- [x] User confirms plan is acceptable.
- [x] No runtime code has been changed.

## Batch FE-0 - FE Settings Pattern Audit

Goal: prepare a mock-first UI track so PM/user can review the Settings page while backend and worker implementation continues.

- [x] Audit FE route/menu pattern for Settings.
- [x] Audit FE table/list component conventions.
- [x] Audit FE drawer/modal conventions.
- [x] Audit FE filter/search/date component conventions.
- [x] Audit FE toast/notification/action button conventions.
- [x] Confirm local mock data location/pattern.
- [x] Confirm FE dev server command from FE `package.json`.

Done criteria:

- [x] UI implementation surface is known.
- [x] No SDK generation is needed for mock UI.

Batch FE-0 notes:

- FE repo is `D:\Work\Nusantech\JoeGreen\QR\fe`.
- FE uses React Router v7 filesystem routes under `app/routes`; no manual route registration is needed.
- Settings sidebar menu is in `app/routes/_dashboard/sidebar.tsx`.
- Existing Settings page pattern is `app/routes/_dashboard.settings.setting-calendar._index`.
- Existing Settings permission uses `settings.system_setting.read` for page access and `settings.system_setting.manage` for management actions; Log Center MVP should use `settings.system_setting.manage`.
- UI components are Ant Design-based: `Table`, `Card`, `Form`, `Select`, `DatePicker.RangePicker`, `Modal`, `Button`, `Segmented`, `message`/`App.useApp().notification`.
- Existing list pattern uses route-local `route.tsx`, `*-list.tsx`, `*-filter.tsx`, and route-local hooks for search params.
- There is an existing `queries/bc-integration.ts` module for BC query keys and API helpers; mock UI can avoid SDK first, then Batch 8 can add real query helpers after SDK generation.
- Existing status display can reuse local `components/tag.tsx`; Ant Design `Tag` is also used in reports.
- Detail UI can use Ant Design `Modal` for mock-first MVP because drawers are not a strong existing pattern in this FE.
- FE dev command is `yarn dev`; typecheck command is `yarn typecheck`; build command is `yarn build`; SDK generation command is `yarn generate-sdk`.

## Batch FE-1 - Mock UI BC Integration Logs

Goal: make the Settings > BC Integration Logs UI reviewable with dummy data before backend API is complete.

- [x] Add Settings menu/route for BC Integration Logs.
- [x] Add mock data shaped like the planned backend contract.
- [x] Add list/table columns:
  - [x] Time
  - [x] Activity
  - [x] Direction
  - [x] Status
  - [x] Summary
  - [x] Triggered by
  - [x] Actions
- [x] Add filters for status/domain/action/date/search using mock data.
- [x] Add summary cards/counts using mock data.
- [x] Add detail drawer using mock details.
- [x] Add retry button state using `retryable`; action can be mock/no-op/toast.
- [x] Hide technical IDs by default.
- [x] Add loading/empty/error visual states if existing FE pattern supports it cleanly.
- [x] Start FE dev server or provide the exact command for user to start it.

Done criteria:

- [x] User can review UI visually before backend API/SDK is ready.
- [x] Mock data follows backend contract draft closely enough to make later SDK wiring low-risk.

Batch FE-1 notes:

- Added route `app/routes/_dashboard.settings.bc-integration-logs._index/route.tsx`.
- Added mock list implementation in `integration-log-list.tsx`.
- Added local mock contract data in `mock-data.ts`.
- Added route-local search param hook in `hooks/useBcIntegrationLogSearchParams.tsx`.
- Added sidebar menu item under Settings: `/settings/bc-integration-logs`.
- Detail UI uses Ant Design `Modal` for consistency with existing FE modal patterns.
- Retry action is intentionally mock-only until backend Log Center retry API exists.
- FE dev server started with `yarn dev` and is available at `http://localhost:5173/`.
- Route smoke check returned HTTP 200 for `http://[::1]:5173/settings/bc-integration-logs`.

## Batch 1 - Backend DB Foundation

Goal: create the durable run-level audit foundation.

- [x] Add migration: create `tb_bc_integration_runs`.
- [x] Add indexes:
  - [x] `createdAt`
  - [x] `status, createdAt`
  - [x] `domain, createdAt`
  - [x] `action, createdAt`
  - [x] `referenceType, referenceId`
  - [x] `sourceType, sourceId`
  - [x] `queueName, queueJobId`
- [x] Add migration: nullable `BcIntegrationRunId` on `tb_bc_sync_logs`.
- [x] Add index on `tb_bc_sync_logs.BcIntegrationRunId`.
- [x] Add Sequelize model `BcIntegrationRunModel`.
- [x] Update `AllModel`.
- [x] Update `TModels`.
- [x] Add constants/types in `AppConstants.ts`.
- [x] Include `context JSON nullable` in `tb_bc_integration_runs`.

User-run commands after this batch:

- [ ] Backend migration: `yarn db:migrate`
- [ ] Backend typecheck/build command, to be confirmed from `package.json`

## Batch 2 - Backend Run Writer Helpers

Goal: centralize run lifecycle writes so controllers/usecases do not duplicate status logic.

- [x] Add helper/usecase to create run.
- [x] Add helper/usecase to find active manual run by domain/action/context where applicable.
- [x] Add helper/usecase to attach queue job metadata.
- [x] Add helper/usecase to mark `PROCESSING`.
- [x] Add helper/usecase to mark final success/partial/failed/retry-scheduled/cancelled.
- [x] Add counter mapper helpers.
- [x] Add error sanitizer for `lastErrorCode` and `lastErrorMessage`.
- [x] Add enqueue-failure handling helper to mark run failed when BullMQ enqueue fails.
- [x] Keep methods small and transaction-friendly.

Done criteria:

- [x] Existing BC flows can create/update runs through one shared interface.
- [x] No raw payload stored in run table.

## Batch 3 - Backend Enqueue Integration

Goal: create run rows before enqueueing manual pull/import jobs and pass `runId` to worker job data.

- [x] Customer pull manual sync creates run.
- [x] Item pull manual sync creates run.
- [x] BSO pull manual sync creates run.
- [x] Customer selected import creates run.
- [x] Item selected import creates run.
- [x] Manual pull/import returns an existing active run instead of creating duplicate `PENDING` rows.
- [x] Selected import stores only selected keys in `context`.
- [x] Job payload includes `runId`.
- [x] Return `runId` in enqueue responses.
- [x] Keep existing queue deduplication behavior stable.

Done criteria:

- [x] Manual sync/import returns durable `runId`.
- [x] FE can link polling or log detail to a durable run.

## Batch 4 - Worker Run Updates For Pull And Import

Goal: worker updates run rows for customer/item/BSO pull/import outcomes.

- [x] Add worker DB helper for `tb_bc_integration_runs`.
- [x] Worker marks run `PROCESSING` at job start.
- [x] Worker creates scheduled run when job data has no `runId`.
- [x] Customer pull marks success/partial/failed.
- [x] Item pull marks success/partial/failed.
- [x] BSO pull marks success/partial/failed.
- [x] Customer import marks success/partial/failed.
- [x] Item import marks success/partial/failed.
- [x] Insert `BcIntegrationRunId` into `tb_bc_sync_logs` where available.
- [x] On BC down/timeout/auth error, run captures sanitized error even if no row-level log exists.

User-run commands after this batch:

- [ ] Worker typecheck/build command, to be confirmed from `integration/package.json`

## Batch 5 - Push SO Run Integration

Goal: connect SO staging outbox lifecycle to integration runs without replacing outbox.

- [x] Create run when SO staging outbox is created.
- [x] Create a new run for manual SO retry attempts while preserving previous failed run history.
- [x] Store `referenceType = OUTBOX`.
- [x] Store `referenceId = outboxId`.
- [x] Worker marks run `PROCESSING` when outbox is claimed.
- [x] Worker marks run `SUCCESS` when outbox succeeds.
- [x] Worker marks run `RETRY_SCHEDULED` or `FAILED` when outbox fails.
- [x] Existing order-level retry creates a fresh run and keeps the outbox as source of truth.

Done criteria:

- [x] Push SO appears in Log Center.
- [x] Outbox remains the source of truth for push retry/payload/detail.

## Batch 6 - Backend Log Center Read APIs

Goal: provide FE with admin-friendly list, summary, and detail APIs.

- [x] Add schemas for list/detail/retry params.
- [x] Add list usecase with pagination and bounded filters.
- [x] Add summary usecase with lightweight grouped counts.
- [x] Add detail usecase.
- [x] Add retry usecase that dispatches to existing retry/enqueue logic.
- [x] Add stale pending presentation logic for old `PENDING` runs.
- [x] Add controller methods.
- [x] Add routes under `BcIntegrationRouter`.
- [x] Guard routes with `PERMISSION_CODE.SETTINGS.SYSTEM_SETTING.MANAGE`.
- [x] Add Swagger annotations.
- [x] Add locale keys if new user-facing messages are introduced.

Done criteria:

- [x] FE can render Log Center without touching technical tables directly.
- [x] List query does not join large detail tables.

## Batch 7 - REST Client Smoke Files

Goal: make backend verification easy before FE work.

- [ ] Add HTTP smoke file for list logs.
- [ ] Add HTTP smoke file for summary.
- [ ] Add HTTP smoke file for detail.
- [ ] Add HTTP smoke file for retry where safe.
- [ ] Keep examples aligned with existing `docs/navision/http/*.http` pattern.

Done criteria:

- [ ] Backend endpoints can be checked from VSCode REST Client.

## Batch 8 - FE Settings Log Center

Goal: replace mock data with generated SDK/real backend APIs.

- [x] Replace mock list with SDK/API list call.
- [x] Replace mock summary with SDK/API summary call.
- [x] Replace mock detail drawer with SDK/API detail call.
- [x] Replace mock retry action with SDK/API retry call.
- [x] Keep retry action visible only when `retryable = true`.
- [x] Preserve admin-friendly labels and hidden technical IDs.
- [x] Handle API loading/empty/error states.

SDK note:

- [x] Generate SDK after Batch 6 backend API is stable and before Batch 8 API wiring.

User-run commands before/during this batch:

- [x] Generate API docs if required by existing SDK workflow.
- [x] Generate FE SDK.
- [x] FE typecheck command run; Log Center has no remaining typecheck errors, but unrelated FE files still fail.

## Batch 9 - Verification And Documentation

Goal: verify end-to-end behavior and document operational expectations.

- [x] Backend typecheck/build passes.
- [ ] Worker typecheck/build passes.
- [ ] FE typecheck/build passes or known unrelated failures documented.
- [x] Migration applied successfully.
- [ ] Manual customer pull creates run and updates final status.
- [ ] Manual item pull creates run and updates final status.
- [ ] Manual BSO pull creates run and updates final status.
- [ ] Manual Production Order pull creates run and updates final status.
- [ ] SO staging push creates run and updates final status.
- [ ] Production Entry push creates run and updates final status.
- [ ] Failed/retryable scenario appears clearly in Log Center.
- [x] Mark committed push runs as failed when after-commit queue enqueue fails.
- [x] Keep raw outbox request/response payload out of the default Log Center detail API.
- [ ] Detail drawer shows pull row logs and push item logs correctly.
- [ ] Retry action routes to existing retry/enqueue behavior.
- [x] Add Log Center feature documentation for future BC integration flows.
- [ ] Update architecture docs with final decision if needed.

Done criteria:

- [ ] Admin can understand BC integration activity without seeing raw technical internals.
- [ ] Support/dev can trace from Log Center row to outbox/sync detail when needed.
- [ ] DB queries remain bounded and indexed.

## Batch 10A - Backend Scoped Log Search

Goal: let admins restrict Log Center keyword searches to a specific operational field while preserving the existing all-fields behavior.

- [x] Add a validated `searchField` query parameter with these values: `ALL`, `RUN_ID`, `SOURCE_ID`, `REFERENCE_ID`, `QUEUE_JOB_ID`, and `ERROR`.
- [x] Default omitted `searchField` to `ALL` for backward compatibility with existing URLs and API consumers.
- [x] Apply the same `searchField` behavior to list and summary queries through the shared WHERE-clause builder.
- [x] Keep `RUN_ID` as an exact match.
- [x] Use prefix matching for `SOURCE_ID` and `REFERENCE_ID`.
- [x] Use contains matching for `QUEUE_JOB_ID`.
- [x] Search both `lastErrorCode` and `lastErrorMessage` with contains matching for `ERROR`.
- [x] Preserve the current exact-run-id plus contains matching behavior when `searchField = ALL`.
- [x] Keep the query limited to `tb_bc_integration_runs`; do not join outbox or detail tables.
- [x] Update list and summary Swagger query parameters and descriptions.
- [x] Add focused unit tests for schema validation, backward compatibility, SQL selection, and parameterized replacements.

Done criteria:

- [x] List and summary return results from the same scoped search criteria.
- [x] Existing URLs containing only `search` keep their current behavior.
- [x] Invalid `searchField` values are rejected by request validation.
- [x] Search values remain parameterized and cannot alter the SQL query.
- [x] No database migration or additional database query is introduced.

## Batch 10B - API Contract And FE SDK Refresh

Goal: publish the final backend search contract before FE integration.

- [x] Generate the backend API documentation after Batch 10A is complete.
- [x] Verify `searchField` is present on both Log Center list and summary operations in the generated OpenAPI document.
- [x] Regenerate the FE SDK from the updated OpenAPI document.
- [x] Verify generated list and summary request types expose the same `searchField` enum values.
- [x] Do not manually edit generated SDK files.

User-run commands after Batch 10A:

- [x] Run the backend API documentation generation command.
- [x] Run the FE SDK generation command.
- [x] Share generation errors, if any, before Batch 10C starts.

Done criteria:

- [x] Backend Swagger and generated FE SDK expose the same scoped-search contract.
- [x] Generated files contain no unrelated manual changes.

## Batch 10C - FE Scoped Log Search

Goal: provide a simple field selector beside the existing Log Center keyword input.

- [x] Add search-field options: `All fields`, `Run ID`, `Source ID`, `Reference ID`, `Queue Job ID`, and `Error`.
- [x] Add `searchField` to the Log Center URL search parameters with `ALL` as the UI default.
- [x] Send `searchField` to both list and summary requests.
- [x] Reset pagination to page 1 when either the keyword or search field changes.
- [x] Keep the current 500 ms keyword debounce.
- [x] Keep the selector usable on mobile and desktop without crowding the existing filters.
- [x] Use field-appropriate English placeholder text where it improves clarity.
- [!] FE has no unit-test runner; validate URL state, request filters, defaults, and field changes through the user-run typecheck and focused UI smoke test.

Done criteria:

- [ ] Selecting `Run ID` with `105` searches only run ID `105`.
- [ ] Existing bookmarked URLs without `searchField` behave as `All fields`.
- [ ] Table rows and summary cards remain aligned after every search-field change.
- [ ] No raw payload or additional technical data is exposed in the UI.

User-run commands after Batch 10C:

- [ ] Run targeted backend tests for the Log Center schema and WHERE-clause builder.
- [ ] Run targeted FE tests for the Log Center search controls.
- [ ] Run backend and FE type-check/build commands.
