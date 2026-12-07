# BC Integration Log Center E2E Checklist

Resource/PO pull historical boundary - 20 November 2026: the combined Production Order/Resource sync and PO PULL retry cases below describe the earlier MVP. Full PO Pull is now retired; do not rerun those enqueue/retry cases. Use [the Yard guide](../../../production-planning/yard-configuration.md) for current behavior and [LOCAL Yard/Resource evidence](../../../smoke-test/yard-configuration-resource-sync-local-live-testing.md) for current verification. Earlier results remain historical; this note does not recertify other BC push/QR/stock cases.

Purpose: smoke and E2E checklist for Settings > BC Integration Logs after adding run-level audit logs for BC/Navision integration.

## Current Passive Mode Note

Production Entry push logging is conditional:

- When `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=false`, Stock In remains local-only and no Production Entry outbox/run/log-center push entry is expected.
- When `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=true`, BC-complete Stock In creates Production Entry outbox/run and Log Center should show the push lifecycle.
- Production Order and Resource pull sync logs are not affected by this flag.

Environment used:

- Backend: `http://localhost:3000`
- Worker: local `integration` worker
- DB: from `akses.env`
- Redis: from `akses.env`
- BC/UAT: existing configured BC credentials

## Verification Evidence

Evidence below was recorded through 2026-08-31. It describes the completed
local/UAT verification pass and must not be interpreted as current production
health. Unchecked scenarios are explicit coverage gaps or intentionally deferred
checks, not undocumented feature behavior.

- [x] Backend auth works.
- [x] DB migration is applied.
- [x] Redis is reachable.
- [x] Log Center list/summary/detail APIs work.
- [x] Customer pull success is logged.
- [x] BSO pull success is logged.
- [x] Customer selected import success is logged.
- [x] Customer selected import failure is logged with retry action.
- [x] Customer selected import retry dispatch works.
- [x] SO push success is logged from order approval flow.
- [x] SO push failure is logged from invalid outbox payload.
- [x] Resource dropdown cache sanity check passed.
- [x] Item selected import success/failure is logged.
- [x] Item selected import retry dispatch works.
- [ ] Item pull success/failure is logged. Intentionally skipped for now because full item pull is slow; use selected item import as lightweight coverage.
- [x] Production Order pull success is logged.
- [x] Production Order and Resource dropdowns return synced local data.
- [x] Production Order pull failure is logged.
- [x] Production Entry push success is logged.
- [x] Production Entry push permanent failure is logged.
- [x] Production Entry detail API returns safe outbox metadata without raw payload.
- [x] Production Entry retryable failure is logged.
- [x] Production Entry retry dispatch works.
- [x] SO push retry success after a recoverable failure.
- [x] Multi-line SO push detail shows all pushed item rows.
- [x] SO staging update guard is verified after an outbox exists.
- [ ] Scheduled pull failure caused by BC/auth/network issue.
- [x] Stale pending display for old `PENDING` / `PROCESSING` run.

## Preconditions

- [x] `yarn db:migrate` has been run on the target DB.

Expected:

- `tb_bc_integration_runs` exists.
- `tb_bc_sync_logs.BcIntegrationRunId` exists.
- `SequelizeMeta` contains:
  - `20260717000001-create-tb_bc_integration_runs.js`
  - `20260717000002-add-run-id-to-tb_bc_sync_logs.js`

- [x] Backend is running.

Expected:

- `GET /healthz` returns `200`.

- [x] Worker is running.

Expected:

- BullMQ jobs are picked up and run status moves from `PENDING` to `PROCESSING` or final status.

- [x] Redis is reachable.

Expected:

- Redis `PING` returns `PONG`.

## Controlled Failure Injection Strategy

Use this only for local/UAT smoke testing. Keep the failure window short and make sure no unrelated BC jobs are running.

### Failure phase

Set worker env:

```env
BC_E2E_FAILURE_ENABLED=true
BC_E2E_FAILURE_TARGET=ALL
BC_E2E_FAILURE_RETRYABLE=true
BC_E2E_FAILURE_CODE=BC_E2E_SIMULATED_FAILURE
BC_E2E_FAILURE_MESSAGE=Simulated Business Central failure for E2E smoke test
```

Restart worker, then trigger all remaining failure scenarios:

- Production Order pull failure.
- SO staging push failure.
- Production Entry push failure.

Expected:

- Each run is visible in Log Center.
- Error code/message are sanitized.
- Retryable transient failures expose retry action where the flow supports retry.

### Recovery phase

Set worker env:

```env
BC_E2E_FAILURE_ENABLED=false
```

Restart worker, then retry failed runs from Log Center or domain retry endpoints.

Expected:

- Old failed runs remain visible.
- New retry runs are created.
- Retry runs reach `SUCCESS` when BC is healthy.

Observed:

- After `BC_E2E_FAILURE_ENABLED=false` and worker restart, retry dispatch created:
  - Production Order retry `runId=64`, final `SUCCESS`.
  - SO Staging retry `runId=65`, final `SUCCESS`.
  - Production Entry retry `runId=66`, final `SUCCESS`.

## Test Cases

### 1. Auth And Basic Access

- [x] Login as internal/admin user.

Input:

- Account from `akses.env`: `INTERNAL_APP_EMAIL` / `ITNERNAL_APP_PASSWORD`

Expected:

- `POST /v1/auth/login` returns `200`.
- Response contains `data.accessToken`.

Observed:

- Login returned `200`.
- User email: `admin@gmail.com`.

### 2. Empty Log Center Read

- [x] Read Log Center list before new run exists.

Endpoint:

- `GET /v1/bc/integration-logs?page=1&pageSize=5`

Expected:

- Returns `200`.
- Response shape contains `count`, `records`, `page`, `pageSize`, `pageNum`.
- No joins to detail tables are required for this list query.

Observed:

- Returned `200`.
- Initial `count=0`, `records=0`.

- [x] Read Log Center summary before new run exists.

Endpoint:

- `GET /v1/bc/integration-logs/summary`

Expected:

- Returns `200`.
- Response contains total/status/domain counters.

Observed:

- Returned `200`.
- Initial `totalCount=0`.

### 3. Customer Pull Success

- [x] Enqueue manual Customer pull sync.

Endpoint:

- `POST /v1/bc/master-sync/customers`

Expected:

- Returns `202`.
- Response contains `runId`, `queueName`, `jobId`, `triggerType`, `deduplicationId`.
- `tb_bc_integration_runs` has a row:
  - `direction = BC_TO_EORDERING`
  - `domain = CUSTOMER`
  - `action = PULL`
  - `triggerType = MANUAL`
  - initial `status = PENDING`

Observed:

- Created `runId=1`, `jobId=59`.

- [x] Worker finalizes Customer pull run.

Expected:

- Run moves to `PROCESSING`, then final status.
- On success:
  - `status = SUCCESS`
  - `totalCount > 0`
  - `successCount = totalCount`
  - `failedCount = 0`

Observed:

- Final `SUCCESS`.
- `totalCount=17`, `successCount=17`, `failedCount=0`.

- [x] Log Center shows Customer pull run.

Expected:

- List shows activity `Pull Customer`.
- Summary success counter increases.
- Detail endpoint returns run header.

Observed:

- List showed `Pull Customer`.
- Summary `successCount=1`.
- Detail returned `200`.
- `syncLogs=0`, expected because success row logs are intentionally suppressed.

### 4. BSO Pull Success

- [x] Enqueue manual BSO pull sync.

Endpoint:

- `POST /v1/bc/bso-sync/blanket-sales-orders`

Expected:

- Returns `202`.
- Response contains `runId`, `queueName`, `jobId`, `triggerType`, `deduplicationId`.
- Run row:
  - `direction = BC_TO_EORDERING`
  - `domain = BLANKET_SALES_ORDER`
  - `action = PULL`
  - `triggerType = MANUAL`

Observed:

- Created `runId=2`, `jobId=20`.

- [x] Worker finalizes BSO pull run.

Expected:

- Run final status is `SUCCESS` when BC fetch/import succeeds.
- Counters reflect processed BSO records.

Observed:

- Final `SUCCESS`.
- `totalCount=27`, `successCount=27`, `failedCount=0`.

- [x] Log Center shows BSO pull run.

Expected:

- List filter `domain=BLANKET_SALES_ORDER` shows the run.
- Activity label is `Pull Blanket Sales Order`.
- Detail returns `200`.

Observed:

- List returned `count=1`.
- Detail returned `200`.

### 5. Customer Selected Import Success

- [x] Enqueue selected Customer import.

Endpoint:

- `POST /v1/bc/customers/import`

Input:

```json
{ "customerNos": ["C-00004"] }
```

Expected:

- Returns `202`.
- Run row:
  - `direction = BC_TO_EORDERING`
  - `domain = CUSTOMER`
  - `action = IMPORT`
  - `triggerType = MANUAL`
  - `context.customerNos = ["C-00004"]`

Observed:

- Created `runId=3`, `jobId=11`.
- Context stored: `{"customerNos":["C-00004"]}`.

- [x] Worker finalizes selected Customer import.

Expected:

- Final status `SUCCESS`.
- `totalCount=1`.
- `successCount=1`.
- `failedCount=0`.

Observed:

- Final `SUCCESS`.
- `totalCount=1`, `successCount=1`, `failedCount=0`.

- [x] Log Center shows selected Customer import run.

Expected:

- List filter `domain=CUSTOMER&action=IMPORT` shows the run.
- Detail returns context.

Observed:

- List showed `Import Customer`.
- Detail returned context.

### 6. Customer Selected Import Failure

- [x] Enqueue selected Customer import with missing Customer No.

Endpoint:

- `POST /v1/bc/customers/import`

Input:

```json
{ "customerNos": ["ZZ-NF-001"] }
```

Expected:

- Returns `202`.
- Worker final status `FAILED`.
- `totalCount=1`.
- `failedCount=1`.
- `retryable=true`.
- `lastErrorCode=BC_CUSTOMER_NOT_FOUND`.
- `lastErrorMessage` explains the missing Customer No.

Observed:

- Created `runId=7`, `jobId=14`.
- Final `FAILED`.
- `totalCount=1`, `failedCount=1`, `retryable=true`.
- `lastErrorCode=BC_CUSTOMER_NOT_FOUND`.
- `lastErrorMessage=Business Central customer not found: ZZ-NF-001`.

- [x] Log Center detail shows Customer import failure.

Expected:

- Detail returns `200`.
- `run.status = FAILED`.
- `actions.canRetry = true`.
- Error code/message visible.

Observed:

- Detail returned `200`.
- `actions.canRetry=true`.
- Error code/message visible.

### 7. Customer Selected Import Retry

- [x] Retry failed Customer import run.

Endpoint:

- `POST /v1/bc/integration-logs/:runId/retry`

Input:

- `runId=5` from an earlier missing customer test.

Expected:

- Returns `202`.
- Creates a new run, preserving the old failed run.
- New run copies retry metadata from context:
  - `context.customerNos`
- Worker processes the new job.

Observed:

- Retry returned `202`.
- Original `runId=5`.
- New `runId=6`, `jobId=13`.
- New run processed and failed again, expected because Customer No was still invalid.
- Both failed runs remained visible in Log Center.

### 8. Retry Guard For Success Run

- [x] Retry a `SUCCESS` run.

Endpoint:

- `POST /v1/bc/integration-logs/1/retry`

Expected:

- Returns `400`.
- Message explains retry is not available.
- No new retry run is created.

Observed:

- Returned `400`.
- Message: `This Business Central integration event cannot be retried`.

### 9. SO Push Success From Real Order Flow

- [x] Create dummy self-collection order.

Input:

- Account: `test1@gmail.com`
- Project: `019f6439-53d3-77eb-b001-572586dc80d7`
- BSO: `BSO-JGP18-00001`
- ProductMasterId: `019d6be6-2f6f-757b-a3c0-a75db4e576b0`
- Length: `1600`
- Quantity: `1`

Expected:

- Customer user can set active project context.
- Order create returns `201`.
- Order starts at `order_created`.

Observed:

- Created `orderId=44`.
- `orderCode=BSO_1/2026/07/000005`.

- [x] Customer approves order.

Endpoint:

- `POST /v1/orders/:orderId/customer-approval`

Expected:

- Returns `200`.
- Order status becomes `order_sent`.

Observed:

- Status became `order_sent`.

- [x] Admin approves order and creates SO push run.

Endpoint:

- `POST /v1/orders/:orderId/admin-approval`

Expected:

- Returns `200`.
- Order status becomes `order_confirmed`.
- Backend creates:
  - SO staging outbox row.
  - SO staging run row.
  - BullMQ `BC_PUSH_OUTBOX` job.

Observed:

- Order status became `order_confirmed`.
- Created `outboxId=6`.
- Created `runId=4`.

- [x] Worker finalizes SO push run.

Expected:

- Run moves `PENDING -> PROCESSING -> SUCCESS`.
- Outbox status becomes `SUCCESS`.
- SO staging entry row becomes `SUCCESS`.
- Log Center detail shows outbox and entry details.

Observed:

- Run final `SUCCESS`.
- `totalCount=2`, `successCount=2`, `failedCount=0`.
- Outbox final `SUCCESS`, attempt `1`.
- `bcEntryNo=a1137601-a481-f111-8070-7ced8de5012e`.
- 1 SO staging entry, status `SUCCESS`.
- Log Center list/detail returned `200`.

### 10. SO Push Failure Without BC Write

- [x] Create dummy invalid SO staging outbox.

Method:

- Inserted dummy `tb_bc_integration_outbox` row with invalid `SO_STAGING` payload.
- Inserted matching `tb_bc_integration_runs` row.
- Enqueued `BC_PUSH_OUTBOX` job.

Expected:

- Worker claims outbox.
- Worker fails before BC POST because payload is invalid.
- Run final status `FAILED`.
- Outbox final status `FAILED`.
- Error code/message are visible in Log Center.

Observed:

- Created `outboxId=7`.
- Created `runId=8`.
- Final run `FAILED`.
- Final outbox `FAILED`.
- `lastErrorCode=INVALID_SO_STAGING_PAYLOAD`.
- `lastErrorMessage=entries[0].blanketOrderNo is required`.

- [x] Log Center shows SO push failure.

Expected:

- Detail returns `200`.
- `actions.canRetry=true`.
- Outbox detail is present.
- SO staging entries are empty because validation failed before entry processing.

Observed:

- Detail returned `200`.
- `actions.canRetry=true`.
- Outbox detail present.
- `soStagingEntries=0`.

### 11. Resource Dropdown Cache

- [x] Read BC Resource dropdown with cacheable pagination.

Endpoint:

- `GET /v1/dropdown/bc/resources?page=1&pageSize=100`

Expected:

- Returns `200`.
- Response contains synced BC resources from local DB.
- Route-level Redis cache key is created for the first page/default page size request.
- Second identical request uses the same cache key and does not reset TTL.
- Search requests bypass route-level cache.

Observed:

- Returned `87` resources.
- Redis key existed: `cache:GET:/dropdown/bc/resources?page=1&pageSize=100`.
- TTL was `300` seconds on initial cache write.
- Second request did not reset TTL.
- Search request created no additional route-level cache key.

Notes:

- Current route-level cache exists for BC Resource dropdown only.
- BSO and Production Order Line dropdowns do not currently use route-level cache.

## Extended Test Cases

### A. Item Selected Import Success

- [x] Enqueue selected Item import.

Endpoint:

- `POST /v1/bc/items/import`

Suggested input:

```json
{ "itemNos": ["<known BC item no>"] }
```

Expected:

- Returns `202`.
- Run row:
  - `domain = ITEM`
  - `action = IMPORT`
  - `context.itemNos` stores the selected item numbers.
- Worker final status is `SUCCESS` or `PARTIAL_SUCCESS` depending on local mapping.
- Admin-level counters are based on selected Item Nos, not internal ProductMaster/Item operations.
- Log Center list/detail show the run.

Observed:

- First run before counter fix: `runId=19`, final `SUCCESS`, but `totalCount=1`, `successCount=2`.
- Worker counter mapping was fixed so selected import counters are entity-level.
- Retest after worker restart: `runId=20`, final `SUCCESS`.
- Final counters: `totalCount=1`, `successCount=1`, `failedCount=0`, `skippedCount=0`.

Notes:

- This was skipped because item processing can be slower and has more mapping rules.
- Prefer this selected-import smoke before attempting full item pull.

### B. Item Selected Import Failure And Retry

- [x] Enqueue selected Item import with missing/invalid Item No.

Expected:

- Run final status `FAILED` or `PARTIAL_SUCCESS`.
- `actions.canRetry=true` if failed count is greater than zero.
- `lastErrorCode` and `lastErrorMessage` are populated with admin-friendly sanitized values.
- Retry endpoint creates a new run and preserves the failed run.

Observed:

- First invalid run before error-summary fix: `runId=21`, final `FAILED`, counters correct but `lastErrorCode`/`lastErrorMessage` were empty.
- Worker item import error summary was added.
- Retest after worker restart: `runId=23`, final `FAILED`.
- Final counters: `totalCount=1`, `successCount=0`, `failedCount=1`, `skippedCount=0`.
- Error: `BC_ITEM_NOT_FOUND`, `Business Central item not found: ZZ-NF-ITEM-002`.
- Retry returned `202`, old `runId=23`, new `runId=24`, `jobId=6`.
- Retry run failed again as expected because Item No is still invalid.
- Retry run error: `BC_ITEM_NOT_FOUND`, `Business Central item not found: ZZ-NF-ITEM-002`.

Notes:

- Admin-facing message is now populated for missing, conflict, and failed Item import summaries.

### C. Item Pull Success Or Intentional Skip

- [ ] Enqueue manual Item pull sync.

Endpoint:

- `POST /v1/bc/master-sync/items`

Expected:

- Returns `202`.
- Run final status eventually `SUCCESS` or `PARTIAL_SUCCESS`.
- Log Center list/detail show the run.

Notes:

- Intentionally skipped for now because full item pull may take longer and can waste UAT smoke-test time.
- Selected item import success/failure is the lightweight coverage for Log Center domain `ITEM`.

### D. Production Order Pull Success

- [x] Enqueue manual Production Order pull sync.

Expected:

- Returns `202`.
- Response contains durable `runId`.
- Run row:
  - `direction = BC_TO_EORDERING`
  - `domain = PRODUCTION_ORDER`
  - `action = PULL`
  - `triggerType = MANUAL`
- Worker pulls BC Resources and Released Production Orders using bounded page/chunk behavior.
- Final status is `SUCCESS` or `PARTIAL_SUCCESS`.
- Counters are populated:
  - `totalCount`
  - `successCount`
  - `failedCount`
  - `skippedCount`
- Log Center list/detail show the run.
- Detail shows compact anomaly logs when rows are skipped/failed.

Observed:

- Created `runId=25`, `jobId=12`, `queueName=BC_PROD_ORDER_PULL_SYNC`.
- Run moved `PENDING -> PROCESSING -> SUCCESS`.
- Final counters: `totalCount=1017`, `successCount=1017`, `failedCount=0`, `skippedCount=0`.
- Log Center filter `domain=PRODUCTION_ORDER` showed `Pull Production Order`.
- Detail returned `200`, `actions.canRetry=false`, `syncLogs=0`.
- Resource dropdown returned local synced resources.
- Production Order Line dropdown returned local matched lines with `ItemId`, `ProductMasterId`, `itemCode`, `lengthMm`, and label.

Notes:

- Resource rows are synced as part of the Production Order pull job.
- Raw Resource or Production Order payload must not be stored in run context.

### E. Production Order Pull Failure And Retry

- [x] Force a safe Production Order pull failure, or use a known invalid/local-only scenario if available.

Expected:

- Run final status is `FAILED` or `PARTIAL_SUCCESS`.
- `lastErrorCode` and `lastErrorMessage` are sanitized.
- `actions.canRetry=true` when the failed run is retryable.
- Retry endpoint creates a new run and re-enqueues `BC_PROD_ORDER_PULL_SYNC`.
- Old failed run remains visible.

Risk:

- Forcing BC/auth/network failure can affect other worker jobs while the test config is invalid.

Observed:

- Used controlled worker failure injection:
  - `BC_E2E_FAILURE_ENABLED=true`
  - `BC_E2E_FAILURE_TARGET=ALL`
  - `BC_E2E_FAILURE_RETRYABLE=true`
- Manual Production Order pull created `runId=59`, `jobId=19`.
- Worker final status:
  - `status=FAILED`
  - `retryable=true`
  - `lastErrorMessage=Simulated Business Central failure for E2E smoke test`
- Log Center list/detail returned the failed run.
- Note: this run was created before the worker was restarted with the latest error-code normalization patch, so `lastErrorCode=BcIntegrationError`. After restart, retryable injected errors should preserve `BC_E2E_SIMULATED_FAILURE`.
- Retry after disabling failure injection created `runId=64`.
- Retry run final status:
  - `status=SUCCESS`
  - `totalCount=1017`
  - `successCount=1017`
  - `failedCount=0`
  - `retryable=false`

### F. Production Entry Push Success

- [x] Create a QR Batch with a user-selected Actual Resource and complete BC Production Order mapping.

Current primary procedure:

- Follow `../production-order/production-output-mvp-e2e-smoke-test.md` for Generate QR -> Create Production Order -> Stock In -> Production Entry.
- The older Released Production Order selection path remains legacy-supported but hidden in FE.

Precondition:

- `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=true`.
- For the current primary path, `BC_CREATE_PROD_ORDER_FROM_QR_ENABLED=true` and the Create Production Order outbox must already be `SUCCESS`.

Expected:

- QR Batch create validates:
  - Product has a valid BC Item mapping.
  - Resource exists locally.
  - PC UOM conversion exists.
- Create Production Order worker/readback completes the QR Batch BC Production Order fields.
- QR Batch stores the Production Order and Resource snapshot fields required by Stock In.

- [x] Stock In bundles from the QR Batch.

Expected:

- Stock In succeeds.
- Backend creates one Production Entry outbox per created Stock Movement only when `BC_PRODUCTION_OUTPUT_PUSH_ENABLED=true`.
- Backend creates one Integration Run only when Production Entry outbox is created:
  - `direction = EORDERING_TO_BC`
  - `domain = PRODUCTION_ENTRY`
  - `action = PUSH`
  - `referenceType = OUTBOX`
  - `referenceId = outboxId`
- Worker finalizes outbox/run as `SUCCESS`.
- Log Center list/detail show Production Entry push status.
- Detail shows safe Production Entry outbox info without raw `requestPayload` or `responsePayload`.

Observed:

The evidence below used the legacy Released Production Order selection path before Create Production Order became the primary Generate QR flow. It remains valid Log Center/outbox evidence, but it is not the current primary UI procedure.

- Used Production Order line:
  - `BcReleasedProdOrderLineId=82288196-7837-4f83-8b2a-b29037fe28a4`
  - `prodOrderNo=PROD26-06251`
  - `itemNo=PC10040076003200W45`
  - `remainingQuantity=3.840000`
- Used Resource: `A1-00`.
- Created QR Batch:
  - `id=019f7b5b-35d4-777c-956c-6bdd9823dbc4`
  - `batchCode=BATCH-26070006`
  - `ItemId=81c2c8e2-bec8-4761-b08f-3f3f517ef303`
  - `bcProdOrderNo=PROD26-06251`
  - `bcItemNo=PC10040076003200W45`
  - `bcActualResourceCode=A1-00`
- Created one QR bundle:
  - `id=019f7b5b-384d-762a-8344-9504eaaaf450`
  - `bundleCode=PC10040076003200W45-0002`
  - `piecesCount=1`
  - initial `status=QR_GENERATED`
- Stock In returned `total=1`, `successCount=1`, `failedCount=0`.
- Production Entry Log Center run:
  - `runId=26`
  - `direction=EORDERING_TO_BC`
  - `domain=PRODUCTION_ENTRY`
  - `action=PUSH`
  - `triggerType=EVENT`
  - `sourceType=STOCK_MOVEMENT`
  - `sourceId=45`
  - `referenceType=OUTBOX`
  - `referenceId=9`
  - final `status=SUCCESS`
  - `totalCount=2`, `successCount=2`, `failedCount=0`
- Outbox detail:
  - `flowType=PRODUCTION_ENTRY`
  - `status=SUCCESS`
  - `attemptCount=1`
  - `idempotencyKey=PRODUCTION_ENTRY:STOCK_MOVEMENT:45`
  - `bcDocumentNo=PROD26-06251`
  - `bcEntryNo=240`
- FE detail modal should render this outbox as a `Production Output` detail row.

### G. Production Entry Push Failure And Retry

- [x] Create or trigger a safe failed Production Entry outbox.

Expected:

- Worker marks outbox/run `FAILED` or `RETRY_SCHEDULED`.
- Error code/message are sanitized.
- Permanent validation failures return `actions.canRetry=false`.
- Retry endpoint rejects non-retryable permanent failures.
- For retryable/transient failures, retry endpoint creates a new Integration Run and preserves the old failed run.
- A Production Entry failure is retryable only when the worker knows the BC create POST did not start. An ambiguous create/post result requires manual reconciliation and must not be retried blindly.

Observed:

- Created test-only invalid Production Entry outbox with missing `actualResourceCode`.
- The invalid payload failed before BC POST, so no bad Production Entry was sent to BC.
- Created:
  - `outboxId=10`
  - `runId=27`
  - `jobId=8`
  - `sourceId=TEST-PE-FAIL-1784481225170`
- Worker final status:
  - run `FAILED`
  - outbox `FAILED`
  - `totalCount=2`
  - `successCount=0`
  - `failedCount=2`
  - `retryable=false`
  - `lastErrorCode=INVALID_PRODUCTION_ENTRY_PAYLOAD`
  - `lastErrorMessage=actualResourceCode is required`
- Log Center detail showed Production Entry outbox details.
- FE detail modal should show the sanitized outbox row and must not show raw payload JSON.
- Retry attempt against `runId=27` returned `400`.
- Retry error message: `This Business Central integration event cannot be retried`.

- Created a retryable/transient Production Entry failure using controlled worker failure injection:
  - QR Batch `id=019f7ec2-a57b-7026-a64b-aada2e2cd162`
  - Stock Movement `sourceId=49`
  - outbox `referenceId=16`
  - run `runId=61`
  - final `status=RETRY_SCHEDULED`
  - `totalCount=2`
  - `successCount=0`
  - `failedCount=2`
  - `retryable=true`
  - `lastErrorCode=BC_E2E_SIMULATED_FAILURE`
  - `lastErrorMessage=Simulated Business Central failure for E2E smoke test`
- Log Center list/detail returned the retryable failed Production Entry run.

Notes:

- Prefer a validation failure or recoverable UAT-only scenario that does not post bad production output to BC.
- The controlled injected failure below happened before BC POST, so retry-to-success was safe.
- Retry after disabling failure injection created `runId=66`.
- Retry run final status:
  - `status=SUCCESS`
  - `totalCount=2`
  - `successCount=2`
  - `failedCount=0`
  - `retryable=false`

### H. SO Push Retry To Success

- [x] Retry a failed SO push after the underlying issue is fixed.

Expected:

- Retry endpoint creates/enqueues a fresh run for SO staging push.
- Old failed run remains visible.
- New run reaches `SUCCESS`.
- Outbox remains source of truth.

Notes:

- The current SO failure test used an intentionally invalid payload. To test retry-to-success, use a real failed order/outbox where the payload or transient BC issue can be corrected safely.

Observed retryable failure setup:

- Created a normal order and approved it while controlled worker failure injection was enabled:
  - `orderId=48`
  - `customerPoNumber=SO-FAIL-ALL-E2E-1784538088499`
  - outbox `id=15`
  - run `runId=60`
  - final `status=RETRY_SCHEDULED`
  - `retryable=true`
  - `lastErrorCode=BC_E2E_SIMULATED_FAILURE`
  - `lastErrorMessage=Simulated Business Central failure for E2E smoke test`
- Log Center list/detail returned the retryable SO staging run.
- Retry-to-success is still pending and should be run after `BC_E2E_FAILURE_ENABLED=false` plus worker restart.
- Retry after disabling failure injection created `runId=65`.
- Retry run final status:
  - `status=SUCCESS`
  - `totalCount=2`
  - `successCount=2`
  - `failedCount=0`
  - `retryable=false`

### I. Multi-Line SO Push Detail

- [x] Create an order with at least two items/lines and approve it to BC.

Expected:

- One SO staging outbox is created for the order.
- One SO staging entry log row is created per order item.
- Worker posts each pending item entry.
- Log Center detail shows all item rows in `soStagingEntries`.
- `totalCount` may include both entry posts and the final BC process function call.
- Admin-facing detail remains understandable and does not expose raw request/response payloads.

Observed:

- Created multi-line order:
  - `orderId=45`
  - `orderCode=BSO_1/2026/07/000006`
  - `customerPoNumber=SO-MULTI-E2E-1784483001415`
  - 3 item lines: 1 panel + 2 accessories
- Customer approval moved order to `order_sent`.
- Admin approval moved order to `order_confirmed`.
- SO staging outbox:
  - `outboxId=11`
  - final `status=SUCCESS`
  - `attemptCount=1`
- Log Center run:
  - `runId=32`
  - final `status=SUCCESS`
  - `totalCount=4`
  - `successCount=4`
  - `failedCount=0`
- Log Center detail showed 3 `soStagingEntries`:
  - BSO line `80000`, status `SUCCESS`
  - BSO line `190000`, status `SUCCESS`
  - BSO line `180000`, status `SUCCESS`
- `totalCount=4` is expected because it includes 3 staging entry posts plus 1 BC process function call.

### J. SO Staging Update Guard

- [x] Attempt a staging-relevant order update after SO staging outbox history exists.

Expected:

- Update is blocked when changing staging-relevant fields:
  - item/product
  - quantity
  - length
  - fulfillment method if it affects BC payload
  - delivery date if used as BC due date
  - customer PO number if used as BC customer PO number
- Existing outbox/run/log history is not modified.
- Non-staging-safe fields remain governed by existing order update behavior.

Observed:

- Used existing order with successful SO staging history:
  - `orderId=44`
  - `orderCode=BSO_1/2026/07/000005`
  - `BcSoStaging.id=6`
  - `BcSoStaging.status=SUCCESS`
- Attempted `PUT /v1/orders/44` with staging-relevant quantity change from `1` to `2`.
- Backend returned `400`.
- Error message: `This order has Business Central sync history and cannot be changed for fields that affect BC staging`.
- No new BC push was triggered.

### K. Scheduled Customer Pull Failure

- [ ] Force a scheduled Customer pull to fail safely.

Expected:

- Scheduled job creates/updates run with:
  - `triggerType = SCHEDULED`
  - `domain = CUSTOMER`
  - `action = PULL`
  - final `FAILED`
  - sanitized error code/message.

Safe strategy:

- Temporarily misconfigure BC credentials/base URL in local worker env, restart worker, enqueue a scheduled-style job, then restore config.

Risk:

- Temporarily affects all BC worker jobs while config is invalid.

### L. Scheduled BSO Pull Failure

- [ ] Force a scheduled BSO pull to fail safely.

Expected:

- Scheduled job creates/updates run with:
  - `triggerType = SCHEDULED`
  - `domain = BLANKET_SALES_ORDER`
  - `action = PULL`
  - final `FAILED`
  - sanitized error code/message.

Safe strategy:

- Same as scheduled Customer pull failure.

Risk:

- Temporarily affects all BC worker jobs while config is invalid.

### M. Stale Pending Presentation

- [x] Simulate old `PENDING` or `PROCESSING` run.

Expected:

- Log Center list/detail returns:
  - actual `status = PENDING` or `PROCESSING`
  - `displayStatus = STALE`
  - `displayStatusLabel = Needs Attention`

Observed:

- Inserted test-only old pending run:
  - `runId=28`
  - `status=PENDING`
  - `createdAt/updatedAt` set two days old.
- Detail returned:
  - `status=PENDING`
  - `displayStatus=STALE`
  - `displayStatusLabel=Needs Attention`
  - `actions.canRetry=false`
- List filter `status=PENDING` also returned the same stale display fields.

Safe strategy:

- Insert or update a test-only run with `updatedAt` older than the stale threshold.

## API Endpoints Covered

- [x] `POST /v1/auth/login`
- [x] `POST /v1/auth/set-context`
- [x] `GET /v1/bc/integration-logs`
- [x] `GET /v1/bc/integration-logs/summary`
- [x] `GET /v1/bc/integration-logs/:runId`
- [x] `POST /v1/bc/integration-logs/:runId/retry`
- [x] `POST /v1/bc/master-sync/customers`
- [ ] `POST /v1/bc/master-sync/items`
- [x] `POST /v1/bc/bso-sync/blanket-sales-orders`
- [x] `POST /v1/bc/customers/import`
- [x] `POST /v1/bc/items/import`
- [x] `POST /v1/bc/prod-order-sync/production-orders`
- [x] `GET /v1/dropdown/bc/resources`
- [x] Production Order Line dropdown endpoint.
- [x] `POST /v1/orders`
- [x] `POST /v1/orders/:orderId/customer-approval`
- [x] `POST /v1/orders/:orderId/admin-approval`
- [ ] `POST /v1/orders/:orderId/bc-so-staging/retry`
- [x] QR Batch create endpoint with BC Production Order mapping.
- [x] Stock In endpoint that creates Production Entry outbox.
- [x] Log Center retry endpoint for retryable Production Entry run.

## Build And Verification Status

- [x] Backend typecheck/build.
- [x] Worker typecheck/build.
- [x] Backend migration status verified.
- [x] API docs and FE SDK regenerated after the scoped-search contract change.
- [x] FE typecheck/build after real API wiring.

Observed:

- Backend build and typecheck passed.
- Worker build and typecheck passed.
- API docs generation, FE SDK generation, and FE verification passed.
