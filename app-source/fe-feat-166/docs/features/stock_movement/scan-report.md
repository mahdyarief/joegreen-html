# Scan History Per User

## Context At A Glance

- Purpose: let JoeGreen's internal users inspect who recorded stock-in/out bundle activities in a local-date period. This is an operational precast-panel report, not retail order or device-scan analytics.
- Entry: Stock Management > Scan History; route `/inventories/stock-management/scan-report` is unchanged.
- Implemented: Scan History (per User), All/Own access, date/user filters and server-paged activities. One returned row is one bundle activity, not one unique bundle or movement header.
- This page has no tabs or Batch/Coming Soon option. Stock Report is a separate feature, not a view inside Scan History. No export, charts, Yard/Lane, undo action or BC workflow belongs here.
- Ownership: FE renders and validates input; BE decides historical membership, actor authorization and option eligibility. QA owns detailed browser execution; developer owns commands and minimal quick checks.

This is durable, source-grounded context for a developer or AI continuing without the original conversation. It is not an implementation log, execution authorization or release sign-off. Read the relevant sections/files, not the entire repository.

## Read By Task

| Task | Read next |
| --- | --- |
| UI, wording or responsive changes | Rendering And Failure Rules, then the affected route/filter/list/style in File Map |
| Date, user search, reload or pagination bugs | Filters And Identity, then `hooks/useScanHistory.ts` and the relevant filter/list component |
| Permissions, stale data or Retry after 403 | Access And Navigation, Rendering And Failure Rules and Decision Rationale; inspect route/hook/query code together |
| Endpoint/schema/business rule change | FE Request Surface and BE References; verify the actual BE contract before regenerating SDK or changing FE |
| Browser verification or acceptance status | Relevant cases and Result Log in the linked browser QA checklist; Developer Quick Checks below are a separate subset |

- QA browser steps/results belong to the [browser-only checklist](../../testing/stock_movement/scan-report-browser-test.md). Developer commands and minimal smoke checks are separate below.
- Developer enables `VITE_SCAN_HISTORY_DEBUG_ENABLED=true` in the active Vite environment before starting FE. The exposed Debug switch starts OFF and supplies long-text fixtures only, with no scenario dropdown. Route-local `debug/scan-history-debug.ts` and `debug/debug-controls.tsx` keep fixtures separate from rendering. Debug uses isolated history keys, disables user lookup/filter and makes no real feature reads or writes. Turn it OFF for real All/Own/filter tests; it does not certify BE behavior. No new test framework is added.

## File Map

Route directory: [Scan History](../../../app/routes/_dashboard.inventories.stock-management.scan-report/).

| File | Responsibility |
| --- | --- |
| [Page route](../../../app/routes/_dashboard.inventories.stock-management.scan-report/route.tsx) | Any(All, Own) guard, single Scan History view, latched permission denial and recovery |
| [State and queries](../../../app/routes/_dashboard.inventories.stock-management.scan-report/hooks/useScanHistory.ts) | URL state, timezone/default dates, validation, scoped queries, user search/lookup, pagination and timestamp formatting |
| [Filters](../../../app/routes/_dashboard.inventories.stock-management.scan-report/scan-history-filter.tsx) | Themed User Select and Date Range, validation, dropdown failure/retry |
| [Activity table](../../../app/routes/_dashboard.inventories.stock-management.scan-report/scan-history-list.tsx) | Typed table, total, pagination, loading/error/empty/out-of-range states |
| [Scoped styles](../../../app/routes/_dashboard.inventories.stock-management.scan-report/scan-report.module.css) | Scoped section padding, calendar popup and pagination |
| [Stock Management entry](../../../app/routes/_dashboard.inventories.stock-management._index/route.tsx) | Independently guarded Scan History entry beside Create |
| [Query factory](../../../app/queries/scan-reports.ts), [query registry](../../../app/queries/index.ts) | Generated-SDK calls, query identity and cancellation |
| [API client](../../../app/api/client.ts), [permissions](../../../app/lib/permission.tsx) | Shared ScanReportApi registration and permission constants |
| [PageTitle](../../../app/components/page-title.tsx) | Existing title/back action; optional backLabel tooltip/accessibility |
| [ScanReport SDK](../../../app/sdk/api/scan-report-api.ts), [Dropdown SDK](../../../app/sdk/api/dropdown-api.ts), [models](../../../app/sdk/model/) | Generated request/response contracts; never hand-edit |

## Access And Navigation

| Permission                       | FE behavior                                                                              |
| -------------------------------- | ---------------------------------------------------------------------------------------- |
| `inventory.item.read`            | Existing Stock Management entry page                                                     |
| `inventory.scan_report.read_all` | Scan History entry/route; All Users or selected actor; User dropdown |
| `inventory.scan_report.read_own` | Scan History entry/route; own history only; no User dropdown |

All takes precedence. Neither report permission means no entry button and direct-route rejection through the existing `/403` guard. Create remains independently controlled by Stock In/Out permissions. No sidebar entry is added.

The BE registry dependency is All -> Own -> Item Read. Permission catalog grouping is Inventory -> Scan History; FE authorization still uses the existing scan_report codes, not the catalog path. Existing assignments and catalog sync are BE/owner responsibilities. FE login stores permissions; re-login after assignments change.

The page uses PageTitle with Back to Stock Management. Both access scopes see the single Scan History view with no Segmented control or Batch placeholder. All retains the User dropdown; Own remains self-only.

## Filters And Identity

- Capture browser IANA timezone once per mount. Use it for today's default, requests, history cache identity and UTC timestamp rendering. Reload after a device timezone change.
- Date Range defaults to today/today; clearing restores that captured today. Keep request dates as YYYY-MM-DD, never UTC-convert date-only strings.
- Validate actual calendar dates within 1001-01-01..9998-12-31, ordered start/end and at most three calendar months with month-end clamping. Invalid dates suppress history requests and results.
- URL parameters are dateFrom, dateTo, optional userId, page and pageSize. Defaults are page 1/pageSize 10; validate safe positive pagination, pageSize <=100 and safe offset arithmetic. Filter changes reset page; size changes reset page; updates prevent scroll reset.
- All Users is a UI-only empty option, not an API sentinel UUID. Own ignores URL-supplied userId and never enables user-option queries. The BE still enforces Own independently.
- Valid actor UUIDs normalize to lowercase for API requests, cache keys, option values and comparisons. Subsequent URL updates retain that canonical ID; malformed IDs remain invalid rather than silently switching to All Users.
- User names use a 400 ms debounced server search, maximum 150 characters, with bounded options. An exact selected-user lookup uses the same dropdown endpoint without search. If a saved actor is no longer eligible, preserve the history filter with Selected user, never broaden it.
- Current BE dropdown eligibility is active/nondeleted accounts with a nondeleted INTERNAL role having Stock In OR Stock Out permission. The caller still needs Read All. FE consumes returned options; report access alone does not qualify an option. Historical actor visibility is intentionally broader than dropdown eligibility.

## FE Request Surface

| Generated client                                  | FE request/use                                                                                                           |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `apiClient.scanReport.v1ScanReportsHistoryGet`    | GET `/v1/scan-reports/history`; dates, browser timezone, optional All actor, page/size; consume records/count/pagination |
| `apiClient.dropdown.v1DropdownScanReportUsersGet` | GET `/v1/dropdown/scan-report-users`; name search/pageSize or exact userId; names-only options                           |

Both are GETs with no body. No account/scope authorization claim is sent from query-key metadata. The controller/use case obtains trusted identity separately. Full field schemas, nullability, errors and enums remain in BE OpenAPI and the generated SDK, not duplicated here.

## Rendering And Failure Rules

- One row represents a returned bundle activity; activityId is row identity. Preserve BE order; do not deduplicate by bundle or sort only the current page.
- Columns: TIME, USER, BUNDLE QR, BATCH, QUANTITY, ACTIVITY. Time is DD MMM YYYY HH:mm in the captured timezone. USER shows current name and role, with Unknown user/null actor and -/null role. BUNDLE QR shows bundle code with item.name below, truncated with a full-name tooltip. QUANTITY uses top-level piecesCount (movement-detail snapshot), formatted in pcs; zero remains zero and missing data is a dash, never current bundle quantity or a fabricated zero.
- Stock In is green, Stock Out red. Batch/bundle are plain text. No Yard/Lane, undo marker/action, BC status, export, charts or links requiring extra detail permissions.
- Total scan activities uses response count, not records.length or unique bundle count. Show Scan activity with selected/current actor name and Newest first.
- Initial load uses a spinner. Same-filter pagination can retain only a previous successful result under an overlay; other accounts/scopes/actors/dates/page sizes cannot supply placeholder rows. Normal query cache for the same identity may refetch in the background.
- API failure hides rows and total; never fabricate zero/empty success. Retry is explicit. Successful count 0 uses the agreed empty wording; beyond-last pages retain the actual count and offer Go to first page.
- A 403 from an active query hides filters/results and latches denial per account/scope. Retry refetches all active queries. Content remains hidden until every recovery request returns a real success; a failed request retains denial. Old-context completion must not clear a different context's denial. Missing local permission uses the existing route guard.
- History cache keys contain account ID, All/Own scope, dates, timezone, actor and pagination. Dropdown keys contain account ID, scope and its filters. Preserve these because logout does not globally clear the existing query cache. SDK calls forward AbortSignal.
- Keep existing DM Sans/theme typography and Ant components. Labels/codes wrap; table scrolls horizontally; calendar/pagination changes are scoped, not global theme overrides.

## Maintenance Boundaries

### Developer Quick Checks

Owner/developer only, once at the source checkpoint from the FE repository root; not QA prerequisites to run repeatedly:

```powershell
rtk yarn typecheck
rtk yarn build
```

Supply running BE/FE servers using the existing environment workflow. No generator or build rerun is required for documentation-only changes. Record command/quick-check results separately in the QA document's Result Log; they do not mark extended browser cases complete.

1. As Read All, open Stock Management > Scan History; verify no tabs, filters, a successful history request, product name/quantity and response-aligned rows/count (or genuine empty response), with no Console errors.
2. Login as Own; confirm no User dropdown/options request, omitted userId and own-only membership using a known test record. Empty data alone does not certify actor isolation.
3. Change date/actor, clear dates and inspect a narrow viewport. Defaults/requests update correctly and controls remain usable. Detailed boundaries, permission loss/recovery and error presentation remain QA-owned.

These are a minimal developer smoke set, not proof of backend authorization, historical filtering, query performance or complete browser acceptance.

### Change Boundaries

- Change contract in BE first, regenerate the SDK using the agreed owner workflow, then adapt FE. UI/docs-only changes do not require generation.
- Keep FE UI/permission/cache decisions here, execution steps/evidence in the QA document, and BE rules/SQL/EXPLAIN in BE references. Do not duplicate temporary plan history or a second endpoint schema.
- No DB migration, index, worker or runtime dependency is added by this FE feature. Query-plan evidence and server-side business/auth testing remain BE-owned.

## Decision Rationale

| Decision to preserve | Why it matters |
| --- | --- |
| Partition cache by account and All/Own scope | Existing logout does not clear query memory. A shared history/options key could reuse another account's or capability's data. |
| Latch 403 denial throughout recovery | React Query can clear an initial query error as Retry starts. Checking only isError could reveal cached history before renewed authorization. |
| Preserve an unavailable selected actor | Historical actors may no longer qualify for today's dropdown. Resetting them to All Users would silently broaden the user's requested report. |
| Canonicalize valid UUIDs before query identity and option matching | UUID letter case must not split one identity into different cache keys or lose its display name. Invalid IDs must still fail validation. |
| Use one captured timezone for dates, request and display | Mixing SG defaults, device-local dates and UTC conversion can select/display different business days. Calendar strings must remain dates, not instants. |
| Read count/order from BE; do not derive from current-page rows | A bundle can have repeated activities and one movement can contain multiple bundles. FE deduplication or local counting would change the report's meaning. |

## BE References

Locate the BE repository/revision selected for the task; paths below are relative to that repository's root, not a machine-specific checkout or worktree name. Do not infer the running server's revision from its port or folder name.

BE is a separate repository: these are source identifiers, not relative links into a sibling checkout. Add cross-repository links only after the canonical GitLab project URL and target ref are confirmed; never publish local drive/worktree links or guess GitLab routes.

| Concern | BE source/reference |
| --- | --- |
| Canonical rules, contract invariants and maintenance map | `docs/scan-report/README.md` |
| Full HTTP contract | `src/controllers/api/ScanReportController.ts`, scan-report section of `src/controllers/api/DropdownController.ts`, and owner-generated `public/api-docs.json` |
| Actual actor scope and historical membership | `src/usecases/scanReport/ListScanHistoryUseCase.ts`, `src/usecases/scanReport/helpers/ScanReportAccessHelper.ts` |
| Current eligible user options | `src/usecases/dropdown/ListScanReportUsersDropdownUseCase.ts` |
| Permission identity/dependencies | `src/constants/permissions/inventory.ts` |
| Request validation and date/pagination bounds | `src/schemas/ScanReportSchema.ts`, scan-report section of `src/schemas/DropdownSchema.ts` |
| Current PL-300 API/quantity/stock-undo/fixture/SQL verification | `docs/smoke-test/production-planning-stock-report-local-testing.md` |
| Earlier Scan History-specific verification | `docs/smoke-test/scan-history-local-live-testing.md` |

Start with the BE canonical guide for server rules; use its linked smoke-test evidence only for fixture or verification work. If docs and checked-out source disagree, report the mismatch rather than inventing behavior or silently changing the contract.

The generated DropdownApi JSDoc can still describe the previous report-permission option eligibility; current BE OpenAPI and this guide specify Stock In OR Stock Out. Request/response types and FE calls remain compatible. Do not hand-edit generated code; refresh comments during an owner-run SDK regeneration when otherwise needed.

## Verification Status

- Latest PL-300 build/typecheck and general manual testing are owner-reported PASS on 2026-10-23. Exact case/account/viewport evidence was not supplied; unrun/deferred variants stay in the [QA Result Log](../../testing/stock_movement/scan-report-browser-test.md#result-log-and-handoff), not inferred from source review. Product/role secondary text and activity tags use 14 px to match existing body typography.
- Scoped source/SDK review found no required runtime contract mismatch. Executed LOCAL API/DB and ordinary EXPLAIN evidence belongs to the BE checklist above; no live run is authorized by this guide.
- Active-session revocation/cache freshness and realistic-volume performance remain deferred/not tested. The source-level 403 recovery guard does not prove immediate server revocation; browser results do not establish production query performance.
