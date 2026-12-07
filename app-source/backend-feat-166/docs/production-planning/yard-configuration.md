# Yard Configuration And Resource Sync

## Context At A Glance

- Purpose: maintain business Yard names, Active/Inactive status and individual production-lane capacities using locally mirrored BC Resources. This is a real persisted master-data module.
- Ownership: the Resource worker owns discovery, grouping and availability; admins own saved configuration. A candidate is not a configured Yard. Sync never overwrites admin configuration.
- Implemented surfaces: candidate selection, candidate lanes, Yard List/Detail/Create/Update, standalone Resource enqueue/status and Resource Log Center integration. There is no Yard Delete endpoint.
- Scope boundary: this module does not allocate Production Planning, reserve SO quantity, generate bundles/QR, print, change stock or post to BC. Planning/Monitor integration is a separately evolving scope; do not infer its implementation from Yard availability.
- BE owns business rules, persistence, authorization and HTTP contracts. FE owns routes, form state, presentation and query invalidation. Worker execution lives in the separate `integration` repository.
- Exact fields/types/nullability/examples belong to [OpenAPI](../../public/api-docs.json). Executed cases, fixture IDs and residual coverage belong to the [LOCAL evidence](../smoke-test/yard-configuration-resource-sync-local-live-testing.md). Source readiness is not production acceptance.

## Read By Task

| Task | Read next |
| --- | --- |
| Candidate missing or incorrectly grouped | Business Rules; Resource handler/persistence in the worker source map |
| Wrong capacity, lane status or total | Business Rules; query helper and List aggregation |
| Create/Update validation or stale form | API And Permissions; Persistence And Consistency; writer and schema |
| Busy button, duplicate enqueue or retry | Resource Sync; producer/status and Log Center source |
| Deployment or retired PO Pull | Cutover boundary below; scheduler and worker registry |
| FE adjustment | FE guide and generated SDK; change BE contract before owner-generated artifacts |
| Verification, fixture reuse or acceptance | Maintenance And Verification; linked evidence, not old execution notes |

## Source Map

Paths below are relative to this BE repository unless another repository is named.

| Concern | Primary source |
| --- | --- |
| HTTP/Swagger and routes | [Yard controller](../../src/controllers/api/YardConfigurationController.ts), [Yard router](../../src/routes/v1/YardConfigurationRouter.ts), [Resource controller](../../src/controllers/api/BcResourceSyncController.ts), [Resource router](../../src/routes/v1/BcResourceSyncRouter.ts) |
| Validation, DTOs and limits | [Schema](../../src/schemas/YardConfigurationSchema.ts), [Yard contracts](../../src/types/YardConfigurationContracts.ts), [Resource contracts](../../src/types/BcResourceSyncContracts.ts), [constants](../../src/constants/YardConstants.ts) |
| OpenAPI generation and permission catalog | [Yard schema components](../../consoles/schemas/YardConfigurationSchemas.js), [generator](../../consoles/ApiDocsGen.js), [Master Data registry](../../src/constants/permissions/masterData.ts), [Inventory registry](../../src/constants/permissions/inventory.ts) |
| Dropdowns | [Candidate selector](../../src/usecases/dropdown/ListYardCandidatesDropdownUseCase.ts), [selected candidate lanes](../../src/usecases/dropdown/ListYardCandidateLanesDropdownUseCase.ts) |
| Yard reads/reconciliation | [List](../../src/usecases/yardConfiguration/ListYardConfigurationsUseCase.ts), [Detail/Edit](../../src/usecases/yardConfiguration/GetYardConfigurationUseCase.ts), [query helper](../../src/usecases/yardConfiguration/YardConfigurationQueryHelper.ts) |
| Atomic Save | [Create](../../src/usecases/yardConfiguration/CreateYardConfigurationUseCase.ts), [Update](../../src/usecases/yardConfiguration/UpdateYardConfigurationUseCase.ts) |
| Resource operations | [Enqueue](../../src/usecases/bcIntegration/resource/EnqueueBcResourceSyncUseCase.ts), [status](../../src/usecases/bcIntegration/resource/GetBcResourceSyncStatusUseCase.ts), [run writer](../../src/usecases/bcIntegration/run/BcIntegrationRunWriterUseCase.ts), [retry](../../src/usecases/bcIntegration/logCenter/RetryBcIntegrationLogUseCase.ts) |
| Schedule and queue | [BC schedules](../../src/jobs/BcPullSyncJob.ts), [BullMQ configuration](../../src/config/BullMQConfig.ts), [scheduler guard](../../src/usecases/jobScheduler/UpsertJobSchedulerUseCase.ts) |
| Storage | [Candidate model](../../src/models/YardCandidateModel.ts), [configuration model](../../src/models/YardConfigurationModel.ts), [lane model](../../src/models/YardLaneConfigurationModel.ts), [Resource model](../../src/models/BcResourceModel.ts), [sync-state model](../../src/models/BcResourceSyncStateModel.ts) |
| Worker | In the separate `integration` repository: `src/handlers/bc/resourcePullSync/{handler,db}.ts`, `src/handlers/bc/runLog.ts`, `src/jobs/index.ts`, `src/utils/redis/{appRedis,keys}.ts` |
| FE | `fe/docs/features/master_data/yard-configuration.md`; follow its map for routes, form, queries and SDK |

## Business Rules And Rationale

### Candidate And Configuration Ownership

- Mirror all valid Resources, not just Yard-eligible ones: the existing Actual Resource dropdown remains a consumer of `tb_bc_resources`.
- Yard eligibility is dynamic: `M<number>-<number>` or `A<number>-<number>`, including suffix `00`. Group by the prefix before the hyphen. Count actual available records, not the largest suffix; no M1/M2/M3 whitelist.
- Suggested candidate name uses the smallest lane with fallback `name -> name2 -> candidate code`. It is a suggestion, not an authoritative BC Yard name.
- At most one configuration exists per candidate, including an Inactive configuration. The candidate dropdown offers available candidates with no configuration in either status.
- Candidate UUID, configuration UUID and Resource UUID are distinct identities. The candidate relationship cannot be changed through Update. Names are editable, trimmed, nonempty and at most 150 characters; status is ACTIVE or INACTIVE (Create defaults ACTIVE).
- All available lanes must be saved together with valid capacities, even for Inactive configurations. There is no subset Save. At zero available lanes, Update may save only INACTIVE with no available-lane inputs; sync itself does not change business status.

### Capacity And Derived Lane State

All M/A capacities use meters, stored as nullable `DECIMAL(7,3)`. Available-lane input must be a JSON number from 0.001 through 9999.999 with at most three decimal places. Reject extra precision instead of rounding it. The FE initialization helper only fills form inputs; there is no separate persisted default capacity.

| Derived state | Meaning and returned capacity |
| --- | --- |
| CONFIGURED | Available, saved, valid capacity and matching Resource availability version; numeric capacity |
| NEW | Available Resource without a saved lane; null capacity until configured |
| NEEDS_CONFIGURATION | Available saved lane with invalid/missing capacity or an obsolete availability version; null capacity |
| MISSING_FROM_BC | Saved lane outside current available membership; retained history, null capacity, excluded from required inputs and totals |

Returning lanes require fresh capacity even if no admin saved their Missing state. Resource availability versions prevent silently restoring an obsolete value. Update retains existing child IDs, clears Missing capacities and preserves historical rows; it does not prune history to fit a limit. Missing display uses the saved name snapshot and retained Resource code.

`availableLaneCount` comes from the candidate. Effective Yard capacity is calculated on GET: sum valid available capacities when all available lanes are configured, null when any need configuration, and 0 when none are available. Local ACTIVE status does not imply a complete usable capacity. Lane states and aggregate capacity are not separate stored columns.

## API And Permissions

All paths below start with `/v1`. Use [OpenAPI](../../public/api-docs.json), [schema](../../src/schemas/YardConfigurationSchema.ts) and controllers for the complete request/response contract rather than copying schema JSON here.

| Method/path | Access | Behavior |
| --- | --- | --- |
| GET `/dropdown/yard-candidates` | Authenticated | Bounded candidate search; returns options, not configuration summaries |
| GET `/dropdown/yard-candidates/:id/lanes` | Authenticated | Complete current lane group for Create; no pagination |
| GET `/yard-configurations` | `master_data.yard_configuration.read` | Existing paginated envelope; search by code/name, optional status |
| GET `/yard-configurations/:id` | Same read permission | Shared Detail/Edit data, current membership, saved history and conflict versions |
| POST `/yard-configurations` | `master_data.yard_configuration.create` | Atomic Create; 201 with `data.id`, not a subsequent Detail GET |
| PUT `/yard-configurations/:id` | `master_data.yard_configuration.update` | Atomic complete Save; 200 localized message-only response, no read-after-write Detail |
| POST `/bc/resource-sync/resources` | `settings.system_setting.manage` | Accept/reuse canonical operation; 202 is not publication success |
| GET `/bc/resource-sync/resources/status` | Same manage permission | Operational queue state and nullable last successful publication identity |

Yard create/update imply read through the existing permission registry. Dropdowns do not add a Yard permission requirement. Opening the FE Yard page to use Sync needs Yard read plus system-setting manage; direct Resource APIs require manage independently. Role synchronization/grants remain owner-controlled.

Lanaya also adds the INTERNAL `inventory.sales_order_planning_monitor.read` registry foundation. This is not delivery of Monitor APIs, firstConfirmedAt storage or its FE wiring; those are owned by the parallel Monitor scope. Do not change its current implementation or role grants as part of Yard maintenance. Existing QR and planning permissions remain separate.

List uses page default 1, pageSize default 10/max 100, integer pagination and fixed code ordering. It returns the existing `count/records/page/pageSize/pageNum` envelope; no-match is 200 with empty records, not 404. Lane collections are complete, bounded by 1,000; never silently truncate or add pagination to them.

Validation uses existing EN/ID locales and envelopes: malformed input 422, unknown identities 404, duplicate configuration or stale versions/membership 409, and business membership/availability/limit errors 400. Duplicate lane inputs (including UUID case variants), partial/foreign membership and immutable/unknown write fields are rejected. Resource identity reconciliation can return localized 503 instead of a false 202. Preserve the precise ordering/messages in source when adjusting validation.

## Persistence And Consistency

| Storage | Owner and invariant |
| --- | --- |
| `tb_yard_candidate` | Worker; unique code, suggested name, available count and membershipVersion |
| `tb_bc_resources` | Existing mirror; worker maintains YardCandidateId, source availability and availabilityVersion; IDs remain stable |
| `tb_yard_configuration` | Admin Save; unique YardCandidateId, name/status, configuration version and CreatedByAccountId; no last-editor column |
| `tb_yard_lane_configuration` | Admin Save; unique configuration/Resource pair, nullable capacity, captured Resource availability version and name snapshot |
| `tb_bc_resource_sync_state` | Worker publication; unique tenant/environment/company target, snapshotVersion and nullable LastPublishedRunId referencing an integration run |

The five additive migrations `20261119000001` through `20261119000005` create four tables and alter the Resource table. Refer to these migrations and models for exact column definitions. Relationships use CASCADE on update and RESTRICT on delete; rely on InnoDB FK indexes and declared unique constraints rather than adding duplicate indexes. Sequelize maintains timestamps. Do not add indexes without query evidence.

### Migration Safety

| Order | Migration | Dependency |
| --- | --- | --- |
| 1 | [20261119000001-create-tb_yard_candidate.js](../../migrations/20261119000001-create-tb_yard_candidate.js) | Candidate header |
| 2 | [20261119000002-add-yard-fields-to-tb_bc_resources.js](../../migrations/20261119000002-add-yard-fields-to-tb_bc_resources.js) | Existing Resources and candidate |
| 3 | [20261119000003-create-tb_yard_configuration.js](../../migrations/20261119000003-create-tb_yard_configuration.js) | Candidate and existing Account |
| 4 | [20261119000004-create-tb_yard_lane_configuration.js](../../migrations/20261119000004-create-tb_yard_lane_configuration.js) | Configuration and Resources |
| 5 | [20261119000005-create-tb_bc_resource_sync_state.js](../../migrations/20261119000005-create-tb_bc_resource_sync_state.js) | Existing integration runs |

Existing Resources start with YardCandidateId null and availabilityVersion1; the first successful Resource publication establishes grouping. These defaults do not fabricate configured Yards. UUIDs are application-generated; schema definitions remain in migrations/models.

Verify the actual migration target and all pending migrations before owner execution; selecting development alone does not prove LOCAL. If SequelizeMeta contains the replaced combined `20261119000001-create-yard-configuration-foundation.js`, stop and reconcile its applied schema/history before executing split files. Do not reset/drop to resolve a filename mismatch. Reverse dependency order applies to downs, not permission to remove retained Yard/history data. Application migrations precede schema-dependent runtime activation; test DB compatibility is a separate target check.

### Versions And Query Boundaries

Versions have separate purposes: configuration version detects admin Save conflicts; candidate membershipVersion detects membership/availability changes (including same-count replacement); Resource availabilityVersion invalidates previous capacity on availability transitions; sync snapshotVersion counts publications. Ordinary label/time refresh does not invalidate membership versions or increment admin configuration versions.

| Operation | Successful read budget and transaction boundary |
| --- | --- |
| Candidate selector | One bounded SELECT with NOT EXISTS configuration |
| Selected candidate lanes | Two SELECTs; candidate/configuration eligibility then available Resources LIMIT 1001; no transaction |
| List | Count/page reads in parallel, then one aggregate scoped to page configuration IDs; three SELECTs for nonempty page, two for empty; no transaction |
| Detail/Edit | Header then two parallel child SELECTs, each LIMIT 1001; three SELECTs, one on missing header; reject available-plus-history union above 1000; no transaction |
| Create | Schema/UUID/input map prepared before transaction; three SELECTs under candidate-first coordination, then header INSERT and bulk child INSERT atomically |
| Update | One immutable candidate-ID lookup outside transaction; candidate then header lock, followed by bounded current/saved membership reads (four SELECTs inside); bulk child upsert and header version update atomically |

Query budgets exclude transaction-control statements and writes. No per-lane queries/writes, GET business writes or new Yard Redis cache. List, Detail and supporting dropdowns deliberately use live reads without transactions: a concurrent sync/Save may cause brief display differences until refetch. Saves authoritatively recheck versions and complete membership under locks; GET data is not a reservation or concurrency guarantee. Do not add read locks to solve an accepted display tradeoff.

## Resource Sync And Cutover

### Queue And Publication

- BE schedules/enqueues; worker reads the server-configured BC Production company. Caller cannot select the target. Resource sync uses BC GET only.
- Queue `BC_RESOURCE_PULL_SYNC`; scheduler `bc-resource-pull-daily`; default `BC_RESOURCE_SYNC_CRON=0 0 3 * * *`, timezone Asia/Singapore (03:00 Singapore / 02:00 Jakarta). Resource queue global concurrency and worker local concurrency are both 1.
- Manual requests use target-scoped deduplication and canonical run/job reconciliation. A grace-protected run without job metadata is preserved and returns temporary 503. Deduplicated surplus runs are cancelled; unresolved canonical identity never returns false acceptance. Scheduled/manual collision may produce two sequential syncs; global concurrency does not deduplicate them.
- Fetch all pages outside the publication transaction, page size 500; enforce at most 10,000 Resources and cumulative payload 10 MiB. Empty, malformed, incomplete, duplicate-key or overflowing input fails without replacing the last snapshot. A nonempty snapshot with zero eligible M/A lanes is valid.
- Publication locks the target control row, then existing candidate headers in deterministic code order before Resource mutation. This coordinates with candidate-first admin Save. Resource writes use chunks of 500 within one transaction containing grouping, availability/version/count updates, snapshot increment, LastPublishedRunId and run SUCCESS.
- The implemented stale-publication guard compares run IDs: a LastPublishedRunId greater than the current run skips publication; equal identifies an already published run. A known SUCCESS is acknowledged without repulling. Do not describe this implementation as captured-baseline snapshot comparison merely because older design/type comments mention a baseline.
- Automatic retry reuses the job/run; a newly enqueued manual Log Center retry links a new operation to its predecessor. Retryable timeout/network/429/5xx follows the existing BC error classification, with attempts 2 and exponential backoff base 30 seconds; HTTP timeout defaults to 30 seconds per request. Invalid Resource input/limits are non-retryable.
- Superseded work is CANCELLED/Skipped with `RESOURCE_SYNC_SUPERSEDED`, non-retryable, without publication or failed-job alert. Resource-specific guards prevent late processing/failure/cancellation from downgrading committed SUCCESS.
- After commit, invalidate the existing Actual Resource dropdown tag `tag:bc-resource:list` using matching Redis namespaces. Invalidation failure warns and relies on TTL 300 seconds; it does not undo publication or repull BC. Keep normal success logs at run-summary level.

### Operational Status

Status returns only `queueName`, `isQueuedOrRunning`, `counts` (waiting/active/delayed), and nullable `lastSuccess` containing string `runId`. One SELECT reads LastPublishedRunId by the unique target, without JOIN or latest-attempt query; three bounded Redis job reads cover indexes 0 through 100 for each state. Counts reflect those bounded results, not an unbounded queue census.

Waiting/active and delayed manual/retry work are busy. A future SCHEDULED occurrence with zero attempts is not busy, although included in delayed count. FE uses the server busy flag and polls every 5 seconds while busy. Last successful identity survives later failure; attempt/error/time details remain in Log Center. `lastAttempt`, lastSuccess snapshotVersion and finishedAt are not current status response fields.

### Retired PO Pull And Deployment Boundary

Full `BC_PROD_ORDER_PULL_SYNC` execution is retired: manual enqueue returns 503, scheduler upsert is rejected, pull retry is disabled and worker consumer registration is removed. Keep old GET/history, Bull Board, handler and shared helpers: Create Production Order targeted readback still depends on them. Full-pull freshness of old PO mirrors is no longer supplied.

Before deployment activation, apply additive migrations and approved permission rollout; prevent old enqueue/retry/scheduling, globally pause the old queue, remove persisted `bc-prod-order-pull-daily` with `removeJobScheduler`, and verify no old active jobs/older consumers can still publish Resources. Queue pause does not abort active jobs. Preserve queued history; never drain/clean/obliterate as cutover cleanup. Ensure BE/worker DB target, Redis instance/database, BULLMQ_PREFIX and REDIS_KEY_PREFIX match. LOCAL evidence does not prove production cutover.

Cutover is an operator/deployment prerequisite, not a claim that booting the new services automatically quiesces every older deployment. On a failed cutover, keep Resource execution paused/disabled under owner control and the last snapshot intact; do not automatically resume the retired Resource-writing PO pull or remove new schema/configurations. Preserve existing producer/worker Redis connection profiles and use native BullMQ prefix handling, not ioredis keyPrefix.

Keep BC_PUSH_OUTBOX, SO Staging, QR creation/printing, Stock In/Out and Create PO readback within existing contracts. Yard work does not authorize modifying these flows. Namespace deployment guidance is in [shared Redis namespace](../deployment/shared-redis-namespace.md).

## Maintenance And Verification

Before a change, select the affected source from Read By Task, compare the actual implementation and update only the relevant guide sections. For HTTP changes, update schema/types/controller/OpenAPI source together; owner generates Swagger then FE SDK. Review matching producer/worker behavior for job-contract or publication changes. Preserve the parallel Production Planning/Monitor decisions; a supporting-read response is not an allocator or Process contract.

Verification destinations:

- [BE/worker LOCAL checklist](../smoke-test/yard-configuration-resource-sync-local-live-testing.md#current-disposition-and-next-action): authoritative current disposition and live results; use its [fixture manifest](../smoke-test/yard-configuration-resource-sync-local-live-testing.md#retained-fixture-manifest) and [owner command evidence](../smoke-test/yard-configuration-resource-sync-local-live-testing.md#owner-command-evidence) only when needed. SQL provenance and residual cases stay there. Owner-reported commands remain distinct from agent-executed checks.
- FE repository: `docs/testing/master_data/yard-configuration-browser-test.md` owns browser evidence and the retained M3 manifest; `docs/features/master_data/yard-configuration.md` owns UI behavior. Do not copy their full results here.
- [Yard unit tests](../../tests/unit/usecases/yardConfiguration/yardRules.test.ts), [Yard integration tests](../../tests/integration/usecases/yardConfiguration/yardConfiguration.test.ts), [shared fixtures](../../tests/fixtures/yardConfiguration.ts), [Resource unit tests](../../tests/unit/usecases/bcIntegration/resourceSync.test.ts); worker tests are under `integration/tests/unit/handler/bc/resourcePullSync/`. Read assertions before selecting owner-run commands.

Selected LOCAL API/DB/Redis/worker and FE browser cases passed within their recorded limits; FE handoff was accepted within that scope. This is not full-matrix PASS or release acceptance. Preserve unexecuted replay/superseded, other overlap/scheduled/cache-fallback/source-completeness variants and FE changed-resource refresh/conflict/Retry/lifecycle/mobile/combined-role limits as recorded in their checklists.

Owner-accepted Deferred: atomic initial canonical-run creation during overlapping stalled scheduled executions. Sequential retry recovery and global concurrency 1 do not guarantee exactly-once execution after lock loss; duplicate run records/additional publication remain possible. Do not silently claim stronger protection or introduce a concurrency redesign while maintaining documentation.

Owner runs build/tests/migrations/generation/service lifecycle. Live access/fault injection requires explicit approval and verified LOCAL targets. Never store access secrets in docs or commit `akses.env`. Keep fixture/history retention and future cutover actions explicit. Do not repeat builds/live experiments solely for documentation cleanup, or remove the execution plan before its unique evidence and follow-up items have durable destinations.
