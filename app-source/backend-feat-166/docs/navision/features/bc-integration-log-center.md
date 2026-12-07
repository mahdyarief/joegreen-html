# BC Integration Log Center

Last updated: 2026-10-18

## Purpose

This document is the current source of truth and AI entrypoint for the JoeGreen E-Ordering Business Central/Navision Integration Log Center.

Use this file for:

- AI handoff when a thread needs current Log Center context.
- Backend, worker, and FE alignment before changing integration run logging.
- Future BC integration flows that need to appear in Settings > BC Integration Logs.

Historical implementation notes remain in `../bc-integration-log-center-implementation-plan.md`.
Lark alert behavior is documented separately in `bc-lark-alerting.md`.

## AI Read Me First

- Read this file first.
- Do not full-scan the repos by default.
- Read only the file pointers relevant to the requested task.
- Keep `tb_bc_integration_runs` small; never duplicate raw BC payloads into it.
- Preserve existing domain tables as the detailed source of truth.

Suggested prompt for another AI thread:

```text
Read docs/navision/features/bc-integration-log-center.md first.
Do not full-scan the repos. Follow the file pointers based on the task type.
Keep the Log Center architecture unchanged unless the task explicitly asks for an architecture change.
```

## TL;DR

- Log Center shows one row per BC integration run.
- `tb_bc_integration_runs` is the list, summary, status, and retry eligibility source.
- `tb_bc_sync_logs` stores pull/import anomaly or row-level detail.
- `tb_bc_integration_outbox` remains the push payload and retry source of truth.
- `tb_bc_so_staging_entry_logs` stores SO staging item-level push detail.
- Redis/BullMQ is queue transport and live execution state, not durable audit history.
- Lark is notification transport, not an audit or integration-status source.
- Admin API must not expose raw request/response payloads by default.
- Permission is `settings.system_setting.manage`.

## Repo Paths

- Backend/API: `D:\Work\Nusantech\JoeGreen\QR\backend-166-crt-integration-mapping`
- Worker: `D:\Work\Nusantech\JoeGreen\QR\integration`
- FE: `D:\Work\Nusantech\JoeGreen\QR\fe`

## File Pointers By Task

Backend Log Center API:

- `src/routes/v1/BcIntegrationRouter.ts`
- `src/controllers/api/BcIntegrationController.ts`
- `src/schemas/BcIntegrationSchema.ts`
- `src/usecases/bcIntegration/logCenter`

Backend run lifecycle:

- `src/constants/AppConstants.ts`
- `src/models/BcIntegrationRunModel.ts`
- `src/models/BcSyncLogModel.ts`
- `src/usecases/bcIntegration/run/BcIntegrationRunWriterUseCase.ts`
- `migrations/20260717000001-create-tb_bc_integration_runs.js`
- `migrations/20260717000002-add-run-id-to-tb_bc_sync_logs.js`

Backend enqueue integration:

- Customer/item/BSO/production-order enqueue use cases under `src/usecases/bcIntegration`
- SO push helper: `src/usecases/order/helpers/OrderBcSoStagingOutboxHelper.ts`
- Production Entry push helper: `src/usecases/stockMovement/helpers/StockMovementBcProductionEntryOutboxHelper.ts`

Worker logging:

- `D:\Work\Nusantech\JoeGreen\QR\integration\src\handlers\bc\runLog.ts`
- Customer/import handlers under `integration/src/handlers/bc`
- Item/import handlers under `integration/src/handlers/bc`
- BSO pull DB helpers under `integration/src/handlers/bc/bsoPullSync`
- SO staging push handler under `integration/src/handlers/bc/soStagingPush`

FE Log Center:

- `D:\Work\Nusantech\JoeGreen\QR\fe\app\queries\bc-integration.ts`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.settings.bc-integration-logs._index\route.tsx`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.settings.bc-integration-logs._index\integration-log-list.tsx`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.settings.bc-integration-logs._index\integration-log-constants.ts`
- `D:\Work\Nusantech\JoeGreen\QR\fe\app\routes\_dashboard.settings.bc-integration-logs._index\hooks\useBcIntegrationLogSearchParams.tsx`

Testing:

- `../testing/log-center/bc-integration-log-center-fe-smoke-test.md`
- `../testing/log-center/bc-integration-log-center-e2e-checklist.md`

Lark technical alerting:

- `bc-lark-alerting.md`

## Table Responsibilities

| Table | Responsibility | Log Center Usage |
| --- | --- | --- |
| `tb_bc_integration_runs` | Run-level admin summary for pull/import/push | List, summary, status, retry eligibility |
| `tb_bc_sync_logs` | Pull/import anomaly or row-level details | Detail modal for pull/import runs |
| `tb_bc_integration_outbox` | Durable push payload and retry source of truth | Push detail and retry dispatch |
| `tb_bc_so_staging_entry_logs` | SO staging item-level push details | Detail modal for SO push runs |

## Run Lifecycle

Manual pull/import:

1. Backend creates or reuses an active run.
2. Backend enqueues BullMQ job with `runId`.
3. Worker marks run `PROCESSING`.
4. Worker writes anomaly/details with `BcIntegrationRunId` where relevant.
5. Worker marks final status and counters.

Scheduled pull:

1. Scheduler enqueues job.
2. Worker creates a run when job data has no `runId`.
3. Worker follows the same processing and finalization path.

Push:

1. Backend creates the durable outbox/domain record.
2. Backend creates run with `referenceType = OUTBOX` and `referenceId = outboxId`.
3. Worker processes the outbox.
4. Worker marks run final status from the outbox result.

If DB commit succeeds but Redis/BullMQ enqueue fails, mark the run `FAILED` with sanitized enqueue error. Do not leave it as permanently `PENDING`.

## Domain And Action Mapping

| Domain | Action | Admin Activity |
| --- | --- | --- |
| `CUSTOMER` | `PULL` | Sync Customers from BC |
| `CUSTOMER` | `IMPORT` | Import Customers from BC |
| `ITEM` | `PULL` | Sync Products from BC |
| `ITEM` | `IMPORT` | Import Products from BC |
| `BLANKET_SALES_ORDER` | `PULL` | Sync Blanket Sales Orders from BC |
| `PRODUCTION_ORDER` | `PULL` | Sync Production Orders from BC |
| `SO_STAGING` | `PUSH` | Send Sales Order to BC |
| `PRODUCTION_ENTRY` | `PUSH` | Send Production Output to BC |

## Statuses

- `PENDING`
- `PROCESSING`
- `SUCCESS`
- `PARTIAL_SUCCESS`
- `FAILED`
- `RETRY_SCHEDULED`
- `CANCELLED`

Old `PENDING` or `PROCESSING` runs can be presented as stale/needs attention by the API/FE. Cleanup automation is a later enhancement.

## API Contract

Endpoints:

- `GET /v1/bc/integration-logs`
- `GET /v1/bc/integration-logs/summary`
- `GET /v1/bc/integration-logs/:runId`
- `POST /v1/bc/integration-logs/:runId/retry`

Rules:

- Use pagination for list.
- Use bounded filters.
- Sort newest first.
- Do not join large detail tables in list/summary queries.
- Detail query is bounded for MVP, currently up to 200 detail rows per collection.

Scoped keyword search:

- Omitted `searchField` defaults to `ALL` and preserves the original broad search behavior.
- Supported fields are `ALL`, `RUN_ID`, `SOURCE_ID`, `REFERENCE_ID`, `QUEUE_JOB_ID`, and `ERROR`.
- `RUN_ID` uses exact matching; source and reference IDs use prefix matching.
- Queue job IDs and sanitized error fields use contains matching.
- List and summary endpoints apply the same scoped search through their shared WHERE-clause builder.

## Retry Rules

- Failed/retryable full pull: enqueue the same domain sync again.
- Failed selected import: enqueue selected import using small keys from `context.customerNos` or `context.itemNos`.
- Failed/retryable SO push: use the existing SO staging outbox retry flow.
- Failed/retryable Production Entry push: use the existing Production Entry outbox retry flow.
- Production Entry sourced from Stock Movement also requires a current active source and retry-safe outbox. Compensation/already-undone sources and CANCELLED outboxes cannot be retried, even if the historical run was retryable. See [Stock Movement Undo](../../stock_movement/undo.md#bc-eligibility-and-retry-safety) for the shared guards.
- `SUCCESS`, active processing, cancelled, and non-retryable validation failures must not retry.
- `PARTIAL_SUCCESS` has no generic retry in MVP; admin should inspect details and fix data first.

Only these pull/import domains currently have Log Center retry handlers:

- `CUSTOMER`
- `ITEM`
- `BLANKET_SALES_ORDER`
- `PRODUCTION_ORDER`

## FE Behavior

Settings > BC Integration Logs should be readable for non-technical admins:

- Show activity name, direction, status, summary counts, time, triggered by, and action buttons.
- Hide raw IDs and raw payloads by default.
- Show technical references only as secondary detail when useful for support.
- Use current backend action availability: list `records[].actions.canRetry` and detail `run.actions.canRetry`, with `retryDisabledReason`. Historical `retryable = true` alone does not authorize retry; the mutation revalidates current state.
- Use browser-local time for MVP; no timezone label is shown.

## How To Add A New BC Flow

- [ ] Add/confirm `BC_INTEGRATION_RUN.DOMAIN` and `ACTION` constants.
- [ ] Create a run before manual enqueue, or create it in worker for scheduled jobs.
- [ ] Pass `runId` in BullMQ job data when backend creates the run.
- [ ] Mark `PROCESSING` at worker start.
- [ ] Mark final status with `totalCount`, `successCount`, `failedCount`, and `skippedCount`.
- [ ] Store only small retry metadata in `context`.
- [ ] Do not store raw payloads in `tb_bc_integration_runs.context`.
- [ ] For pull/import details, write `BcIntegrationRunId` to `tb_bc_sync_logs`.
- [ ] For push details, keep durable payload in the domain/outbox table and link run through `referenceType/referenceId`.
- [ ] Add retry dispatch only when the domain has safe deterministic retry behavior.
- [ ] Update backend Swagger and FE labels/filter options if the new domain appears in Log Center.
- [ ] Add or update smoke test notes.

## Gotchas

- Summary counts and detail row counts can differ.
- Pull/import success rows are intentionally not always logged in `tb_bc_sync_logs`.
- SO push `totalCount` may include item staging posts plus the final BC process call.
- Production Entry detail is outbox-backed and should not show raw payload.
- `tb_bc_integration_runs.context` is not a payload archive.
- Redis/BullMQ history can expire and must not be treated as audit history.
- Admin-facing messages must be sanitized and understandable.
- A Lark delivery failure must not change the persisted run status or retry eligibility.

## Related Docs

- Lark technical alerting: `bc-lark-alerting.md`
- Historical plan: `../bc-integration-log-center-implementation-plan.md`
- FE smoke test: `../testing/log-center/bc-integration-log-center-fe-smoke-test.md`
- E2E checklist: `../testing/log-center/bc-integration-log-center-e2e-checklist.md`
- Architecture context: `../bc-integration-architecture-plan.md`
- SO staging source of truth: `so-staging.md`
- BSO as Project source of truth: `bso-as-project.md`
