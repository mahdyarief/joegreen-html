# Stock Report

## Scope And Entry

- Entry: independently permission-guarded Stock Report button beside Scan History
  in Stock Management. Route: `/inventories/stock-management/stock-report`.
- Requires `inventory.stock_report.read`. Scan History All/Own alone does not grant
  access. The existing route guard rejects direct navigation without permission.
- No sidebar item, Scan History tab, export, worker, Yard/Lane or mobile feature.
  Back returns to Stock Management. Existing API/SDK names remain unchanged.

## Source Map

| File | Responsibility |
| --- | --- |
| `app/routes/_dashboard.inventories.stock-management.stock-report/route.tsx` | Access guard, account-keyed page, config/error/loading presentation |
| Same route: `hooks/use-stock-report.ts` | URL state, date/page updates, latched 403 recovery and UTC timestamp formatting |
| Same route: `stock-report-filter.tsx` | Business-timezone date range, calendar limits, pagination reset |
| Same route: `stock-report-summary.tsx` | Four server-derived summary cards and independent retry |
| Same route: `stock-report-list.tsx` | Server-ordered batch rows, cumulative counters, Last Scan, pagination and independent retry |
| Same route: `stock-report.module.css` | Scoped mobile/calendar/pagination constraints |
| `app/hooks/use-stock-report-queries.ts` | Config readiness, defaults, access/filter query gating |
| `app/queries/stock-reports.ts` | Generated SDK calls, account/access-scoped query identities and cancellation |
| `app/lib/stock-report.ts` | Date, timezone, safe-pagination validation and today/today defaults |
| `app/components/bundle-milestone.tsx` | Shared backend label/counter presentation, including empty and N/A |
| `app/api/client.ts`, `app/lib/permission.tsx` | Generated API registration and permission code |

## Period And Values

- Config uses authenticated GET `/v1/orders/config` through a report-specific,
  account/access-scoped query. Reuse its validated timezone with five-minute stale
  time; no config request keyed by pagination. This existing endpoint includes
  delivery-config overhead; no third report endpoint or order-query refactor.
- Do not request report data or invent defaults before config succeeds. Missing,
  unsupported or failed timezone config shows error/retry, never browser/SG fallback.
- Initial/cleared period is today through today, captured in the configured
  business timezone. Dates stay YYYY-MM-DD; URL retains dates/page/pageSize when
  changed. Validate real dates, bounds 1001..9998, inclusive ordered range and at
  most three calendar months with month-end clamp. Page/size and offset must be
  safe integers, with pageSize 1..100. Date/size changes reset the page.
- Summary renders BE planned/scanned/not-scanned/percentage values for the period,
  not current-page aggregation or same-batch backlog. Values above 100% are not
  capped; null percentage is a dash, zero is zero. Cards use bundles, not PCS.
- Rows show original totals plus cumulative eligible Stock In bundle/PCS counters
  through cutoff. Invalid counts are separate; denominators are valid counts.
  Empty is Not Started 0/0; nonempty all-invalid is N/A. Never derive progress from
  current physical stock or calculate historical validity in FE.
- Last Scan is the BE's eligible IN within the selected period, nullable. Render
  UTC timestamps in the same config timezone as request boundaries, not browser time.
- Batch ID is row identity. Retain BE order/count/pageNum and show beyond-last
  recovery without reducing total. No per-batch API calls or permission-dependent
  detail links. Complete field/business contracts live in BE OpenAPI and SDK.

## Failure And Cache Rules

- Config, summary and batches have distinct failure/retry states. A failed section
  never becomes a zero/empty success; a successful independent section may remain.
- Report keys include account, read capability, dates and timezone. List adds page
  and size; summary explicitly strips them. No placeholder rows cross contexts.
- A 403 from config or an active report query hides filters, cards and rows.
  Denial stays latched throughout Retry until config and both report requests
  succeed. An old URL context cannot clear the current denial; account/access
  changes remount local recovery state. All SDK GET calls forward AbortSignal.
- Preserve provider-wide invalidation for scan/stock-write/adjustment mutations.
  Production Plan creation explicitly invalidates QR list and Stock Report prefixes.
  Successful real undo also invalidates Stock Report; debug undo makes no real
  invalidation calls. No extra POST retries or polling is introduced.

## Table And Debug Presentation

- Columns: Batch ID, Item, Date QR Created, Progress, PCS (Bundles), Invalid,
  Last Scan, Status. Date QR Created uses YYYY-MM-DD in the report timezone.
- Item code is followed by the product name with ellipsis/full-name tooltip.
  Progress shows cumulative bundles/validBundles and pieces/validPieces; the
  progress bar is presentation only. Status uses the BE label. N/A has no bar.
  PCS (Bundles) retains original totals; Invalid displays invalid PCS and bundles.
- Table/secondary text and status labels use the existing 14 px body style;
  summary values retain heading typography. Horizontal scrolling is scoped.
- Developer enables `VITE_STOCK_REPORT_DEBUG_ENABLED=true` in the active Vite
  environment before starting FE. It only exposes controls; debug starts OFF.
  QA toggles Debug and selects Normal, Overscan 150%, Scans without plans, Empty,
  Mixed statuses / invalid, Long text, Loading (5s), Summary error / Retry or
  Table error / Retry. Real Production Planning has a separate env-gated
  [Lane selector preview](production-planning.md#lane-selector-debug-preview);
  it is unrelated to Stock Report debug and does not simulate planning writes.
- Route-local `debug/stock-report-debug.ts` owns typed fixtures and the adapter;
  `debug/debug-controls.tsx` owns controls. Config/summary/batches use isolated
  debug keys, not real report calls. Fixtures use Asia/Singapore and are independent
  of the selected period; this is not a live config fallback or business proof.
  Debug never writes data. Turn it OFF for real integration/cache checks.

## BE Alignment And Verification

BE canonical reference: separate backend repository, `docs/production-planning/README.md`;
HTTP schemas remain in OpenAPI/generated SDK. FE and BE documentation both specify
today/today defaults; date boundaries still use the configured business timezone.

Use the [browser QA checklist](../../testing/stock_movement/production-planning-stock-report-browser-test.md)
for cases/results, including the accepted malformed-URL recovery limitations.

Source/static inspection is not runtime or release acceptance. Latest build,
typecheck and general manual walkthrough are owner-reported PASS on 2026-10-23;
per-case QA/viewport evidence remains NOT RUN. Server history correctness,
query performance and live fixtures remain BE-owned. Developer commands, only
when source changes require them: `rtk npm run typecheck`, `rtk npm run build`.
Documentation-only finalization does not require another run.

BE LOCAL evidence is maintained in
`docs/smoke-test/production-planning-stock-report-local-testing.md` in the backend
repository. Selected API/SQL checks on small LOCAL data do not establish browser
acceptance or production-volume performance. Keep accepted malformed-URL recovery
limitations in the existing QA checklist; use permanent guides for maintenance.
