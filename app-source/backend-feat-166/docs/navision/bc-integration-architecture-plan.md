# BC/Navision Integration Architecture Plan

This document is the global implementation guardrail for JoeGreen E-Ordering x Business Central/Navision.

It is intentionally not a final migration spec. Adjust per track when real implementation details require it, but keep the architecture decisions explicit and update this document when the direction changes.

Track-specific feature documents are the runtime source of truth when an older planning statement conflicts with implemented behavior. Resource/Yard ownership and cutover are in [the Yard guide](../production-planning/yard-configuration.md); other BC domains remain under `features/`.

## Goals

- Keep E-Ordering stable when BC is slow, unavailable, or returns validation errors.
- Avoid direct fire-and-forget writes to BC.
- Keep DB queries predictable with indexed local reference tables.
- Make sync failures auditable and retryable.
- Support multi-instance backend deployment safely.
- Keep implementation track-by-track instead of forcing all domain decisions upfront.

## Runtime Ownership

| Runtime | Responsibility |
|---|---|
| Frontend | Trigger admin/manual sync, show sync status, show integration errors if needed. |
| Backend API | Own business transaction, validation, DB writes, admin APIs, enqueue jobs. |
| Worker BullMQ | Execute scheduled pull jobs, process outbox writes to BC, retry background work. |
| Redis/BullMQ | Job transport and short technical retry. Not the business source of truth. |
| Database | Source of truth for reference snapshots, outbox status, payload audit, retry state. |

Rules:

- Backend may enqueue jobs but should not run long sync loops inside request handlers.
- Worker processes BC API calls for scheduled pull and async push.
- Recurring jobs must use BullMQ `upsertJobScheduler` with 6-field cron patterns.
- Do not use `node-cron`, `node-schedule`, or `setInterval`.

## Pull Strategy

Pull means BC -> E-Ordering.

Use BC reference tables as the first landing zone. Do not write BC response directly into domain tables unless the track explicitly decides that behavior.

```text
BC API
  -> worker scheduled/manual sync job
  -> tb_bc_* reference table upsert
  -> optional domain mapping/update
  -> cache invalidation if exposed through API
```

### Pull Object Families

| BC Object | Local Landing | Notes |
|---|---|---|
| Customer | `tb_bc_customers` | Current domain mapping is documented in `features/customer-bc-sync.md`. |
| Item | `tb_bc_items` | Current Item/Product Master mapping is documented in `features/item-product-master-bc-sync.md`. |
| Item UOM | `tb_bc_item_uoms` | Needed for secondary UOM/quantity rules. |
| Location | deferred | PM confirmed Location is not used for current MVP implementation. Keep API contract only. |
| Resource | `tb_bc_resources` | Standalone BC_RESOURCE_PULL_SYNC; reused by Yard, Generate QR and Production Entry. |
| BSO Header | `tb_bc_blanket_sales_orders` | Contract/order reference. |
| BSO Line | `tb_bc_blanket_sales_order_lines` | Contract line reference and SO staging dependency. |
| Released Prod Order Header | `tb_bc_released_prod_orders` | Production reference. |
| Released Prod Order Line | `tb_bc_released_prod_order_lines` | Production Entry dependency. |
| Inventory Balance | TBD | Endpoint not confirmed. |

### Reference Table Shape

Reference tables should contain normalized query columns plus raw payload:

```text
id
bcKey / external key columns
display/search columns
status fields when available
lastSyncedAt
rawPayload JSON
createdAt
updatedAt
```

Do not store only raw JSON. Important keys and frequently filtered fields must be real columns with indexes.

MVP decision:

- Do not add `deletedAt` to BC reference tables yet.
- Tracks that need current-snapshot filtering may use an indexed active marker such as `isActiveFromBc`; Production Order and Resource references already use this pattern.

### Pull Idempotency

Use BC business keys for upsert:

| Object | Upsert Key |
|---|---|
| Customer | `no` |
| Item | `no` |
| Item UOM | `itemNo + code` |
| Location | `code`, deferred for MVP |
| Resource | `no` |
| BSO Header | `no` |
| BSO Line | `documentNo + lineNo` |
| Released Prod Order Header | `no` |
| Released Prod Order Line | parent production order `no` + `lineNo` |

Keep technical BC `id` when available, but do not rely on it as the only business lookup key.

## Push Strategy

Push means E-Ordering -> BC.

Use DB outbox/log as the durable source of truth. BullMQ jobs should reference the outbox row by ID.

```text
Backend business action
  -> DB transaction writes local domain data
  -> DB transaction creates integration outbox row
  -> enqueue BullMQ job { outboxId }
  -> worker sends request to BC
  -> worker updates outbox status/result/error
```

### Push Flows

| Flow | Source | BC Target | Notes |
|---|---|---|---|
| Sales Order staging | Order / Order Item | `actJGPSOEntries` + `JGPIntegrationMgt_CreateSOFromStaging` | Confirmed UAT. Current behavior is documented in `features/so-staging.md`; process response is HTTP `200` with a string value. |
| Create Production Order | QR Batch | `actJGPProdOrderEntries` + `JGPIntegrationMgt_fnCreateReleasedProdOrderFromStaging` | Flag-gated outbox flow; success requires staging readback by returned `entryNo`. |
| Production Entry | Stock Movement using QR Batch BC snapshot | `actJGPProductionEntries` + `JGPIntegrationMgt_PostProductionEntry` | Flag-gated outbox flow. Backend allocates the required `entryNo`; current behavior is in `features/production-output.md`. |
| Update/cancel SO | TBD | TBD | Not confirmed. |

### Outbox Table Shape

Use one generic integration outbox table first unless implementation shows a strong reason to split.

```text
id
flowType              -- SO_STAGING, PRODUCTION_ORDER_CREATE, PRODUCTION_ENTRY
sourceType            -- ORDER, ORDER_ITEM, QR_BATCH, STOCK_MOVEMENT
sourceId
idempotencyKey
requestPayload JSON
responsePayload JSON nullable
status                -- PENDING, PROCESSING, SUCCESS, FAILED, RETRY_SCHEDULED, CANCELLED
attemptCount
nextRetryAt
lastErrorCode
lastErrorMessage
bcDocumentNo nullable
bcEntryNo nullable
processedAt nullable
createdAt
updatedAt
```

Required indexes:

- unique `idempotencyKey` per `flowType`
- `status + nextRetryAt`
- `sourceType + sourceId`
- `createdAt`

MVP exclusions:

- No `payloadHash` yet. `requestPayload` is stored and hash can be added later if idempotency conflicts need stronger audit.
- No per-row `maxAttempts` yet. Use global config/env.
- No `lockedAt` / `lockedBy` yet. Use atomic status update when a worker starts processing.

### Outbox Status Flow

```text
PENDING
  -> PROCESSING
      -> SUCCESS
      -> RETRY_SCHEDULED
      -> FAILED
      -> CANCELLED
```

| Status | Meaning |
|---|---|
| `PENDING` | Outbox row is created but not processed yet. |
| `PROCESSING` | Worker is currently attempting the BC call. |
| `SUCCESS` | BC create/process/post succeeded. Final state. |
| `RETRY_SCHEDULED` | Transient failure; retry after `nextRetryAt`. |
| `FAILED` | Final failure or needs manual action. |
| `CANCELLED` | Business/system decided this row should not be sent. |

Normal flow:

```text
Backend creates outbox row as PENDING
Backend enqueues BullMQ job { outboxId }
Worker atomically claims row: PENDING -> PROCESSING
Worker calls BC
Worker updates row to SUCCESS
```

Retry flow:

```text
PROCESSING
  -> RETRY_SCHEDULED
  -> PROCESSING after nextRetryAt
```

Failure flow:

```text
PROCESSING
  -> FAILED
```

Cancellation flow:

```text
PENDING / RETRY_SCHEDULED / FAILED
  -> CANCELLED
```

Do not cancel a `SUCCESS` outbox row. If the BC-side document must be changed after success, use a separate update/cancel integration flow when Navision confirms it.

Worker claim should use an atomic update:

```sql
UPDATE integration_outbox
SET status = 'PROCESSING',
    attemptCount = attemptCount + 1,
    updatedAt = NOW()
WHERE id = :id
  AND status IN ('PENDING', 'RETRY_SCHEDULED', 'FAILED')
```

If affected rows is `0`, skip the job because another worker/process already claimed or resolved it.

### Push Idempotency

Global rule:

- Backend must create or reuse one outbox row per intended BC write.
- Worker must not create duplicate BC writes when retrying the same outbox row.
- The exact idempotency key is decided per flow during implementation.

Initial candidates:

| Flow | Candidate Idempotency Key |
|---|---|
| SO staging | `SO_STAGING:{orderId}:{orderItemId or lineKey}` or `externalDocumentNo` |
| Create Production Order | `PRODUCTION_ORDER_CREATE:QR_BATCH:{qrBatchId}` |
| Production Entry | `PRODUCTION_ENTRY:{stockMovementId}` or `documentNo` |

Open gap:

- Navision has not confirmed whether `externalDocumentNo` or `documentNo` prevents duplicate processing on the BC side.

## Queue Strategy

Add BC integration queue names to backend `QUEUE_NAMES` during implementation.

Recommended MVP queue families:

| Queue | Purpose |
|---|---|
| `BC_MASTER_PULL_SYNC` | Scheduled/manual Customer and Item/Item UOM pull. Location is deferred. |
| `BC_BSO_PULL_SYNC` | Scheduled/manual BSO header + line pull. |
| `BC_RESOURCE_PULL_SYNC` | Standalone scheduled/manual Resource snapshot and Yard candidate discovery. |
| `BC_PROD_ORDER_PULL_SYNC` | Retired full pull; history/shared helpers retained, consumer not registered. |
| `BC_PUSH_OUTBOX` | Process pending outbox writes to BC. |
| `BC_RECONCILIATION` | Optional later: poll status/result when endpoint is confirmed. |

Job data should be small:

```json
{ "syncDomain": "CUSTOMER", "triggerType": "MANUAL", "triggeredByAccountId": "..." }
{ "triggerType": "MANUAL", "triggeredByAccountId": "..." }
{ "outboxId": 123 }
```

Use `syncDomain` for `BC_MASTER_PULL_SYNC`. BSO and Released Production Order queues do not need `syncDomain` because the queue itself identifies the domain.

Do not put full payloads in Redis jobs. Store payloads in DB.

MVP queue decision:

- Master data pull uses one queue, `BC_MASTER_PULL_SYNC`, with `syncDomain` in job data.
- MVP master domains are `CUSTOMER` and `ITEM`. `ITEM` includes Item UOM.
- `BC_MASTER_PULL_SYNC` can run with concurrency `3` or `4`, while deduplication/guarding prevents the same master domain from double-running.
- Location is intentionally not scheduled/implemented for MVP based on PM confirmation, even though the API contract is confirmed.
- Resource is a standalone sync domain in BC_RESOURCE_PULL_SYNC; reuse tb_bc_resources rather than duplicate the Resource master. See the Yard guide for atomic publication and run-ID guards.
- BSO remains a separate active queue. Full Released Production Order pull is retired; targeted Create PO readback remains separate and uses retained helpers.
- Header and line pulls stay in one queue per domain when BC supports `$expand`, for example BSO header + lines and Released Production Order header + lines.
- Scheduled and manual jobs for the same domain use the same queue and same processor.
- `BC_PUSH_OUTBOX` stays one queue for MVP, dispatched internally by outbox `flowType`.

## Repository Audit Notes

Audit date: 2026-07-09.

Backend findings:

- `src/config/BullMQConfig.ts` already centralizes queue names and default retry/backoff options.
- Backend startup jobs live in `src/jobs/` and are called from `initJobs()`.
- Existing scheduled jobs use BullMQ `upsertJobScheduler` and preserve existing scheduler configuration.
- `QueueManager.enqueueAfterCommit()` exists and should be used when enqueueing after a DB transaction.
- `QueueDeduplication.ts` already has a pattern for deterministic job IDs/deduplication helpers.
- Existing migrations use Sequelize CLI JS files, explicit indexes, and JSON columns where needed.
- New models must be registered in `src/models/AllModel.ts` and `TModels`.

Worker findings:

- Worker queue definitions are currently registered in `integration/src/jobs/index.ts`.
- Worker handlers are plain async functions receiving BullMQ `Job`.
- Worker concurrency/limiter is configured per queue in `queueDefinitions`.
- Worker has reusable HTTP error classification utilities under `src/utils/http/`.
- Worker already has DB, Redis, logging, graceful shutdown, and Bull Board setup.

Architecture impact:

- BC queue names must be added in both backend `QUEUE_NAMES` and worker `queueDefinitions`.
- Backend should enqueue only small job data such as `{ outboxId }`, `{ syncDomain, triggerType }`, or `{ triggerType }`.
- Worker should own BC API calls and update DB status.
- Integration outbox is still required even though BullMQ stores jobs in Redis.
- For outbox enqueue inside order/stock transactions, use `enqueueAfterCommit()` or equivalent after-commit behavior.

## Scheduling

Use BullMQ `upsertJobScheduler`, registered from backend startup jobs.

Initial schedules:

| Sync | Pattern | Notes |
|---|---|---|
| Customer | `0 0 1 * * *` | Daily 01:00 via `BC_MASTER_PULL_SYNC`, domain `CUSTOMER`. |
| Item + Item UOM | `0 30 1 * * *` | Daily 01:30 via `BC_MASTER_PULL_SYNC`, domain `ITEM`. |
| BSO | `0 30 2 * * *` | Daily 02:30 via `BC_BSO_PULL_SYNC`. |
| Resource | `0 0 3 * * *` | Default daily 03:00 Asia/Singapore via BC_RESOURCE_PULL_SYNC; BC_RESOURCE_SYNC_CRON override. Old bc-prod-order-pull-daily must be removed during cutover. |
| Inventory | TBD | Endpoint not confirmed; likely 15-60 minutes later. |
| Outbox retry sweeper | `0 */5 * * * *` | Every 5 minutes, re-enqueue due pending/failed rows. |

Manual sync:

- Backend admin endpoint creates a job in the matching pull queue.
- Use deterministic deduplication ID per entity/domain to avoid duplicate manual runs.
- Manual sync should return job/outbox status, not wait for full sync completion.

## Retry Policy

Use two layers:

| Layer | Purpose |
|---|---|
| BullMQ retry | Short technical retry for transient worker/network failure. |
| DB outbox retry | Durable business retry and manual recovery. |

Recommended worker behavior:

- Mark row `PROCESSING` before BC call.
- On success, mark `SUCCESS` with response metadata.
- On validation/business failure, mark `FAILED` and store BC error.
- On transient failure, increment `attemptCount`, set `nextRetryAt`, mark `RETRY_SCHEDULED`.
- Stop automatic retry after configured max attempts; require manual retry.

## Cache Strategy

Do not cache worker pull/write internals.

Use backend cache only for API read endpoints that expose reference/domain data to frontend.

Rules:

- Register new cache entities in `CacheKeyRegistry.ts`.
- Use tag-based invalidation after manual sync/domain update.
- Do not cache search-heavy endpoints unless bounded.
- Invalidate affected tags after successful sync job if data is exposed through API.

Potential cache entities:

- `bc-customer`
- `bc-item`
- `bc-location` (deferred)
- `bc-bso`
- `bc-released-prod-order`
- `bc-resource` (bounded default Resource dropdown cache only)

Final names must follow existing `CacheKeyRegistry.ts` style.

## Storage/File Handling

No file storage is required for the current BC MVP contract.

All known BC integration flows are JSON API calls. Store request/response payloads in DB JSON columns, not S3/GCS.

Use the storage abstraction only if future scope includes files such as Excel import/export, attachments, PDF, DO/POD sync, or long-term payload archive outside DB.

## Security and Secrets

- Store BC tenant/client credentials in environment variables.
- Never commit `http/.env`.
- Never log access tokens or client secrets.
- Log BC request identifiers, status, flow type, outbox ID, and sanitized error message.
- Redact request/response fields if future payloads contain sensitive personal or commercial data.

## Open Architecture Decisions

These are intentionally not blocking the global architecture.

| Decision | Status | When to Decide |
|---|---|---|
| BSO updates `ProjectAllowedProduct` or stays separate | need confirm | Before BSO-to-order UI/domain implementation. |
| Customer BC ref stored on `tb_customer` or separate mapping | assumption | During customer sync implementation. |
| Item maps to `tb_product_master`, `tb_item`, or separate mapping | need confirm | During item sync implementation. |
| Valid Production Entry location/resource matrix | need confirm | Before enabling Production Output permanently. |
| Ambiguous Production Entry write recovery | need confirm | Before enabling automatic retry after BC create/post starts. |
| Created official BC SO No. source | need confirm | Before order status UX/reconciliation. |
| BC status/error polling endpoint | need confirm | Before reconciliation job. |
| Inventory balance endpoint and granularity | need confirm | Before inventory sync implementation. |

## Implementation Tracks

Recommended order:

1. BC config/auth/client foundation.
2. Reference tables and pull sync for master data.
3. BSO and Released Production Order pull sync.
4. Integration outbox base table and worker processor.
5. SO staging outbox flow.
6. Production Entry outbox flow.
7. Admin/manual sync and retry endpoints.
8. Reconciliation/status polling when Navision confirms endpoint.
9. Inventory balance when endpoint is confirmed.

## Non-Goals for MVP

- Webhook from BC.
- Direct synchronous BC writes inside user-facing request flow.
- Full update/cancel Sales Order support.
- Inventory sync before endpoint confirmation.
- Storing raw payloads in S3/GCS.
