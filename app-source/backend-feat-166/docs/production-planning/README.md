# Production Planning And Stock Report

Start with real Production Planning: persisted Draft/Process, SO quantity
ownership, Yard/Lane allocation and Sales Order Planning Monitor. Use the
[decision checkpoint](production-planning-discussion-checkpoint.md) for business
rules/open integration scope, the [FE feature guide](../../../fe/docs/features/stock_movement/production-planning.md)
for UI/debug behavior and source routing, and the
[BE/worker evidence](../smoke-test/real-production-planning-monitor-local-live-testing.md)
for verification and retained fixtures. [Panel data questions](panel-data-confirmation.md)
remain separate. The standalone prototype route has been retired.

Sections below titled QR/stock-report describe the existing separate workflows;
they do not authorize coupling real planning to QR/Stock/BC posting.

The real-module implementation is complete for the selected initial Planning/Monitor scope.
Business/API decisions remain in the checkpoint; BE/worker live evidence remains
in the live checklist; FE evidence remains in the FE QA checklist. Owner-reported
BE automation is 214/214 unit and 61/61 integration PASS. Worker focused unit
suites are owner-reported 70/70 PASS; a separate worker DB integration attempt
was removed after its dedicated test DB target was unavailable and is not counted
as PASS. FE typecheck/build are owner-reported PASS within the recorded revision
limits. Main accepted the
selected scope; full-matrix, production-scale and release acceptance remain open.

Foundation delivery and contracts are reflected in the implemented Product
Master/SO feature guides. Foundation C1/C2 was accepted with explicit deferred
coverage; the remaining foundation debt is summarized in the checkpoint. This
does not establish full browser-matrix PASS, Yard or later Process volume-guard
verification, or release/cutover approval.

The separate Yard Configuration/Resource Sync delivery was accepted on
21 November 2026; see its [acceptance receipt](../smoke-test/yard-configuration-resource-sync-local-live-testing.md#main-thread-acceptance---21-november-2026)
for verified commits, remaining coverage and shared-reference packaging ownership.
This does not approve production deployment or authorize real planning writers.

### Current Real Planning/Monitor Status — 24 November 2026

Main accepted the selected initial Planning/Monitor scope: BE LOCAL functional verification, W02
normal SO confirmation/readback, W09 Resource publication and selected FE LOCAL
E2E are complete within their recorded limits. FE build/typecheck are
owner-reported PASS; FE response-loss
recovery is DEFERRED pending safe LOCAL interception, and responsive checks are
SKIPPED by owner instruction. Worker fault/overlap variants, production-scale
performance and full-matrix acceptance remain open. See the [BE/worker live
checklist](../smoke-test/real-production-planning-monitor-local-live-testing.md)
and the [FE browser checklist](../../../fe/docs/testing/stock_movement/production-planning-stock-report-browser-test.md).

The SO-selection adjustment and real/debug alignment are complete with selected
LOCAL verification. The owner confirmed implementation committed and post-cleanup
FE build/typecheck PASS. The standalone demo route and obsolete guide/plan are
retired; shared real/debug dependencies remain. Further QA is independent of task
closure; existing unexecuted/deferred cases retain their recorded disposition.

## Planning Contexts

### Implemented Product Master / SO Foundation

Product Master detail exposes nullable configuration-derived density and min/max
bundle PCS for PANEL; ACCESSORY and missing mappings return null. These are read-only
parameters, not new Product Master columns or edit inputs.

SO lines store server-owned `qtyProductionPlanned`, initialized to zero. It counts
committed PANEL planning PCS including produced commitments, not actual production,
QR/stock progress or `qtyOut`. Shared SO list/detail omit the counter. The
foundation originally prepared the counter; the new real Process writer now
consumes remaining atomically. Draft reserves nothing, and Processed is immutable;
no commitment release action is included. Selected verification is recorded in the permanent BE/FE checklists.

The two SO dropdown endpoints keep their generic response when context is omitted.
Both planning contexts require an authenticated internal account, without a separate
planning permission lookup. `PRODUCTION_PLANNING` requires confirmed SOs;
`PRODUCTION_PLANNING_PROTOTYPE` permits all statuses. Both line projections are
PANEL-only and include ordered quantity, planned PCS and derived remaining PCS;
zero remaining is valid and does not introduce an exhausted-order filter.

The catalog registers INTERNAL `inventory.production_planning.read/create/update/delete`;
each write implies read. These govern module access and preserve existing QR
permissions. The new real Draft/Process endpoints enforce their matching action
permission through the existing route middleware, following `RBAC_ENFORCEMENT`;
no separate Process permission is introduced. Planning and Monitor usecases retain
internal-account and business guards, without repeating endpoint permission lookups.
Planning List/Detail read assigned update/delete permissions only to project
`canEdit`/`canDelete`; these flags do not grant endpoint access and remain based on
assigned permissions even when middleware enforcement is bypassed. The real FE
uses these permissions for page/action access; SO dropdown audience guards remain
separate from module permissions.
See [SO edit](../order/cancel-edit/edit-order-flow.md) and
[cancel](../order/cancel-edit/cancel-order-flow.md) for authoritative mutation guards.

### Workflow Boundaries

| Context | Status and reference |
| --- | --- |
| Existing QR / Production Planning | Persisted QR/stock workflow documented below; existing APIs, BC behavior and permissions remain unchanged. |
| Yard Configuration | Real persisted master data with standalone Resource Sync; see [Yard Configuration And Resource Sync](yard-configuration.md). Real Planning consumes configured Lane identities and capacities; its writer revalidates current configuration. |
| Sales Order Planning Monitor | Real List/Overview/Lines and FE wiring are implemented with dedicated read permission and firstConfirmedAt eligibility. [Topic 6](production-planning-discussion-checkpoint.md#topic-6-sales-order-planning-monitor---19-november-2026) owns decisions; selected BE/FE verification is recorded in the permanent live checklists. Residual variants remain explicit. |
| New real Production Planning module | Separate persistence and local Draft/Process writer reuse existing masters; source-complete with selected BE/FE verification and handoffs. No QR/printing/stock/BC-posting expansion. See the [checkpoint](production-planning-discussion-checkpoint.md) for decisions/debt and the canonical BE/FE live checklists for evidence. |

The no-new-table/worker restrictions below describe the existing QR/report scope, not a prohibition on designing persistence for the new module. Do not interpret prototype acceptance as delivery of that module or of its later BC integration.

## Read By Task

| Task | Source of truth |
| --- | --- |
| SO selection: candidates and Edit metadata | [Agreed contracts](production-planning-discussion-checkpoint.md#agreed-so-selection-read-contracts---24-november-2026), [supporting reads](#supporting-planning-reads), [BE evidence](../smoke-test/real-production-planning-monitor-local-live-testing.md#so-selection---24-november-2026) and [FE QA](../../../fe/docs/testing/stock_movement/production-planning-stock-report-browser-test.md). Implementation/selected verification complete; owner confirms committed. Further QA is independent of task closure; residual coverage and production acceptance remain explicit. |
| Real Planning/Monitor behavior and verification | This README, the [discussion checkpoint](production-planning-discussion-checkpoint.md), the [BE/worker live checklist](../smoke-test/real-production-planning-monitor-local-live-testing.md) and the FE repository's existing feature/QA docs. |
| Real Planning/Monitor LOCAL API/DB cases, independent expectations and retained FE fixtures | [Real Planning/Monitor live checklist](../smoke-test/real-production-planning-monitor-local-live-testing.md). It owns selected execution evidence, fixture state and residual limits; it is separate from existing QR/report evidence. |
| Maintain Yard Configuration / Resource Sync | [Yard Configuration And Resource Sync](yard-configuration.md) owns current behavior/source routing. [LOCAL evidence](../smoke-test/yard-configuration-resource-sync-local-live-testing.md) owns results, fixture IDs and remaining NOT RUN/DEFERRED; scoped FE handoff is accepted, not full-matrix or production acceptance. |
| Yard decisions and future planning dependencies | [Topic 5](production-planning-discussion-checkpoint.md#topic-5-yard-configuration-prototype---18-november-2026) retains decision history and future integration boundaries; use the permanent Yard guide for implemented behavior. |
| Sales Order Planning Monitor decisions and main-thread handoff | [Topic 6](production-planning-discussion-checkpoint.md#topic-6-sales-order-planning-monitor---19-november-2026) owns agreed scope, list/filter/detail definitions, firstConfirmedAt direction and permissions. |
| HTTP fields, requiredness, nullable, enum, examples | [OpenAPI](../../public/api-docs.json), [QR controller](../../src/controllers/api/QrBatchController.ts), [report controller](../../src/controllers/api/StockReportController.ts) |
| Current Production Planning progress/filter | [List](../../src/usecases/qrBatch/ListQrBatchesUseCase.ts), [detail](../../src/usecases/qrBatch/GetQrBatchUseCase.ts), [current-state predicates](../../src/usecases/qrBatch/helpers/QrBatchProgressQueryHelper.ts) |
| Period cards | [Summary](../../src/usecases/stockReport/GetStockReportSummaryUseCase.ts) |
| Historical rows, PCS, Last Scan | [List](../../src/usecases/stockReport/ListStockReportBatchesUseCase.ts), [cutoff predicates/time/numeric helpers](../../src/usecases/stockReport/helpers/StockReportQueryHelper.ts) |
| Dates, limits, status labels | [Report schema](../../src/schemas/StockReportSchema.ts), [QR schema](../../src/schemas/QrBatchSchema.ts), [constants](../../src/constants/AppConstants.ts), [progress mapping](../../src/helpers/QrBatchProgressHelper.ts) |
| Permissions | [Inventory catalog](../../src/constants/permissions/inventory.ts), [report access](../../src/usecases/stockReport/helpers/StockReportAccessHelper.ts), [router](../../src/routes/v1/StockReportRouter.ts) |
| Scan activities, user scope, immutable activity quantity | [Scan History](../scan-report/README.md) |
| Verification, commands, SQL provenance, retained fixtures | [LOCAL checklist](../smoke-test/production-planning-stock-report-local-testing.md) |

This guide records backend rules, not a duplicate API schema. Source readiness
does not establish deployed behavior, test success or production performance.

## Three Different Views

- Production Planning keeps existing QR Batch endpoints/routes and original
  totals/BC/export fields. Its progress describes current bundle milestones.
- Scan History records activities by user. Repeated IN/OUT activities remain
  separate and original scans survive undo/invalidity. Quantity is the movement
  detail's PCS snapshot. Compensation and adjustment entries are not activities.
- Stock Report uses a reporting period and historical cutoff. Its cards compare
  period creation against period Stock In across batches, while each selected
  batch row shows cumulative progress through the period end.

## Production Planning

This section describes existing QR Generator milestones. Real multi-SO Planning
uses the separate Draft/Process module described above.

GET `/v1/qr-batches` adds Stock In and valid/invalid counts. Optional
`stockInStatus` filters before page/count; omit it for All. GET
`/v1/qr-batches/:id` also adds Stock Out. Both use existing
`inventory.qr_batch.read`. BC status is separate, not renamed or replaced.

Each valid bundle counts once per direction if a normal original BATCH movement
links that bundle to its batch and has not been undone. OUT does not erase IN;
re-IN does not erase OUT. Undo removes only the qualifying movement: another
non-undone original movement for that bundle still satisfies the milestone.
Compensation, REPACKING/adjustment and legacy ORDER_ITEM/MANUAL references do not.

Current INVALID bundles are excluded from numerator/valid denominator and reported
separately. Never rewrite original totalBundles/totalPieces. Nonempty all-invalid
batches are NOT_APPLICABLE (N/A); truly empty batches are NOT_STARTED (0/0).
Otherwise zero reached is NOT_STARTED, some is PARTIAL, all valid is FULL.

Source 5/5 consumed by adjustment can become 4/4 Full with one invalid bundle;
the result batch is separate and starts without a normal Stock In milestone.
Physical stock and adjustment stock deductions do not substitute for normal scans.

## Stock Report

GET `/v1/stock-reports/summary` and GET `/v1/stock-reports/batches` require
`inventory.stock_report.read`, an INTERNAL permission implying only Item Read.
Scan History/QR/stock mutation permissions do not grant it. Report use cases check
trusted role permissions independently of middleware RBAC bypass. Owner syncs the
catalog on an approved target; ordinary roles need explicit assignment. Existing
permission codes/IDs/dependencies are preserved; admin uses existing sync behavior.

### Period And Timezone

Both endpoints require real inclusive dateFrom/dateTo, at most three calendar
months with month-end clamping, within 1001-01-01..9998-12-31. Optional named
timezone defaults to deployment APP_TZ, not user country. Resolve each local
midnight independently to half-open UTC `[start, nextMidnightAfterEnd)`; do not
assume 24-hour days. Public timestamps remain UTC ISO.

FE defaults and date-range clearing use today through today in APP_TZ obtained through authenticated
`/v1/orders/config`; that endpoint also reads delivery configuration. No third
report endpoint, fixed-country fallback or env change is introduced. Only the
batch list accepts pagination (default 1/10, size <=100, safe integer offset).

### Period Cards

| Card | Meaning |
| --- | --- |
| Planned | Cutoff-eligible bundles in batches created in the period, including adjustment result batches |
| Scanned In | Distinct cutoff-eligible bundle IDs with a qualifying normal IN in the period, including older batches |
| Not Scanned | max(Planned - Scanned In, 0), a period shortfall, not physical backlog |
| Percentage Scanned | Scanned In / Planned * 100 rounded to two decimals, uncapped; null whenever Planned=0 |

P4/S6 gives N0/150%. P0/S3 gives N0/null; a completely empty period gives
P0/S0/N0/null. Recompute distinct bundles for the whole range, never add daily
cards. Cards do not depend on table pagination or share an atomic read snapshot.

Batch creation is the planning event for all its bundles, including when header
creation and bundle insertion cross reporting midnight within the same creation
transaction. Bundle insertion timestamps do not split Planned or the batch row's
denominator across days. Scan, undo and invalidation retain their own event cutoffs.

### Batch Rows

A row is selected when its batch was created OR has a qualifying IN in the period.
Creation retains empty/all-invalid batches. Undo-only and source-invalidation-only
days do not select the source batch; result creation can select the result batch.
Each batch appears once, ordered createdAt DESC then id DESC.

Progress is cumulative through cutoff, independent of period start. Bundles and
their original PCS are counted once after deduplicating ledger activities. Last
Scan is the latest eligible normal IN WITHIN the period, or null, not the last
all-history scan. Original totals are retained, with valid/invalid bundle/PCS
counts evaluated at cutoff. Product/item display metadata is current persisted
data, retaining soft-deleted references, not an immutable identity audit.

Adjustment source events before cutoff exclude consumed bundles. Undo entries
before cutoff exclude their original scan; later events do not rewrite earlier
reports. An event at the exclusive end belongs to the next day. No current-status
or updatedAt heuristic is used to invent historical invalidation time.

Current INVALID bundles without dated source evidence fail closed with existing
500 handling in affected summary populations or selected table pages. A page
without such a row does not prove coverage elsewhere. Missing legacy history is
a release gate requiring an explicit policy, not a zero response or a guessed
date. Verify actual event coverage before accepting historical accuracy.

## Query And Side-Effect Boundaries

| Read | Data SELECT budget, excluding existing auth/RBAC/config reads |
| --- | --- |
| QR list | Page/count, then one aggregate bounded to page IDs; two on an empty page |
| QR detail | Existing lookup/404, then one aggregate for both directions |
| Report summary | One statement with independent creation and distinct-scan aggregates |
| Report list | Shared candidate UNION page/count, then page-only display/bundle aggregation; two on an empty page |

The candidate creation branch covers all batches created in the period. Its scan
branch adds only batches created before the period; UNION still deduplicates
repeated scans. Missing invalidation evidence remains checked during page enrichment.

QR status predicates are added only when requested. Scan joins are collapsed to
bundle flags before summing PCS; never paginate a bundle/movement fan-out or run
one enrichment query per row. Inputs are validated and bound; QR literal SQL uses
only fixed internal expressions/constants, never interpolated request values.

Reads do not mutate stock, bundles, ledger, outboxes or export jobs. Auth/rate
limiting/permission caches can still write Redis. No new tables, snapshots,
indexes, worker or response cache are included. Existing indexes are a starting
point, not proof of adequate plans. Live page/count/enrichment may differ under
concurrent changes; no long lock or frozen transaction snapshot is promised.

## Verification Boundary

Unit tests cover formulas/status mapping, validation, permission boundaries,
controller wiring, numeric safety and query budgets. Integration tests use real
SQL but mocked external services; shared [read fixtures](../../tests/fixtures/inventoryRead.ts)
avoid writer/queue workflows, create stable masters once and clean only owned
mutable IDs. These are not worker/BC end-to-end or true writer concurrency tests.

Commands, target safety checks and evidence status belong to the LOCAL checklist.
Do not label authored tests or static syntax inspection as passed runtime tests.

## FE Integration And Maintenance

The FE B2-B6 source/documentation handoff was accepted on 2026-10-23 after static
review of BE DTOs/mappers, OpenAPI, generated SDK and actual FE consumers. No
contract mismatch requiring application changes was found in this scoped review.
This accepts source alignment, not detailed browser QA or release readiness.

| Surface | Confirmed integration |
| --- | --- |
| Production Planning | Existing qr-generator routes and permissions; optional enum filter; list stockIn/detail stockIn+stockOut; valid denominator and separate invalid/original totals; no per-row reads |
| Scan History | Existing history/All-Own contract; generated numeric piecesCount and item.name; today/today in browser timezone; no tabs; UTC formatting in request timezone |
| Stock Report | Generated two-GET contract; today/today in config timezone; summary has no pagination, list does; nullable percentage/Last Scan; original/valid/invalid bundle+PCS fields map directly |
| Auth/failure | Dedicated report permission; account/access-scoped report queries; independent config/summary/list errors; denial hides data during recovery; detailed browser cases remain NOT RUN |
| Mutation refresh | Create refreshes QR list/report prefixes; stock/adjustment retain provider-wide invalidation; real undo explicitly refreshes report/QR keys; debug isolates feature reads and never writes or invalidates live data |

In the separate FE repository, start at `docs/README.md`, then
`docs/features/stock_movement/{production-planning,stock-report,scan-report,undo}.md`.
Browser cases/results live in
`docs/testing/stock_movement/production-planning-stock-report-browser-test.md`
and `scan-report-browser-test.md`. Do not create sibling-worktree links or copy
their QA steps here. Stock Report/Scan History debug presentation is not live
BE verification; Production Planning has no debug mode.

Retained decisions: KISS/page-bounded reads; no new schema/index/snapshot/cache/
worker; no writer, BC, creation or print changes. Yard/Lane, mobile and User Guide
remain excluded. Preserve generated SDK files; source Swagger changes precede
owner-run generation. `consoles/ApiDocsGen.js` uses `components['@schemas']` for
explicit schemas, not sample-data inference via `components.schemas`.

Owner-approved deferrals remain: QR malformed pageSize recovery/reset, Stock
Report latched-403 recovery after malformed-URL navigation, and Scan History
active-session permission revocation/cache freshness. Do not silently reopen them
or promise immediate revocation. Normal validation/permission enforcement is not
waived by these deferrals.

Current gaps/next action: execute the existing browser checklist variants when
separately authorized and supplied safe data; coordinate developer-owned permission
changes rather than asking QA to edit roles. Assess representative-volume plans
before accepting production performance; obtain approval before any index/rewrite.
Build/tests/Swagger (and FE typecheck/general manual testing) are owner-reported
PASS; the 23 LOCAL BE groups and small-data SQL/EXPLAIN are testing-thread
agent-executed PASS, recorded in the LOCAL checklist. Final rerun test totals were
not supplied. No new command rerun is required for documentation-only finalization.

## Supporting Planning Reads

Real Create/Edit select SOs using the paginated candidate endpoint with NORMAL
or URGENT date partitions; its agreed contract is in the checkpoint and exact
fields/types in source/Swagger. It is separate from the generic SO dropdown.
Edit current.salesOrders adds current dates/customer code from existing joins.
Measured data-query budgets are 3 SELECTs for nonempty candidates, 2 for empty
results, and 5 for Edit; ordinary EXPLAIN is not production-scale performance evidence.

Existing dropdown SO contexts remain internal-only: real context is confirmed-only,
prototype context permits any status, and omission preserves generic behavior.
Retiring the FE demo does not remove the BE compatibility context. Planning lines
retain ordered/planned/remaining and nullable master/SO snapshot metadata; no-context
responses retain their existing shape. Without SO/Extra product queries forward
thickness, diameter and available-length filters before the bounded limit.
Missing saved width/weight is not refreshed from current master. A 50-line read
covers the ordinary SO write bound, not proof of complete imported/legacy data.

Sources: [dropdown schema](../../src/schemas/DropdownSchema.ts),
[SO headers](../../src/usecases/dropdown/ListOrdersDropdownUseCase.ts),
[SO lines](../../src/usecases/dropdown/ListOrderItemsDropdownUseCase.ts),
[products](../../src/usecases/dropdown/ListProductMastersDropdownUseCase.ts),
[candidate read](../../src/usecases/productionPlanning/ListPlanningSalesOrderCandidatesUseCase.ts)
and [OpenAPI](../../public/api-docs.json). Use source/Swagger for exact fields,
nullability, validation and error contracts; do not copy stale prototype payloads.
