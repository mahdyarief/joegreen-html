# Yard Configuration And Resource Sync: LOCAL Live Testing

Prepared and reconciled: 20-21 November 2026. Current status: main accepted the final Lanaya handoff and closed C2 on 21 November 2026 within the documented scope and verification limits. Selected BE/worker LOCAL verification and scoped FE acceptance retain their recorded provenance. No further live checks are requested in this documentation batch. This is not full-matrix PASS or production-cutover acceptance. Current disposition, the main acceptance receipt below and the final fixture manifest supersede historical pending/state notes only within their stated scope.

## Current Disposition And Next Action

Reduced-status runtime smoke, 20 November 2026 at10:13:55 UTC /17:13:55 Asia/Jakarta: owner authorized manual check with BE running. GET status without token401; internal login200; authorized status200 with localized message and exactly queueName/isQueuedOrRunning/counts/lastSuccess. Observed idle queue (isQueuedOrRunning=false), counts waiting0/active0/delayed1 and lastSuccess {runId:"163"}; the marker exactly matched a unique-target LOCAL control-row SELECT. Dedicated Yard-read-only fixture authenticated successfully but status returned403. PASS for new response runtime/auth boundary and marker consistency. No Resource enqueue/business write; only login/session infrastructure effects. Null marker and retry-busy branches remain supported by unit evidence, not forced live during this check. No snapshotVersion or full publication outcome for run163 was independently checked in this smoke.

Contract update, 20 November 2026 (owner/FE direction): Resource status now returns only queueName, isQueuedOrRunning, counts and nullable lastSuccess containing runId. Source reads LastPublishedRunId directly from the target control row with one SELECT and no JOIN/latest-attempt query. Previous lastAttempt, snapshotVersion and finishedAt observations below are historical evidence for the earlier response, not current HTTP fields. Run/error/time details remain in unchanged Log Center; snapshotVersion remains DB/worker state. The reduced runtime response was verified as recorded above.

Latest revision evidence: owner supplied 17/17 Resource unit tests PASS and Swagger generation PASS; fresh generated status schemas were source-reviewed and match the reduced contract. FE reported SDK regeneration and owner-reported build/typecheck PASS after that regeneration; scoped source/SDK handoff was accepted. Owner subsequently confirmed test env restoration, service restart and build completion. That latest lifecycle/build confirmation is Owner-reported, without a new raw log or independent process/build-identity check; no new automated/live execution was performed for this reconciliation.

For subsequent status checks, assert the exact reduced shape, null before first publication, retained lastSuccess.runId after failure, and unchanged busy/count behavior. Verify run outcomes through Log Center or DB; verify snapshot increments through DB rather than removed response fields. Do not rerun failure/rollback experiments solely because fields were removed. FE refresh uses lastSuccess.runId; the matching SDK has already been reported regenerated and source-reviewed.

- [x] Reviewed completed LOCAL evidence: primary auth/permission, Yard persistence/validation/conflicts/concurrent saves, synthetic lane lifecycle, observed Save-first overlap, real Resource publication/dedup, cache invalidation, fetch failure/backoff, positive retry and mid-publication rollback/recovery. No feature bug was found in the executed variants. Individual partial groups retain their precise limits below.
- [x] Owner agreed to proceed to FE testing using the retained fixtures and this checklist as BE expectations. The final BE fixture manifest records the last verified A1/synthetic values, not a fresh current DB assertion. Reliability testing ended at run158/snapshot11; the later reduced-status smoke observed marker163 without checking its snapshot version.
- [x] FE supplied its handoff and M3 UUID evidence; main accepted the scoped handoff after source/SDK/evidence cross-check on 20 November 2026. Authoritative browser evidence and M3 manifest remain in [FE QA](../../../fe/docs/testing/master_data/yard-configuration-browser-test.md). Main did not repeat FE browser/DB checks. Final main acceptance and C2 closure are recorded in the [21 November receipt](#main-thread-acceptance---21-november-2026); remaining C1 coverage and FE NOT RUN/DEFERRED variants retain their status.
- [ ] Before production cutover, review the remaining unexecuted coverage and operational prerequisites. No automatic approval for production deployment or additional fault injection is implied.
- [x] Owner reported restoring test env, restarting services and completing build. Prior read-only file inspection showed BC_E2E_FAILURE_ENABLED=false and LARK_ALERT_ENABLED=true. This closes the restoration dependency as Owner-reported; historical false-alert notes describe the earlier controlled test window. No new restart, env inspection or live probe was performed in this batch.

### Planning Coordination Snapshot — 23 November 2026

- W09 selected Resource publication: run174 completed SUCCESS through the normal full-mirror Resource Sync path with `total87/success87/failed0/skipped0`. This proves the observed local run outcome, not completeness against an independently fetched BC baseline. Synthetic `MBS7F92` Resources became unavailable as an expected full-mirror consequence; this is recorded as fixture state, not a Resource Sync defect.
- Saved Processed Planning snapshots remained readable because they retain their stored Yard/Lane facts. Drafts referencing the unavailable synthetic lanes now require the existing Reset/unavailable-Lane correction before Save/Process. Do not silently restore those lanes or infer planning allocator/booking behavior from Resource Sync.
- This selected W09 result does not certify Resource publication overlap/fault recovery, planning writer integration, QR generation, Stock movement or BC posting. Those boundaries remain unchanged.

Remaining NOT RUN/partial coverage: sync-first or membership-changing overlap; replay/superseded; natural scheduled execution and scheduled backoff; cache failure/TTL fallback; large live history/union overflow; independent full BC source comparison; selected extra expired-token/label-fallback/locale and restricted-identity successful-write variants. These are unexecuted checks retained for review, not PASS or blanket owner-accepted Deferred. Atomic initial run creation under overlapping stalled execution remains the separately recorded owner-accepted Deferred.

No new build, migration, automated test, generator, server action, data change or live request was performed to record this disposition. Historical command evidence and method limitations below remain intact.

Use PASS / FAIL / BLOCKED / NOT RUN / DEFERRED / N/A per case and variant. Record evidence progressively. Stop on an unexpected result; preserve the failed attempt before discussing a fix/retest. Do not change feature code or expected results to make a test pass.

This is the single BE/worker live checklist, not a feature specification or test runner. Implemented behavior: [Yard guide](../production-planning/yard-configuration.md). Future decisions: [Topic 5 checkpoint](../production-planning/production-planning-discussion-checkpoint.md). Owner command evidence, fixture manifest and verification limits are retained here; browser evidence remains FE-owned and is linked at the end. The temporary plan is not required to interpret this evidence.

## Scope And Authorization

- Only verified LOCAL API, MySQL and Redis targets. At execution, the owner confirmed the entire `akses.env` was LOCAL and duplicate keys were absent. For future sessions verify the file again: if it contains multiple environments, use only the explicit LOCAL block, never last-key-wins parsing or STAGING fallback. Never copy credentials, cookies, tokens or private payloads into this checklist/output.
- Owner permits real LOCAL data, creation/change of Yard configurations and isolated fixtures for this task. Record affected IDs, prior values, changes and final disposition. Do not change another task's dummy data. Do not assume that permission to change Yard configuration also permits unrelated role, order, stock or outbox changes.
- Resource Sync is a distinct, full-mirror action: it reads the configured BC Production company and writes all returned Resources, candidate grouping/availability and sync/run state to LOCAL. Owner has accepted using real LOCAL data, including mirror refresh. External BC access is GET only, through the normal Resource worker; no BC posting or source mutation.
- Verify the exact BC environment/company before enqueue. It is not selected by the API caller. If LOCAL-only means no outbound BC access for this execution, mark actual Resource Sync BLOCKED and continue only the independently approved Yard subset.
- Excluded: real Production Planning writers, QR/printing, stock/adjustment, BC push, synthetic SO 67 retry, unrelated sync triggers, automated test setup/reset, migration execution, new runner/framework and `.http` files.
- Owner controls build, automated tests, migration, generation and service start/restart. Do not repeat already-passing commands without a new reason. Operational queue mutations are separate from read-only inspection and require inclusion in the owner's execution approval.

## Execution Order And Gates

1. Receive explicit approval for this checklist and its selected variants, including Resource queue inspection and any necessary LOCAL cutover mutations.
2. Resolve LOCAL access boundaries; verify actual API/DB/Redis locality and the BE/worker runtime/build identity before any business write. Owner reports both services running, migrations applied and permissions synchronized; these are owner-reported inputs, not agent-verified runtime facts.
3. Inspect old full PO pull state and Resource pending work/scheduler before enqueue or fixture setup. Existing running services may already execute scheduled work; do not infer quiescence from this checklist's NOT RUN status.
4. Complete safe Yard/auth/read/write scenarios using recorded task data. Before creating synthetic Resources, establish a window without Resource publication; do not silently pause a shared queue. If such a window cannot be arranged, defer lifecycle mutations and use real candidates instead.
5. Complete controlled lifecycle/concurrency variants, restore synthetic transitions as agreed, then perform real Resource Sync. Synthetic Resources absent from BC will become inactive on full sync: record this expected effect and do not confuse it with a regression.
6. Reconcile affected DB state, Log Center, queue result and cache behavior. Ordinary EXPLAIN is permitted only after LOCAL DB access approval. No EXPLAIN ANALYZE or new index.
7. Record final fixture manifest and FE expectations, remaining cases and next action. Do not close C1/C2 or mark FE acceptance from BE-only results.

Recorded gates for this LOCAL execution (reverify operational state before a future test window):

- [x] Explicit owner approval and selected variants recorded; later fault-injection methods were separately owner-approved.
- [x] LOCAL API/DB/Redis targets and namespace verified without exposing secrets; access-file ambiguity resolved before execution.
- [x] BE/worker configured DB identities matched; API-created task data was read through the verified DB connection. This is not independent proof of every process/replica setting.
- [ ] Independently prove process/workdir/compiled-source identity. Build/restart are Owner-reported; `/version` commit/branch were unknown. Keep this evidence limitation rather than infer it from health or build success.
- [x] Five migration identities, four new tables, two Resource columns and permission codes observed; migration/sync execution Owner-reported. Full live verification of every FK/index definition was not performed.
- [x] Runtime RBAC enforced task role assignments through observed 200/403 boundaries; no shared role was broadened or enforcement bypassed.
- [x] Matching BULLMQ_PREFIX/REDIS_KEY_PREFIX, LOCAL Redis database and Resource global concurrency1 verified; no global cleanup/KEYS.
- [x] On the inspected LOCAL deployment: old scheduler removed, queue globally paused, active0/workers0. History retained. This is not proof of production or every possible older instance.
- [x] Resource scheduler/template, queue states and retry settings inspected. Natural scheduled execution remains NOT RUN; observed manual automatic retry is recorded separately.
- [x] Server-configured BC environment/Production company matched the authorized Resource GET target; no BC source mutation.
- [x] Task marker/baselines, retained Yard fixtures and five isolated permission identities approved and recorded below.

## Side Effects And Data Strategy

| Action | Side effects / boundary |
| --- | --- |
| Login and authenticated GET | Auth/session/context, permission caches, rate-limit counters and access logs may change. Feature GETs do not write Yard business rows. Use dedicated identities where possible; invalid-token requests must not carry a valid auth cookie. |
| Yard Create/Update | Header/children, capacity/name snapshots, business status and configuration version/timestamps. No planning allocation, QR, stock or BC outbox should be produced by these actions. |
| Task fixture setup | Only recorded task-owned rows; bulk/transactional setup where appropriate. No truncation, shared sequence reset, foreign-key disabling, broad cleanup or mutation of another task's rows. |
| Resource enqueue/retry | Redis job/dedup state and Log Center runs; acceptance may precede or race completion. A deduplicated surplus run can be CANCELLED; it must not remain unresolved PENDING or point incorrectly to the canonical job. |
| Resource publication | Whole Resource mirror, candidate counts/versions, target sync state, run SUCCESS and post-commit Resource-list cache invalidation. Admin Yard name/status/capacity rows must not be overwritten by sync. |
| Scheduler/queue cutover | Operational shared LOCAL state. Inspect first, perform only approved targeted removal/pause; do not auto-resume retired PO Pull or disturb unrelated queues. |

Generate an unused marker such as `LANAYA-YYYYMMDD-<random>` at execution time. Identify selected preexisting rows separately from inserted rows. For synthetic M/A codes, choose unused codes that fit the Resource field length; record that they are synthetic, not BC observations. No schema change is needed for a marker.

Do not run full Resource publication concurrently with isolated Missing/returning simulations. Schedule/manual collision tests below apply only after the affected data and queue behavior have been agreed.

## Independent Expected Results

Define these inputs before the API request; response output must not determine its own oracle:

- A small task Yard with two available lanes having capacities `10.125` and `20.375`: expected total `30.5`, initial configuration version 1, two distinct saved lane rows. Updating the first capacity to `15.125` yields `35.5` and version 2, preserving existing child IDs.
- Candidate eligibility comes from available Resources matching `M<number>-<number>` or `A<number>-<number>`, including suffix 00. Other Resource families remain mirrored but have no Yard candidate membership. Compute expected group membership from the independently recorded source dataset, not from the candidate dropdown alone.
- Available lane without saved configuration is NEW; saved lane with an invalidated availability cycle is NEEDS_CONFIGURATION; unavailable saved lane is MISSING_FROM_BC with response capacity null. All available lanes must be configured for a non-null complete total. Zero available means count/total 0, not automatic business inactivation.
- An Inactive saved configuration still excludes its candidate from Create selection. Configuration identity and candidate identity are different UUIDs.
- List count, selected page IDs and capacity expectations come from baseline plus recorded task writes. Use a marker-scoped search for exact totals; concurrent unrelated traffic makes unfiltered global counts observational rather than exact fixture assertions.
- For stable real sync input, record fetched business keys/counts or available source/run evidence independently of dropdown output. If exact source comparison is unavailable, mark that assertion unverified; a SUCCESS label alone does not prove mirror completeness.
- Repeated identical sync may create a new successful snapshot/version, but must preserve Resource/candidate IDs, availability versions and membership versions when membership/availability is unchanged. Label-only refresh must not invalidate Save membership versions or overwrite admin names.

## Critical And High Cases

All paths below are under `/v1` unless health endpoints are stated. The scenario table preserves the prepared inventory; executed subsets and outstanding variants are authoritative in Current Run Results below. Do not infer whole-group PASS from selected-variant PASS.

| ID | Priority | Scenario | Independent expected HTTP / persistence result | Status |
| --- | --- | --- | --- | --- |
| Y01 | Critical | Verify `/healthz`, `/readyz`, `/version`, process/build and API/DB linkage. | Readiness reports DB/Redis connected; identity/namespace evidence matches selected target. Health success alone does not close runtime identity gate. | PARTIAL |
| Y02 | Critical | Eight Yard/Resource routes without token and with invalid/expired token, without a valid cookie. | 401; no business data or Yard/Resource enqueue/write. Record auth infrastructure side effects separately. | PARTIAL |
| Y03 | Critical | Authenticated no-permission, read-only, create-only, update-only and manage identities. | Yard action permissions enforced; implied read follows persisted role expansion. Sync/status require manage independently of Yard read. Authenticated dropdowns remain accessible without Yard permission. Denied writes leave business rows unchanged. | PARTIAL |
| Y04 | High | Candidate search/limit, configured Active/Inactive candidate, missing/unavailable candidate and selected lanes. | Selector is bounded/ordered, excludes either saved status; selected group complete. Unknown UUID 404, configured 409, unavailable 400, malformed ID/query fields 422 where validated. Lane endpoint has no pagination contract. | PARTIAL |
| Y05 | Critical | Create complete task Yard, default Active, then inspect DB and Detail/List. | 201 with configuration UUID; one header/one child per available Resource; version 1, correct creator/captured availability versions; total 30.5 for the defined fixture. No planning/QR/stock/outbox business writes. | PARTIAL |
| Y06 | Critical | Repeat Create; stale membership; nonempty partial, foreign or substituted lane IDs; nonexistent candidate with an otherwise valid body. | Duplicate/stale 409; complete-membership violation 400; unknown candidate 404; no additional header or partial children. Missing lanes property or empty Create array is schema-invalid 422, not membership 400. Even Inactive Create requires all available capacities. | PARTIAL |
| Y07 | High | Capacity 0/negative/string/null/excess precision/above max; valid 0.001 and 9999.999; duplicate lane ID, invalid UUID/status/name and immutable/unknown write fields. | Invalid schema input 422 with existing error envelope/locales and no business writes; valid boundaries persist numerically without silent rounding. Duplicate IDs rejected, including case variants. | PARTIAL |
| Y08 | High | List search/status/page boundaries, invalid fractional/zero/oversized pagination and shared Detail/Edit GET. | Existing pagination envelope, numeric capacity or null, all matching Active/Inactive configs, stable code order for unchanged data. Beyond-last page keeps count/pageNum; no-match has count/pageNum 0. Invalid pagination 422; unknown Detail 404. GET does not change business data. | PARTIAL |
| Y09 | Critical | Update name/status/capacity using fresh versions; repeat stale body; submit stale membership or changed candidate; Update nonexistent configuration with valid body. | 200 message-only on valid update; total 35.5 and version 2 for defined fixture; child IDs preserved. Stale versions 409, immutable candidate input 422, unknown configuration 404. Both ACTIVE -> INACTIVE and INACTIVE -> ACTIVE work with complete valid available membership; rejected update leaves header/children unchanged. | PARTIAL |
| Y10 | Critical | Two concurrent Creates for one unconfigured task candidate; two Updates from the same version with distinct values. | One winner and one 409 per pair; one configuration, one version increment for Update, complete winner values without mixed children. Record request timing; sequential execution is not concurrency proof. | PASS |
| Y11 | Critical | Isolated fixture New -> Save; Missing -> Save; returning with and without intermediate Missing Save; zero available Active/Inactive. | Incomplete available set total null; Missing response capacity null/history retained; Missing Save clears stored capacity; returning requires fresh capacity. Zero available Active rejected 400; Inactive with [] saves with total/count 0. Track resource/membership versions in controlled fixture transitions. This proves BE reconciliation, not BC-driven transitions. | PARTIAL |
| Y12 | High | Payload limit 1001; candidate/detail union overflow using only task rows if selected. | Payload length 422; GET combined union >1000 and Update history union overflow 400; no truncation, pruning or write. Reuse existing automated evidence if a large live fixture is deferred; do not create 1000 rows by default. | PARTIAL |
| Y13 | Critical | Replace one available lane with a different task-owned lane while keeping available count unchanged, in the isolated lifecycle window. | Fixture setup records a new membershipVersion despite equal counts. Old form Save returns 409; fresh Detail includes old saved lane as Missing and replacement as New with null capacity/total until configured. Fresh Save preserves old history and adds the new child exactly once. Do not change business version as part of simulated Resource setup. This validates BE behavior against changed identities; it does not prove worker membership-version derivation. | PASS |
| R01 | Critical | Inspect disabled old PO full-pull path and operational cutover; attempt retired POST/scheduler upsert and retry of an eligible task-only historical PO PULL run if available. | Old HTTP enqueue 503; scheduler upsert 400; retry dispatch rejects and does not enqueue. No old active consumer/job. An ineligible/nonretryable run may fail earlier and does not prove dispatch guard. Never retry push/outbox SO 67. | PARTIAL |
| R02 | Critical | Enqueue actual Resource sync and poll status/Log Center to completion. | 202 resolves a real canonical run/job, string IDs; later publication has matching LastPublishedRunId, SUCCESS counters, target snapshot increment and consistent candidate/Resource state. Default scope has no BC POST. | PASS (success flow) |
| R03 | High | Manual request collision while first operation is actually pending/active; inspect future schedule versus automatic retry busy behavior. | Identified active operation reused; real grace-protected missing-job identity can return 503. No false 202 pointing to surplus run; no duplicate successful operation attributable to the same manual dedup collision. Future scheduled delayed occurrence alone is not busy; actual retry backoff is busy. Do not force timing by modifying shared Redis/job data. | PARTIAL |
| R04 | Critical | Check grouping/counts and repeat successful Resource sync with stable source. | Complete expected Resource keys, active M/A grouping including -00, count/name fallback correct; IDs stable and unchanged membership/availability versions stable. Configuration name/status/version/children/capacities unchanged by worker. Record external source changes if comparison is not stable. | PARTIAL |
| R05 | High | Read existing Actual Resource dropdown before/after successful publication; inspect cache/tag/TTL and status. | Existing response contract retained; freshness after invalidation or documented TTL fallback. Failed attempt, if safely observed, retains prior lastSuccess/publication. No cache fault injection or global cleanup. | PARTIAL |
| R06 | Critical | Save-versus-sync overlap for a task Yard under an explicitly controlled timing variant. | Candidate-first serialization: Save completes against locked current state or rejects stale membership/version; no partial Save/publication. Record lock/timing evidence. If source unchanged, overlap does not prove membership-conflict handling; absent observed overlap is NOT RUN/DEFERRED, not PASS. | PARTIAL (Save-first PASS) |
| R07 | High | Resource Log Center list/summary/detail, retry eligibility and dispatch. Filter by RESOURCE and recorded run IDs/window; test missing/invalid run ID and rejected retry on a SUCCESS or nonretryable task run. | Manage permission required; list/detail IDs, counters, queue identity and statuses match persisted runs; summary counts match the same scoped filters. Missing run 404; invalid run ID 422; ineligible retry 400 with no enqueue. If a legitimate task-owned retryable failure is available and selected, retry returns 202 resolving a canonical operation; newly enqueued retry has trigger RETRY and context.resourceSync.retryOfRunId linked to original, which remains unchanged. Active-operation reuse need not create a new run. If superseded is actually observed, verify CANCELLED/Skipped, RESOURCE_SYNC_SUPERSEDED and canRetry false. | PARTIAL |
| R08 | High | Inspect persisted Resource scheduler and queue settings without rescheduling; correlate a natural scheduled run if available within the agreed window. | Scheduler bc-resource-pull-daily targets BC_RESOURCE_PULL_SYNC with job name bc-resource-pull-sync, SCHEDULED trigger and normalized configured target. Six-field cron follows configured value (default 0 0 3 * * *), timezone Asia/Singapore, attempts 2/backoff base 30000 ms; global concurrency 1. A natural occurrence resolves a SCHEDULED Resource run. Template inspection alone does not prove scheduled execution, automatic retry or actual overlap serialization. | PARTIAL |
| Q01 | High | Ordinary EXPLAIN of selected real SQL: selector, lane/header reads, List count/page/page-scoped aggregate, Detail and the Resource status publication marker. Historical attempt/state SQL remains separately labeled below. | Bind actual target fixture/page parameters; distinguish captured runtime SQL from source-reconstructed SQL. Record existing key/estimated rows/Extra and selected page scope. No N+1; no index change from tiny-dataset plans alone. | PARTIAL: ten historical source-SQL EXPLAINs executed; current reduced marker query has source/runtime consistency evidence, not a new EXPLAIN. |

For every denied/invalid write, compare the affected header/children/run baseline, not only the status code. Compare exact messages/validation paths against existing EN/ID behavior where relevant. Do not require a domain error code that the current error envelope does not expose.

## Conditional Coverage And Accepted Limits

- Forced network/429/5xx, malformed BC pages, empty/duplicate/oversized snapshots, transaction failure injection, cache failure injection, replay/superseded job manipulation and deliberate stalled execution are not routine live actions. Existing unit/integration evidence remains separately labeled; unexecuted live variants are not PASS.
- Do not change global BC credentials, shared worker env, source BC data or feature code to manufacture failures. Propose a separate controlled method and obtain approval before extending execution scope.
- Atomic first canonical-run creation under overlapping stalled scheduled execution remains owner-accepted DEFERRED. Global concurrency 1 and normal retry reuse do not establish an exactly-once stalled-worker guarantee.
- List/Detail use owner-approved live multi-query reads without a transaction. Brief cross-query display inconsistency during Save/sync is accepted; writers still revalidate atomically. Refetch before comparing final stable state.
- A failed publication preserving the old snapshot and actual worker all-lanes-missing/version transitions require their own observed evidence. Synthetic DB lifecycle setup does not prove worker derivation. No source BC changes are requested by this checklist.
- Real two-session Save/sync tests may need controlled timing and separately agreed connection/queue actions. If deterministic evidence cannot be obtained without broad disruption, record NOT RUN with its reason; use DEFERRED only after explicit owner acceptance. Do not add a test hook or claim success to close the gap.
- R07 successful retry and superseded variants are conditional on a suitable task-owned run or an independently approved isolated fixture method. Do not relabel a successful real run as FAILED, mutate unrelated history, or force a BC failure merely to exercise retry. Evaluate negative retry and log reads independently; do not mark the whole group PASS when positive retry is unexecuted.
- R08 does not authorize scheduler edits, clock changes, worker restart or synthetic scheduled jobs. Natural execution outside the test window is NOT RUN unless the owner explicitly accepts a Deferred disposition; retain the separately completed read-only template checks. For unchanged Resource input, verify that a previously fetched Yard form remains saveable after sync when neither configuration nor membership changed; restore its intended FE fixture values and record the resulting configuration version.

## Current Run Results - 20 November 2026

Reading rule: the following windows are chronological evidence. Remaining-limit and next-action text records what was known at that window; subsequent continuations close only the variants they actually observed. Use Current Disposition for outstanding work. Old HTTP fields are historical, not the current status contract.

Actor: agent, after owner approval. Window: approximately 07:31-07:42 UTC / 14:31-14:42 Asia/Jakarta. Requests and SQL were issued directly without a retained runner or `.http` file. Credential/token values were not printed or saved in documents. No build/test/migration/generator/server lifecycle command or feature-code change was performed.

LOCAL access now has no duplicate keys; owner confirmed the entire access file is LOCAL. API is localhost:3000; DB is localhost:3306/db_joe_green (MySQL 8.0.24). Configured BE/worker DB identities match. Redis uses loopback port 6379/database 0 with jg-local BullMQ/custom-key prefixes; access-file Redis LAN address was confirmed to belong to a local network interface. Runtime RBAC behavior was verified through dedicated identities. Build identity remains owner-reported; /version commit/branch are unknown. Successful API writes were read through the authorized DB connection.

Operational cutover: old queue initially had 0 active jobs, 0 workers and a persisted daily scheduler. Following owner instruction to continue, globally paused only BC_PROD_ORDER_PULL_SYNC and removed only bc-prod-order-pull-daily via removeJobScheduler. Verified paused=true, active=0 and scheduler absent. No history/job cleanup. Resource queue had one worker, global concurrency 1 and its separate daily scheduler. No unrelated queue was paused/resumed.

| Case | Executed result | Remaining limit / next action |
| --- | --- | --- |
| Y01 | Health/readiness 200; DB/Redis connected; LOCAL schema and API-to-DB fixture linkage verified. | Running build correspondence is owner-reported, not independently proven by process metadata. |
| Y02 | PASS: all eight surfaces returned 401 without token and with invalid token, without auth cookie. | Explicit expired-token variant not executed. No unauthorized fixture/run appeared in subsequent task checks; no comprehensive global side-effect capture. |
| Y03 | PASS selected matrix: five dedicated roles/accounts (none/read/create/update/manage). List, Create/Update permission boundary, Resource status and selector match the expected 200/403/422; create/update roles imply read through existing role API. | Detail/selected-lanes, Sync POST, Log Center and scheduler mutation permission negatives remain NOT RUN. Create/update allowed probes used schema-invalid {} and did not prove successful writes by those identities. |
| Y04 | Selector/group complete for two task lanes; configured candidate excluded; API read validates same DB fixture. | Remaining search/limit/fallback/404/unavailable variants not all executed. Inactive exclusion was implemented but not separately re-read in this run. |
| Y05 | PASS selected happy path: 201; header creator/version/default ACTIVE and two stored availability versions verified. Detail total 30.5, two CONFIGURED lanes; List read later matched updated total. | No independent global outbox/stock/planning baseline was captured; absence of those writes is source-reviewed, not a live global-delta claim. |
| Y06 | Duplicate Create 409; foreign-lane Update 400. | Nonempty partial, unknown candidate and other negative variants remain NOT RUN. |
| Y07 | Zero/excess-precision/duplicate-ID/unknown creator input rejected 422; capacity string/10000/blank name/immutable candidate rejected 422. Minimum 0.001 and maximum 9999.999 saved and read numerically on real A1. | Remaining null/negative/case-variant duplicate and exact locale/path variants NOT RUN. |
| Y08 | List total after edit 35.5; fractional page, zero/101 pageSize and invalid status return 422. No-match count0/pageNum0; beyond-last real A1 keeps count1/pageNum1 with empty records. | Full status/search/order and absent Detail variants not all executed. |
| Y09 | Update 200 message-only; version1 -> 2, INACTIVE, total35.5; same body rejected409; saved child IDs unchanged. | Explicit reactivation and unknown Update variants NOT RUN. |
| Y10 | PASS: concurrent HTTP Updates returned one200/one409, version increased once with coherent winner capacities; concurrent real A1 Creates returned one201/one409. | This is HTTP concurrency evidence, not Save-versus-sync evidence. |
| Y11 | PASS selected synthetic lifecycle: Missing null response; returning needs configuration both without and with a Missing Save; Missing Save stores null; zero available ACTIVE400, INACTIVE Save200, three history rows retained with total0. | Source transitions were setup SQL on this task's fixture, not BC/worker-driven removal. |
| Y12 | 1001-lane Create payload rejected422 without creating a large DB fixture. | Live GET/Update history-union overflow NOT RUN; existing automated evidence remains separate. |
| Y13 | PASS: replacement with same available count and incremented fixture membershipVersion rejected stale Save409; fresh Detail had old Missing/new NEW, total null; fresh Save added replacement and retained history. | Worker derivation of membershipVersion is not proven by setup SQL. |
| R01 | PASS cutover and primary guards: old scheduler removed/queue paused/active0/workers0; old POST503; attempted old scheduler upsert400. | Retired PO Log Center retry variant NOT RUN. |
| R02 | PASS selected real success flow: run147 snapshot2, run148 snapshot3, run149 snapshot4. Each successful run processed87 Resources with successCount87/failedCount0; canonical queueJobId matched, status returned prior/new publication correctly. | No failure/rollback injection; independent full BC source completeness oracle was not fetched. |
| R03 | PASS manual collision: two simultaneous202 responses both resolved run149/job bc-resource-run-149, one reused=true; surplus run150 CANCELLED with BC_RESOURCE_SYNC_DEDUPLICATED. Status lastAttempt150 was distinct from lastSuccess149. | Backoff, grace503 and actual schedule/manual collision NOT RUN. |
| R04 | PASS selected consistency: existing Resource IDs stable; repeated unchanged sync preserved Resource/candidate membership and availability versions. All candidate counts matched active Resource joins. Hashes of admin header/child fields unchanged across two publications. | Full external-source oracle, representative fallback/label-only changes and BC-driven removal/returning NOT RUN. |
| R05 | Initially blocked by login429; response-contract/DB-membership assertion later passed after natural recovery (see continuation). | Direct cache invalidation/tag/TTL and failure fallback remain unverified. No reset/bypass/config change. |
| R06 | Initially NOT RUN; later controlled Save-first overlap passed with observed lock-chain evidence (see continuation below). | Sync-first and membership-changing overlap remain NOT RUN. |
| R07 | Resource run detail200 and retry of successful run400. | List/summary and remaining permission/positive retry/superseded variants NOT RUN; no manufactured failure. |
| R08 | Read-only scheduler inspection: expected queue/name, cron0 0 3 * * *, timezone Asia/Singapore; one Resource worker/global concurrency1. | Persisted template target/options and natural scheduled execution not fully checked. |
| Q01 | Executed ordinary EXPLAIN for ten source-reconstructed SELECTs with current fixture/target parameters. | Not captured runtime SQL and not a production load certification; see plans below. |

Execution interruptions: first role fixture setup used incorrect /v1/roles and returned404; source confirmed /v1/role. Corrected the request only, then all five fixture setups succeeded. One Resource-check invocation had a syntax error before any execution and was corrected without application changes. Later repeated login requests exhausted the existing limiter: HTTP429 with the standard message; two inspection scripts initially stopped with TypeError when no token was present. No feature issue is attributed to these invocation failures. Remaining API variants are BLOCKED until normal login recovery. Do not count interrupted assertions as PASS.

### Continuation After Normal Login Recovery - 20 November 2026

Owner instructed continuing the selected permission/validation/read/dropdown/log checks. By 07:48 UTC / 14:48 Asia/Jakarta, login had recovered normally: admin login200, then one login per existing none/read/create/update fixture identity. Each token was reused in memory for that identity's requests. No rate-limit reset, configuration change, forged token or new fixture account was used. The previous 429 block is closed; the historical interruption remains above.

| Case | Additional executed evidence | Remaining scope |
| --- | --- | --- |
| Y03 | For none/read/create/update identities, Sync POST, all Log Center reads/retry and Resource scheduler POST/DELETE each returned403. None Detail403; read/create/update Detail200. Auth-only lane group reached its business configured409 for every identity. Hash of task header/children unchanged after denied probes; Resource run count unchanged. | Successful Create/Update under their restricted identities remain unexecuted; prior successful writes used admin. No actual scheduler mutation was attempted by a denied identity. |
| Y04 | Unknown candidate404; malformed candidate422; configured Inactive group409; pageSize0/101 rejected422. Search with padded A and pageSize1 returned A2, proving trimming and bound. A1 excluded from selector while INACTIVE and again after ACTIVE Save. | Available-only unconfigured-zero-lane GET and name/name2 fallback variants remain NOT RUN. |
| Y06 | Nonempty partial Inactive Create400, stale membership409, nonexistent candidate404, unavailable candidate400. Query verified no header persisted for the selected unconfigured multi-lane candidate. Existing task configuration fingerprint unchanged across rejected writes. | Not every possible combination of simultaneous invalid fields was exercised; error ordering is not inferred beyond supplied inputs. |
| Y07 | Missing/empty lanes, negative/null capacity, case-variant duplicate UUID and invalid status returned422. Validation paths matched lanes, lanes.0.capacityMeters, lanes.1.BcResourceId and status. | Exact localized message text for both languages not independently asserted; no runtime language switch. |
| Y08 | Unknown Detail404 and malformed Detail422. Marker-scoped ACTIVE and INACTIVE filters each returned the expected one configuration, matching independent SQL IDs/counts. | All page ordering/search variants and concurrent-read display behavior not exhaustively exercised. |
| Y09 | Unknown configuration Update404; stale membership409; rejected update preserved fingerprint. Real A1 successfully changed ACTIVE -> INACTIVE -> ACTIVE using fresh versions. Final version5, capacity100 m. | No additional concurrent Save/sync claim. |
| R05 | Actual Resource GET200 returned87 rows, ordered IDs/codes matching independent SELECT of active Resources. Each value equals no and label is a string. | This closes response-contract/DB-membership smoke, not direct cache invalidation, tag/TTL failure or pre/post-publication freshness proof. |
| R07 | RESOURCE plus exact run149 filter returned one SUCCESS list record with87/87/0 counters, correct job ID and canRetry=false. Same summary filter returned totalCount1/successCount1 and matching byStatus/byDomain. Run0 GET422; absent run999999999 GET404; retry on SUCCESS149 and CANCELLED150 each400. Permission negatives passed as above. | Positive retry and superseded publication remain conditional/unexecuted. Deduplicated CANCELLED150 is not RESOURCE_SYNC_SUPERSEDED. |
| R08 | Persisted Resource scheduler exists, six-field cron0 0 3 * * *, timezone Asia/Singapore, SCHEDULED payload; all target components match server config. Stored attempts2/exponential delay30000 and queue global concurrency1 observed. | Natural scheduled execution, scheduled automatic backoff and worker failure paths remain NOT RUN. |

No new feature bug was found in these selected checks. No Resource enqueue, external BC call, schema change, build/test command or server lifecycle action was performed during this continuation. Only the two authorized A1 status Saves changed business data; existing source/fixture rows were otherwise read-only.

Next review boundary: R06 Save-versus-sync overlap remains NOT RUN and needs a controlled method or an explicit owner disposition. Keep the existing stalled-overlap Deferred. Direct cache-failure injection, full source completeness, forced worker rollback/failure, positive retry, large live union overflow and natural scheduled execution retain their individual unverified status. No full-matrix PASS or C1/C2 completion is claimed.

### Controlled Save-First Overlap And Cache Invalidation - 20 November 2026

Owner subsequently instructed proceeding. Executed approximately 07:53-07:55 UTC / 14:53-14:55 Asia/Jakarta. Preflight reconfirmed old PO queue paused with zero active/jobs waiting/workers and no delayed scheduler job, Resource queue idle with one worker/global concurrency1, matching LOCAL prefixes/DB/BC Trail Production target and readable performance_schema lock metadata. No build, migration, application/test hook, service restart, worker config change or BC POST.

**R06: PASS for observed Save-first overlap, unchanged BC source.**

- Opened a separate LOCAL DB transaction and locked only the task A1 configuration header by PK. Launched its HTTP Update with existing version5 and capacity101 m; the coordination lock performed no data write. An 8-second safety release was armed.
- performance_schema.data_lock_waits showed Save transaction8778678 waiting for the task header held by transaction8778677. data_locks independently showed that Save already held the granted A1 candidate PK lock.
- Enqueued normal Resource GET sync run151. Observed worker publication transaction8778686 waiting on the same candidate PK, blocked by Save transaction8778678. This proves actual overlapping execution and the candidate-first lock chain, not merely concurrent request timestamps.
- Released the coordination lock after1579 ms, before its safety limit. Save returned200; Resource publication completed SUCCESS as snapshot5. A1 was version6, ACTIVE, capacity/total101 m; saved child IDs and resourceAvailabilityVersion were unchanged, membershipVersion stayed1. Source publication did not overwrite the admin Save.
- Restored capacity100 m through a normal fresh-version HTTP Update. Final A1 is ACTIVE/version7, membershipVersion1, total100 m. No source/Resource fixture transition was manufactured for this overlap.
- This validates the Save-first serialization branch only. It does not establish sync-first behavior, a stale-form conflict caused by changing source membership, rollback under worker failure, or exactly-once stalled execution. Those remain NOT RUN/accepted Deferred as separately recorded.

**R05: PASS for successful publication invalidation and repopulation.**

- Warmed the existing Actual Resource GET with pageSize100 using the normal API. Targeted read of the namespaced tag found one live registered cache entry with TTL300 seconds.
- Enqueued normal Resource GET sync run152; publication completed SUCCESS as snapshot6. Before another dropdown GET, the previously live cache entry and tag set were absent. No manual cache deletion/reset was performed; its remaining TTL ruled out normal expiry during this short observation.
- Fetched the dropdown again: content matched the prior stable-source response and the tag/cache entry were recreated with TTL300 seconds. This provides direct live success-path invalidation evidence in addition to the earlier87-row DB membership check.
- No cache failure, Redis outage or TTL-fallback failure injection was executed; those variants are not PASS.

Both selected checks passed without a feature issue. Runtime build identity remains owner-reported. Natural scheduled execution/backoff, positive retry/superseded, independent full BC source completeness, forced failure/rollback, large live history overflow and additional overlap branches remain unverified; none is silently relabeled Deferred or PASS. Review their dispositions before full C1 acceptance. Stalled-overlap atomic initial run creation remains the existing owner-accepted Deferred.

### Fetch Failure And Automatic Retry Evidence - 20 November 2026

Owner set the existing worker Resource URL failure switch and LARK_ALERT_ENABLED=false, then reported restarting the worker. Agent verified the selected env values without printing credentials, LOCAL targets, retired PO queue, Resource idle state/single worker/global concurrency1 before enqueue. No code change or service lifecycle command was executed by the agent.

Executed 08:06:23-08:06:55 UTC / 15:06:23-15:06:55 Asia/Jakarta:

- Resource POST202 created run153/job bc-resource-run-153. Existing attempts2 and exponential backoff30000 ms were observed on that job.
- Observed delayed automatic retry after the first failure: status busy=true; the same canonical job/run was retained. Last successful publication remained run152/snapshot6.
- After approximately31 seconds the job was failed with attemptsMade2. DB run153 is FAILED/retryable=true, lastErrorCode BC_E2E_SIMULATED_FAILURE, totalCount0/successCount0/failedCount1. Exactly one RESOURCE run has this queue/job identity; automatic retry did not create another run.
- Status then became idle with lastAttempt153 FAILED, lastSuccess152/snapshot6 unchanged. The future daily delayed occurrence remained present and did not keep busy=true.
- SHA-256 comparisons during backoff and after final failure were unchanged for selected full Resource mirror fields/payload hashes (90 rows), candidate rows (7), sync state (1), Yard headers (2) and saved lanes (4). Reads were bounded; no baseline data was restored or manually rewritten.
- Result: PASS for fetch failure, actual retry/backoff, canonical run reuse, status separation and prior-snapshot retention. Failure occurs before fetch/publication; mid-publication transaction rollback and scheduled-trigger retry are not proven by this case.

Historical next dependency (completed in the positive-retry continuation below): owner sets BC_E2E_FAILURE_ENABLED=false and restarts worker. Keep LARK_ALERT_ENABLED=false until positive retry verification is finished. Agent then retries only Resource run153 through the existing Log Center API; no unrelated outbox/history is retried. No build, migration or Swagger generation required for the env-only step. That restriction applied until the recorded restart; the current restoration disposition is at the top of this checklist.

### Positive Manual Retry - 20 November 2026

Positive retry continuation, 20 November 2026 at08:09 UTC /15:09 Asia/Jakarta: owner disabled failure mode and restarted worker. Agent confirmed BC_E2E_FAILURE_ENABLED=false and LARK_ALERT_ENABLED=false in worker env, then retried only Resource run153 through the existing Log Center API. POST returned202 with originalRunId153 and new run154/job bc-resource-run-154, triggerType RETRY. Run154 completed SUCCESS, totalCount87/successCount87/failedCount0; context.resourceSync.retryOfRunId is153. Last successful publication became run154/snapshot7. Original run153 FAILED/retryable state and job identity remained unchanged; full Yard header/child hashes matched before/after. PASS for positive manual retry/linkage/publication. This does not prove scheduled retry, superseded or mid-publication rollback. No unrelated run/outbox retry, code change or server lifecycle command was performed by agent. At this window failure mode was disabled and Lark remained temporarily false; subsequent owner-reported restoration/restart/build is recorded in Current Disposition.

### Mid-Publication Rollback And Recovery - 20 November 2026

Owner instructed proceeding. LOCAL preflight verified failure mode false, Lark alerts false, retired PO queue paused/active0/workers0, Resource idle and lock metadata available. No service, code, schema, trigger or global DB setting was changed.

Method: briefly hold task A1 candidate while the worker enters publication, then hold only its run row and release the candidate. The LastPublishedRunId FK makes the late sync-state UPDATE wait on that run row. A 10-second safety release bounds coordination locks. Before any interruption, verify exact run-row lock, same publication transaction, current DB/SQL assigning that run ID and positive trx_rows_modified.

Safety/diagnostic runs155-157 executed no KILL QUERY: initial guards expected final run UPDATE rather than the earlier FK-blocked sync-state UPDATE; an overescaped statement matcher also stopped safely. Locks were released and those runs completed normal publications (snapshots8-10). They are not rollback evidence or feature failures. No snapshot was manually restored.

Actual run158, 08:13:13-08:13:46 UTC /15:13:13-15:13:46 Asia/Jakarta:

- Matched task run158/job bc-resource-run-158, publication transaction8778785 and historical worker process193. DB/current statement matched UPDATE tb_bc_resource_sync_state assigning LastPublishedRunId158. Transaction metadata reported101 modified rows before interruption.
- Issued KILL QUERY193 only, not KILL CONNECTION or service termination. Released both test coordination locks. These historical process IDs must never be reused in another experiment.
- First attempt FAILED/retryable with SequelizeDatabaseError. During observed30-second retry backoff, full bounded SELECT/hash baselines exactly matched for Resource90, candidate7, state1, Yard headers2 and saved lanes4. lastSuccess remained run157/snapshot10; busy remained true. No manual restoration.
- Automatic retry reused the same job/run and completed SUCCESS87/87/0; exactly one run matched the queue/job. Final lastSuccess158/snapshot11, advancing once from the experiment baseline. Admin Yard header/child hashes remained unchanged throughout.
- PASS for this observed mid-publication rollback, previous-snapshot retention and automatic recovery. This does not prove every error class, large multi-chunk rollback, scheduled retry, superseded/replay or stalled execution. No feature bug found.

At this window failure mode was disabled and Lark alerts were temporarily false (subsequently restored as recorded above). A1 stayed ACTIVE/version7/membershipVersion1/100 m. No new Yard fixture was created.

### Retained Fixture Manifest

Marker: LANAYA-20261120-122d90. Retain for follow-up; no cleanup performed. This is the single BE fixture manifest. Values are last verified at the recorded execution windows, not re-read during documentation cleanup. M3 is FE-owned: use the linked FE QA manifest at the end.

| Entity | IDs / identity | Last verified state / provenance |
| --- | --- | --- |
| Synthetic candidate | 44543a23-21c2-430b-93b5-d6ebb07859d3; code M5160096357 | availableLaneCount0; membershipVersion7 after controlled transitions. Real sync retained it unavailable. |
| Synthetic Yard | 01a1f7e1-3e99-730a-80e7-1bc0e6b845b0 | Marker name; INACTIVE; version8; total0; three Missing rows with null capacities. |
| Synthetic Resources | 89b35814-cf24-43d8-8c2b-398a5407363c (-01); e7df06b3-013b-4cb4-9e08-c0ec18493b8d (-02); 5386a7fc-aa4b-4aca-b0c7-461b74c1ba77 (-03) | Task-owned unavailable rows. Not actual BC Resources. |
| Original synthetic children | 01a1f7e1-3eaa-741a-89eb-6fed800736d1; 01a1f7e1-3eaa-741a-89eb-71fe5af422c3 | Original child IDs preserved; replacement child ID can be retrieved by task configuration FK. |
| Real A1 candidate | 476e9314-e4b2-11f1-8b24-683e26711410 | Preexisting BC-derived candidate; one available lane. |
| Real A1 Yard | 01a1f7e5-633c-7528-be38-7f1d62a01218 | Inserted by test; name LANAYA-20261120-122d90 REAL A1; ACTIVE; latest version7 after controlled overlap and capacity restoration; membershipVersion1; one CONFIGURED lane, capacity/total100 m. |
| Resource runs | 147,148,149,151,152,154-158 SUCCESS; 150 CANCELLED; 153 FAILED/retryable | Reliability window ended at snapshot11/run158; RETRY154 links to153. Runs155-157 were diagnostic publications. Existing run145 predates this execution. Preserve history. |
| Later status marker | LastPublishedRunId163 | Observed at10:13:55 UTC /17:13:55 Asia/Jakarta; same value in status and control row. Its snapshotVersion/full run outcome was not checked by that smoke. |

Dedicated identity emails use `lanaya-20261120-122d90-<kind>@example.com`. Password source is the private existing LOCAL internal password; no password value is recorded.

| Kind | Account ID | Role ID |
| --- | --- | --- |
| none | 60e9ee36-3218-4129-847a-b04b2160d21d | 01a1f7e2-f035-741f-b9de-1c7a16609301 |
| read | e4931277-a25d-4f23-a5b8-126b81801a6e | 01a1f7e2-f0d6-71be-98e1-db5a62fcdad5 |
| create | d7ee9e0f-8f34-43d7-b6c4-e0af42ce575c | 01a1f7e2-f17b-735d-a31b-28027b3f7903 |
| update | 784ef889-5169-4e91-8635-32d294c8209a | 01a1f7e2-f22b-775d-8e1b-c66a6f2f3368 |
| manage | 1d8a17c6-c81f-44a3-a18a-68755e4f0456 | 01a1f7e2-f2f7-76ad-b86f-08d25fcd7cda |

### Ordinary EXPLAIN Evidence

Historical SQL boundary: the ten statements below predate the reduced Resource status contract. The latest-attempt query and state/run JOIN are no longer status-path queries; preserve their EXPLAIN as historical observations only. The current one-SELECT marker path was source-reviewed and runtime marker consistency checked, without a new EXPLAIN in this documentation batch.

All ten statements were reconstructed from the reviewed source, substituting positional bindings for Sequelize replacements; none is claimed as captured emitted SQL. Parameters: real A1 candidate/configuration IDs above; selector unfiltered with limit100; lanes/history limit1001; List unfiltered limit10/offset0; aggregation restricted to the one real A1 configuration; latest-attempt/state use server-configured BC target (values not reproduced here).

| SELECT | Observed access / estimates |
| --- | --- |
| Candidate selector | Candidate ALL, estimated7, filesort; configuration eq_ref on unique YardCandidateId, estimated1, Not exists/Using index. |
| Candidate header/existence | Both const on PK / unique candidate key, estimated1. |
| Available lanes | ref Resource candidate FK index, estimated1; index condition/where/filesort. |
| List count | Configuration unique index scan, estimated2; candidate PK eq_ref1. |
| List page | Configuration ALL estimated2, temporary/filesort; candidate PK eq_ref1. |
| Page capacity aggregate | Configuration PK const1; Resource FK ref1; lane composite unique eq_ref1. |
| Detail header | Configuration/candidate PK const1. |
| Saved lanes | Lane composite unique ref1; Resource PK eq_ref1. |
| Last Resource attempt | idx_bc_integration_runs_domain_created_at ref estimated5, where/backward index scan. |
| Last successful publication | Target unique key const1; run PK const1. |

information_schema row estimates at inspection: Resource90, candidate7, configuration2, lane configuration4, integration runs150. This small dataset cannot justify a new index or production-scale performance claim. No EXPLAIN ANALYZE, schema/index change, query logging or server configuration mutation was performed. API query counts remain supported by source/existing automated tests, not newly captured runtime SQL here.

## Reliability Methods And Residual Coverage

| Coverage | Recorded disposition / safety boundary |
| --- | --- |
| Fetch failure, automatic retry/backoff, retained publication | Executed PASS for run153 using the existing narrowly targeted worker failure switch and owner restart; exact method/outcome above. Not transaction rollback evidence. |
| Positive manual retry | Executed PASS for new RETRY154 linked to legitimate failed153 after owner disabled failure mode and restarted. No unrelated outbox/history retry. |
| Mid-publication rollback | Executed PASS for the identified run158 statement only, after separately approved lock/transaction checks. Diagnostic155-157 did not interrupt a query and are not rollback evidence. Historical process IDs must never be reused. |
| Natural schedule/backoff | NOT RUN; template/options inspection only. Any accelerated task-owned schedule requires separate approval; do not edit the daily scheduler or clock to manufacture evidence. |
| Superseded/replay and cache-failure TTL fallback | NOT RUN live; requires separately approved bounded orchestration. No completed-run rewriting, Redis shutdown/type damage or blanket cleanup is authorized. |
| Atomic first-run creation during overlapping stalled execution | Owner-accepted DEFERRED. Global concurrency1 and sequential retry recovery are not an exactly-once stalled-worker guarantee. |

Test methods are retained as provenance, not an instruction to rerun. No new framework, fixture, source change, service action or fault injection was performed during documentation reconciliation.

## Owner Command Evidence

This table retains command evidence needed after removal of the temporary implementation plan. Results from different revisions/overlapping selections are not additive and do not constitute a full-suite BE PASS.

| Repository / revision boundary | Command or selection | Actor / result / limitation |
| --- | --- | --- |
| BE Yard validation/query/writer revision | Supplied log covered yardRules.test.ts (15 unit cases) and yardConfiguration.test.ts (17 integration cases), plus overlapping Resource/scheduler selections. A later selected run covered 42 unit /17 integration cases. | Owner-reported PASS; logs reviewed. Shared fixtures/RBAC and real test DB were used by the integration suite. These are not live BC/Redis or all feature variants. Do not sum overlapping invocations. |
| BE Resource SUCCESS guard, before response reduction | rtk yarn build; rtk yarn test:unit -- tests/unit/usecases/bcIntegration/BcIntegrationRunWriterAlert.test.ts tests/unit/usecases/bcIntegration/resourceSync.test.ts; rtk yarn api:docs:gen | Owner log: build32.04s PASS, 2 files/22 tests PASS (9 writer +13 Resource), Swagger83.06s PASS. Historical revision; not an additional 22 distinct cases beyond earlier selections. |
| BE reduced Resource status | rtk yarn test:unit tests/unit/usecases/bcIntegration/resourceSync.test.ts; rtk yarn api:docs:gen | Owner log: 17/17 unit cases PASS (start17:04:58 as printed); Swagger194.04s PASS. Agent source-reviewed generated schema and separately executed the reduced-contract runtime smoke above. |
| Worker Resource fixes | rtk yarn build; rtk yarn lint --fix; rtk yarn test:unit | Owner-reported build/source lint PASS; full unit suite35 suites/256 tests PASS. Earlier33 suites/243 tests and34 suites/245 tests are historical. Explicit test-folder ESLint invocation exited2 because tests are ignored; test-file lint is SKIPPED, not PASS. |
| Latest closure confirmation | Owner reports test env restored, services restarted and build completed | Owner-reported completion; no new raw log/exact command/time supplied. No fresh automated, runtime-identity or live QA result inferred. |

Owner-reported migrations/permission synchronization were followed by agent read-only observation of migration identities/schema fields/catalog and selected live enforcement. No migration, generator, build or automated test was run by the agent. FE SDK/build/typecheck evidence remains in FE QA.

Test-target boundary: the integration suite uses existing `tests/setup.ts`, including sequelize.sync(). Its PASS does not prove every migration-defined composite unique/FK constraint exists on the application or test target. Apply/review migrations through the owner-controlled verified-target workflow; do not use test:setup/test:full/drop/reset/seed-all to manufacture a clean result. Shared RBAC/immutable fixtures belong in beforeAll, mutable task cleanup stays scoped, and broad role/permission reseeding is not a per-test step.

Original plan coverage was broader than the supplied selected results: suite totals alone do not certify every first-control-row race, input/size boundary, locale, replay/stalled, cache-failure or legacy dependency variant. Original FE browser requests also included keyboard interaction and Save with lanes hidden by a presentation filter; explicit execution evidence for those variants was not supplied. Keep them unverified for owner/QA disposition, without expanding this documentation batch into new testing or treating generic Create/Edit PASS as coverage of those interactions.

## Plan Transfer Audit And Remaining Ownership - 20 November 2026

Gas4 source/document audit compared the entire Yard execution plan with the durable destinations below. It transfers context and outstanding work; it does not run tests, delete the plan, close C1/C2 or approve deployment. Superseded scaffolding, baseline-snapshot proposals and chronological pending notes are not current contracts; source/run-ID behavior and the accepted stalled-overlap limit remain authoritative.

| Plan content / obligation | Durable destination and disposition |
| --- | --- |
| Scope, ownership, eight HTTP surfaces, permission catalog and legacy boundaries | Permanent Yard guide and source/OpenAPI. Monitor permission is registry foundation within Lanaya; ongoing planning/Monitor implementation remains separately owned. |
| Five migration files, defaults, minimum indexes, replaced combined-file warning and safe target/rollback boundaries | Yard guide: Migration Safety, linked migrations/models. Migration identities/schema fields were observed LOCAL; complete live DDL/index certification remains unverified. |
| Query budgets, read-without-transaction tradeoff and atomic Save membership/version protocol | Yard guide: Persistence And Consistency; actual assertions in Yard unit/integration suites. Live SQL capture and production-volume performance are not claimed. |
| Queue/target/retry/dedup, run-ID publication guards, committed SUCCESS, cache and old-PO cutover | Yard guide: Resource Sync And Cutover; selected observed branches in this checklist. Initial stalled-run creation remains owner-accepted Deferred, not full exactly-once protection. |
| Owner build/test/lint/migration/Swagger/SDK results and limits | Owner Command Evidence above; FE QA owns its SDK/build/typecheck/browser reports. Overlapping totals are not summed; test-file lint remains Skipped. |
| Live HTTP/DB/Redis/worker evidence, failure/retry/rollback and SQL provenance | Current Disposition and chronological execution windows above. Historical preflight blockers do not override observed later resolution. |
| Retained fixtures and acceptance receipt | Single BE fixture manifest plus FE QA M3 manifest; FE Handoff Receipt below. No cleanup or fresh capacity/DB lookup during this audit. |
| C1 residual acceptance and production prerequisites | Owner/main review before production: remaining NOT RUN/partial variants in Current Disposition, independent runtime identity and unverified DDL/scale limits. No blanket acceptance of Deferred is inferred. |
| C2 documentation, plan removal, commit and final main handoff | Documentation transfer/reference sync and plan removal were completed as recorded below. Feature commits were verified and main closed C2 on 21 November 2026 in the acceptance receipt below. Shared/untracked reference packaging remains a separate main follow-up; the receipt does not commit those documents or certify the entire workspace. |

Deletion readiness is about preserving information, not converting incomplete verification to PASS. The durable destinations now retain the plan's important rules, evidence and remaining obligations; redundant batch instructions/history need not be duplicated. Review links and current staged/unstaged scope again at deletion/commit time. Preserve the parallel planning/Monitor decisions and never include access secrets or unrelated changes.

Documentation cleanup receipt (20-21 November 2026): the temporary Yard plan was removed from the working tree and its staged addition was subsequently removed after owner authorization. Durable destinations, fixture UUID retention and absence of old-plan references were checked. Documentation was staged using explicit paths; unrelated staged work and shared planning/Monitor documents were preserved. Additional reference audit corrected mapping README, entity handoff, domain-flow overview and legacy model-removal guidance.

Commit boundary: staging is not verification or release acceptance. Git contents can change between owner/parallel sessions; inspect the current staged/unstaged manifest, generated-contract inputs and shared/untracked reference documents before committing. Do not infer current index membership from earlier cleanup receipts or include akses.env. The .env.example correction changed an explanatory comment only, not values or runtime env. No commit, test, live request or business-data change was performed by the documentation cleanup. C1 residual dispositions and final C2/main handoff remain separate.

## Historical Preflight Observations

These observations describe the initial07:31:40 UTC /14:31:40 Asia/Jakarta window. The initial old-PO blocker was resolved before business writes, as recorded under Current Run Results; permission negatives and API/DB linkage were verified in later windows. This table is provenance, not the current work queue.

| Case / variant | Actor / time | Expected inputs and DB baseline | Actual HTTP / DB / queue evidence | Result | Follow-up / retest |
| --- | --- | --- | --- | --- | --- |
| Login / migration prerequisite | Agent, before checklist execution | Owner confirmed all akses.env entries LOCAL | Login 200; localhost:3306/db_joe_green connected; five 20261119000001-05 migrations recorded in SequelizeMeta; four Yard tables and both Resource columns present. | PASS for these checks only | Does not prove all FK/index definitions or API/DB runtime linkage. |
| Y01 preflight subset | Agent, 2026-11-20 07:31:40 UTC / 14:31:40 Asia/Jakarta | LOCAL API localhost:3000 | healthz 200; readyz 200 with DB/Redis connected; version development but commit/branch unknown. | Partial; runtime identity unresolved | No business-write linkage check yet; full Y01 remains NOT RUN. |
| Y03 permission inventory only | Agent, same window | Internal access account | permissions/me 200 includes Yard read/create/update and settings.system_setting.manage. | Inventory verified only | Enforcement and negative identities not yet tested. |
| Resource status baseline | Agent, same window | No enqueue requested | HTTP 200; waiting 0, active 0, delayed 1, isQueuedOrRunning false; lastAttempt/lastSuccess run 145 SUCCESS; snapshotVersion 1. | Observed baseline | Existing publication predates this execution; not an agent-executed sync PASS. |
| Old PO cutover gate | Agent, same window | Read-only job-schedulers lookup for BC_PROD_ORDER_PULL_SYNC | Persisted bc-prod-order-pull-daily found, pattern 0 0 3 * * *. | BLOCKED | Stop before fixture/business writes/Resource enqueue. Queue pause/active count and running consumer identity remain unchecked. Discuss targeted scheduler removal and queue inspection; preserve history. |

Fixture retention: use the single BE manifest above and the FE-owned M3 manifest below. Restore/delete only recorded task rows when separately agreed; never overwrite a row changed by later sync using an older snapshot. Preserve legitimate run and queue history.

## FE Handoff Receipt - 20 November 2026

- Scoped FE implementation/SDK/source handoff was accepted after receipt of the exact M3 UUID manifest. Main did not repeat browser checks or the FE-reported LOCAL exact-name UUID lookup.
- Authoritative browser steps, results, retained M3 UUIDs/capacities and owner-reported SDK/typecheck/build evidence: [FE Yard QA](../../../fe/docs/testing/master_data/yard-configuration-browser-test.md). FE behavior/source map: [FE Yard guide](../../../fe/docs/features/master_data/yard-configuration.md). Do not maintain a second browser result table or M3 manifest here.
- Acceptance covers the recorded scope only. Changed-resource publication/List refresh, browser stale409, candidate failure/Retry, full New/returning/Missing and narrow/mobile variants remain NOT RUN/DEFERRED as reported. The dedicated combined Yard-read/system-manage role remains Deferred; admin with both permissions passed.
- Current reduced status SDK contains queueName, isQueuedOrRunning, counts and nullable lastSuccess.runId; removed lastAttempt/snapshotVersion/finishedAt fields are not FE dependencies.
- FE acceptance and owner-reported commands do not imply full-matrix or production acceptance. Remaining C1 coverage retains its recorded status; final main acceptance and C2 closure are recorded separately below. No new test execution is claimed by this FE receipt.

## Main-Thread Acceptance - 21 November 2026

Main accepts the final Lanaya delivery for persisted Yard Configuration, standalone Resource Sync, real FE wiring and their durable documentation. No concrete gap was identified that blocks this scoped handoff. C2 is closed for this delivery; this does not close unexecuted C1 coverage or approve production deployment.

| Repository | Verified commit | Subject |
| --- | --- | --- |
| BE | `77d43ee` | feat(yard): add yard configuration and resource sync APIs, refs PL-0 |
| FE | `cd11709` | feat(master-data): add real yard configuration UI and docs, refs PL-0 |
| Worker | `b82b323` | feat(bc): add standalone resource sync worker, refs PL-0 |

- [x] Main reviewed the permanent BE/FE guides, this evidence and the FE browser checklist, retained fixture manifests and owner command provenance. Scoped current Resource-status source review matches the reduced contract; historical pre-reduction observations do not change that contract. Commit identities/subjects were checked through local Git.
- [x] C2 acceptance is recorded here and current reference status is synchronized in the Production Planning README/checkpoint. The temporary Yard implementation plan remains removed; no duplicate plan, QA matrix or fixture manifest is introduced.
- [x] Executed, Owner-reported, NOT RUN, partial, Skipped and owner-accepted Deferred remain distinct. Remaining coverage stays in Current Disposition, Reliability Methods And Residual Coverage and FE QA; no case is upgraded by this receipt. Atomic initial canonical-run creation under overlapping stalled scheduled execution remains owner-accepted Deferred, with no exactly-once claim.
- [x] Retained fixtures/history stay as recorded; no fresh DB-state assertion or cleanup is made. Synthetic QA outbox SO 67 must not be retried or posted. Production target, migration/permission rollout, namespace and old-PO-pull quiescence checks remain operator prerequisites.

Shared-reference packaging follow-up (main-owned): the discussion checkpoint and Product Master/SO foundation handoff exist locally but are still untracked in BE. The shared Production Planning README/prototype also contain unstaged work, including parallel planning/Monitor changes. Lanaya feature commits therefore do not make a Git-only handoff containing all shared references self-contained. Preserve those changes and review the exact document scope before the final main commit/handoff; do not stage whole shared files merely to close this receipt. `akses.env` remains untracked and excluded. This packaging follow-up does not reopen the accepted Lanaya feature scope.

Next coordination belongs to main/Bloodseeker Production Planning and Monitoring decisions. This acceptance does not authorize a real planning writer, QR/printing, stock changes, BC posting or a new implementation batch. No build, automated test, migration, generator, service lifecycle, live access, fixture mutation, staging or commit was performed by this main review.
