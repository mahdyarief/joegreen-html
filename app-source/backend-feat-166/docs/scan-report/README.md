# Scan Report: Scan History Per User

## Context At A Glance

- Purpose: show who recorded stock-in/out bundle activities during a local-date period. This is an operational precast-panel report, not retail ordering, device scan telemetry or an immutable identity audit.
- Source supports per-user history, All/Own scope, eligible operator options, local-date filters, activity pagination and snapshot quantity. Period batch reporting is a separate [Stock Report](../production-planning/README.md), not a Scan History tab. PL-300 scoped LOCAL checks passed; detailed browser QA remains separate.
- BE owns membership, authorization, validation, SQL and HTTP contract. FE owns navigation, rendering, URL state, cache identity and browser recovery. No new DB schema/index, worker or runtime dependency is introduced.
- Exact field descriptions/types/nullability/enums/examples remain in controller Swagger and generated [OpenAPI](../../public/api-docs.json). This guide records durable integration rules, not a duplicate OpenAPI schema or implementation log.
- Live steps, actual/source-reconstructed SQL provenance, retained fixture IDs and results belong to [LOCAL testing evidence](../smoke-test/scan-history-local-live-testing.md). Do not copy credentials or fixture manifests into feature guides.

## Read By Task

| Change or investigation | Read next |
| --- | --- |
| Actor visibility or permission issue | Permission And Scope; access helper and permission registry below |
| Missing/extra activities, count or ordering | Historical Membership and Query Strategy; history use case |
| Dropdown eligibility/search/selected label | Operator Options; dropdown use case; FE maintenance guide |
| Local-day boundary or invalid filter | Request Contract; date schema and TimeHelper |
| API/SDK change | Controllers and OpenAPI first; owner-generated SDK in the FE repository |
| LOCAL fixtures, acceptance or performance | Verification And Limits; follow the evidence link only when needed |

## File Map

| Concern | Source |
| --- | --- |
| History HTTP/Swagger | [ScanReportController](../../src/controllers/api/ScanReportController.ts), [router](../../src/routes/v1/ScanReportRouter.ts) and [route registration](../../src/routes/v1/index.ts) |
| Dropdown HTTP/Swagger/guard | Scan Report method in [DropdownController](../../src/controllers/api/DropdownController.ts) and [DropdownRouter](../../src/routes/v1/DropdownRouter.ts) |
| Scope enforcement | [ScanReportAccessHelper](../../src/usecases/scanReport/helpers/ScanReportAccessHelper.ts); [existing role-permission cache](../../src/helpers/PermissionCheckHelper.ts) |
| Activity reads/mapping | [ListScanHistoryUseCase](../../src/usecases/scanReport/ListScanHistoryUseCase.ts) |
| Eligible operator reads | [ListScanReportUsersDropdownUseCase](../../src/usecases/dropdown/ListScanReportUsersDropdownUseCase.ts); [existing page-size resolver](../../src/usecases/dropdown/helpers/DropdownPageSizeHelper.ts) |
| Validation | [ScanReportSchema](../../src/schemas/ScanReportSchema.ts), Scan Report section of [DropdownSchema](../../src/schemas/DropdownSchema.ts), calendar-month helper in [CommonSchema](../../src/schemas/CommonSchema.ts) |
| Contract types/constants | [ScanReport types](../../src/types/ScanReport.ts), SCAN_REPORT in [AppConstants](../../src/constants/AppConstants.ts), [TimeHelper](../../src/helpers/TimeHelper.ts) |
| Permission identity/dependencies | [Inventory registry](../../src/constants/permissions/inventory.ts); [stable code-derived IDs](../../src/constants/permissions/types.ts) |
| Ledger/display tables | [StockMovement](../../src/models/StockMovementModel.ts), [StockMovementBundle](../../src/models/StockMovementBundleModel.ts), [QrBundle](../../src/models/QrBundleModel.ts), [QrBatch](../../src/models/QrBatchModel.ts), [Item](../../src/models/ItemModel.ts), [ProductMaster](../../src/models/ProductMasterModel.ts), [Account](../../src/models/AccountModel.ts), [Role](../../src/models/RoleModel.ts) |
| Unit/controller tests | [Use-case/contract tests](../../tests/unit/usecases/scanReport/), [controller/route registration tests](../../tests/unit/controllers/scanReportController.test.ts) |
| Real SQL integration tests | [Feature suite](../../tests/integration/usecases/scanReport/scanReport.test.ts) |

English/Indonesian validation messages use the existing locale files. Controllers pass trusted `res.locals.userActive` separately from untrusted query filters; controllers do not query models.

## Permission And Scope

Both feature permissions have INTERNAL audience. Catalog path is **Inventory -> Scan History**, two levels, alongside Stock Management. Catalog grouping is not a new sidebar entry. IDs derive from permission codes, not display paths. The display rename preserves the existing `inventory.scan_report.*` codes and All/Own dependencies.

| Code | Capability |
| --- | --- |
| `inventory.scan_report.read_all` | History for all actors or a selected historical actor; user-option endpoint |
| `inventory.scan_report.read_own` | History restricted to the authenticated account; no user-option endpoint |

Dependency closure: **Read All -> Read Own -> inventory.item.read**. This grants entry through Stock Management, not Stock In/Out, general stock-movement history, Undo, QR detail or a future batch implementation. All takes precedence when both are assigned.

- History route accepts either permission. Dropdown route requires Read All.
- The access helper independently resolves persisted role permissions through the existing cache; middleware RBAC bypass never implies Read All.
- All without userId reads all actors; a selected UUID filters that actor, even if no longer eligible for today's dropdown.
- Own without userId or with its own UUID uses the trusted account ID. A foreign UUID is 403; UUID casing does not create a different identity.
- Neither feature permission fails closed with 403. Unauthenticated access follows existing AuthMiddleware behavior and returns 401.
- FE permission visibility is not server authorization. Existing login stores FE permissions; re-login after ordinary role assignment changes. Do not promise immediate revocation after direct DB edits or cached sessions: see deferred verification below.

Owner runs existing permission sync only against an approved target and assigns roles manually. Sync reconciles the whole catalog, not just this feature; no global sync or shared-role edit is a routine testing prerequisite.

## Historical Membership

- One row is one persisted Stock Movement Bundle detail activity. IN -> OUT -> IN on one bundle yields three rows; multiple bundles under one movement paginate individually.
- Quantity is the activity's persisted `StockMovementBundle.piecesCount` PCS snapshot, not header qty or current bundle piecesCount. Repeated scans retain their own snapshot after undo or invalidation. Missing or invalid snapshot quantities fail closed; no fallback to current stock.
- Include normal `refType=BATCH` Stock In and manual Stock Out with `UndoOfStockMovementId IS NULL`. Exclude compensation, REPACKING/adjustment references and legacy ORDER_ITEM/MANUAL references.
- Original scans remain ordinary rows after undo; there is no undone marker, compensation detail, undo action or BC field. A normal BATCH scan of an adjustment-produced bundle remains a normal scan.
- Use movement `createdAt`, not device scan time or detail time. Stable order is movement.createdAt DESC, movement.id DESC, detail.id DESC; activityId is row identity.
- Do not filter by present bundle status, actor status, actor's current scan/report permissions or paranoid display scopes.
- Current persisted account name, role name and product name are returned, not historical snapshots. Raw display joins retain soft-deleted account/role/Product Master rows. Actor/role are LEFT JOINs; unrecorded actor is null and unavailable roleName is null.
- Required bundle/batch/item/product references rely on existing FKs. Missing required enrichment fails rather than silently dropping counted rows. Numeric IDs/counts must be safe JSON integers; invalid persisted values fail rather than round silently.

## Operator Options

GET `/v1/dropdown/scan-report-users` is for Read All callers. Options are active, non-soft-deleted accounts with a non-soft-deleted INTERNAL role assigned **Stock In OR Stock Out**:

- `inventory.stock_movement.stock_in`
- `inventory.stock_movement.stock_out` (also guards the manual Stock Out endpoint)

Either operation permission is sufficient. Operators need no report access; report-only users are not eligible. EXISTS prevents duplication when both operation permissions are assigned. Return only `{ id, fullName }`, ordered fullName ASC then id ASC; FE supplies All Users without a sentinel UUID.

Search is trimmed literal contains, max 150 characters; blank becomes omitted. Escape `!`, `%` and `_` with the explicit `!` LIKE escape character. Optional exact userId lookup applies the same eligibility and optional search together; unknown/ineligible UUID returns `[]`, not an unauthorized fallback or 404. If a saved actor becomes ineligible, FE preserves its history filter and uses Selected user rather than switching to All Users.

## Request Contract

Both endpoints are GETs with no body. Existing Zod object behavior strips unknown query fields. Swagger tags are ScanReport for history and Dropdown for options.

### History

GET `/v1/scan-reports/history`:

| Query | Rule |
| --- | --- |
| dateFrom/dateTo | Required real YYYY-MM-DD dates, 1001-01-01..9998-12-31; end on/after start; at most three calendar months with month-end clamping |
| timezone | Optional trimmed runtime-supported named timezone, 1..100 characters; reject numeric offsets; omitted uses APP_TZ, Asia/Singapore by default |
| userId | Optional UUID; scope rules above apply |
| page | Coerced safe positive integer, default1; computed offset must also be a safe integer |
| pageSize | Coerced integer1..100, default10 |

FE defaults the date range to its local today; BE requires both dates and does not silently substitute a different day. Resolve start midnight and midnight after dateTo independently in the requested timezone; query UTC half-open `[start, end)`. Do not assume every day lasts 24 hours or UTC-convert date-only strings. Response timestamps are UTC ISO, formatted by FE in the same requested timezone.

Success envelope: `{ message, data: { count, records, page, pageSize, pageNum } }`. Records contain activityId, movementId, createdAt, IN/OUT movementType, piecesCount, nullable user `{ id, fullName, roleName }`, bundle `{ id, bundleCode }`, batch `{ id, batchCode }` and item `{ id, itemCode, name }`. Required/nullability details live in OpenAPI. No raw model associations, account secrets, undo or outbox payloads are exposed.

Count is matching detail activities across all pages. Empty/out-of-range page returns records `[]` with actual total and requested page. pageNum is ceiling(count/pageSize), zero for count0. Unknown well-formed actor UUID is empty for All; malformed query is 422.

### Options And Errors

Options accept search, optional UUID userId and positive pageSize bounded by existing DROPDOWN_MAX_PAGE_SIZE. Omitted size uses DROPDOWN_DEFAULT_PAGE_SIZE; both default100. Success is `{ message, data: [{ id, fullName }] }`.

Standard errors: 401 auth, 403 feature/scope denial, 422 invalid filters, 500 internal error through existing handlers. Keep descriptions, type/nullability, examples and applicable enums/formats/bounds current in Swagger; generators are owner-run, never hand-edit generated files.

## Query Strategy And Side Effects

Nonempty history uses three report SELECTs, excluding existing auth/RBAC lookups:

1. Select minimal detail IDs and movement ID/time/type with shared population/scope/date predicates and LIMIT/OFFSET.
2. Count details with the identical predicates and minimal movement/detail join, not display joins.
3. Enrich only selected activity IDs through PK/FK display joins, including detail piecesCount; restore the first query's order in application mapping.

Skip enrichment on an empty page (two report SELECTs). Dropdown uses one SELECT. No N+1, full-period materialization, new response cache or long snapshot transaction. Page/count are live reads and may differ during concurrent inserts; exact frozen snapshots are not promised.

Report/dropdown use cases do not write stock, bundles, movements or BC outboxes. Auth/login/rate limiting and role-permission caches can write Redis. Fixture preparation and real scan flows have separate side effects and must follow the live checklist; do not infer read-only safety for Stock In/Out/Undo or QR generation.

## FE Ownership And Integration

The separate FE repository owns `docs/features/stock_movement/scan-report.md` and `docs/testing/stock_movement/scan-report-browser-test.md`. Use repo-relative paths within each repository. Canonical cross-repository GitLab URL/ref is not confirmed; do not create sibling-worktree links or guess remote URLs.

FE entry is Stock Management -> Scan History, keeping the existing scan-report URL. The tabs/Coming Soon band is removed; Stock Report has a separate entry and permission. Own hides options and omits userId; BE still enforces scope. Browser timezone, safe URL filters, selected-actor fallback and account/scope-partitioned React Query keys belong to FE. Errors hide stale results; 403 stays latched through Retry until all active queries revalidate successfully. Quantity uses the generated piecesCount field, not a separate bundle lookup.

FE sends date-only strings, not Date objects, and consumes the generated ScanReportApi/DropdownApi types. Generated comments can lag after a description-only BE change: current BE OpenAPI is authoritative. The FE guide tracks the observed eligibility-comment drift; do not hand-edit generated SDK files or require regeneration solely for this documentation review.

## Verification And Limits

Earlier Scan History results belong to [LOCAL evidence](../smoke-test/scan-history-local-live-testing.md). Current PL-300 quantity/stock/undo checks, actual SQL capture and retained fixtures belong to the [PL-300 LOCAL checklist](../smoke-test/production-planning-stock-report-local-testing.md); do not use this summary as a replacement for individual case results.

The PL-300 activity-quantity extension has owner-reported passing automated
coverage and testing-thread agent-executed scoped LOCAL API/DB checks. Main/BE
accepted FE source alignment on 2026-10-23, not detailed browser acceptance.

| Evidence | Status and boundary |
| --- | --- |
| BE automated tests/build/Swagger; FE typecheck/build/walkthrough | Owner-reported PASS, not agent-executed extended browser QA |
| Listed LOCAL critical/high API/DB variants and ordinary EXPLAIN | Executed by the testing thread; exact variants and actual versus source-reconstructed SQL are recorded in the evidence document |
| Active-session permission revocation/cache freshness; realistic-volume performance | Owner-approved DEFERRED / NOT TESTED; no immediate-revocation or production-scale claim |
| Extended browser QA | NOT RUN beyond the explicit owner-reported walkthrough; see the separate FE checklist |

Existing actor and page-bounded keys were useful on tiny LOCAL data, but All Users still has broad filtering and some queries temporary/filesort. Evaluate representative cardinalities/plans before proposing indexes. Runtime build identity was owner-confirmed; dummy persistence proved observed API/DB linkage, not independent process-cwd identity. Synthetic historical fixtures alone do not prove real Undo; PL-300 W01/W02 separately exercised real non-BC stock/undo. Worker/BC/export, concurrency and production-volume claims remain excluded.

Retain task fixture IDs in the evidence document for FE. Never remove another task's data or clean retained rows without owner agreement.

## Maintenance Commands

Owner only, when a code/contract change actually requires verification:

```powershell
rtk yarn test:unit tests/unit/usecases/scanReport tests/unit/controllers/scanReportController.test.ts
rtk yarn type-check
rtk yarn build
rtk yarn api:docs:gen
```

Integration writes fixtures and existing setup runs sequelize.sync: first verify a dedicated LOCAL test DB, not a remote target or live application schema. Existing env loading does not override inherited process variables; test DB is DB_NAME plus `_test`. Never run database-reset/test:setup as a routine feature check.

```powershell
rtk yarn test:integration tests/integration/usecases/scanReport/scanReport.test.ts
```

SDK workflow: the FE owner uses existing typescript-axios generator settings against this BE revision's generated `public/api-docs.json`, preferably explicit local-file input. PL-300 quantity was frozen/generated before read implementation; A3/A6 requires no new generation. The focused PL-300 command set and safety preflight are in the [LOCAL checklist](../smoke-test/production-planning-stock-report-local-testing.md#owner-command-checkpoint). Servers, builds, automated tests, migrations and generators remain owner-run. Agent live API/DB/browser checks require explicit authorization and verified LOCAL targets.
