# Customer Activity

| | |
|---|---|
| Menu path | `/reports/customer-activity` (sidebar group: Reports) |
| Visible to | INTERNAL |
| Permission | `reports.customer_activity.read` (`route.tsx:27-30`) |
| Work package | WP-7 |
| Depends on | WP-0 `components/charts.js` (`bar` horizontal, `line`), `lib/format.js`, `status-badge.js` (ACTIVE / AT_RISK); `api.reports` from `order-trend.md` |
| Size | 623 LOC, complexity Med |
| Status | Implemented; logic/API checks PASS; browser NOT RUN — see [verification](../../testing/wp7-wp8-checks.md) |

Source root: `fe-feat-166/app/routes/_dashboard.reports.customer-activity._index/`.

## Routes
| Hash path | Page file to create | Source | Permission |
|---|---|---|---|
| `/reports/customer-activity` | `js/pages/reports/customer-activity.js` | `route.tsx`, `customer-activity-list-filter.tsx`, `customer-activity-list.tsx`, `partials/total-card.tsx` | `reports.customer_activity.read` |

## Screens

### Page
Title `Customer Activity`, description `Analyze customer activity and identify active vs at-risk customers.` (`route.tsx:15-18`).

### Filter bar (`customer-activity-list-filter.tsx:124-190`)
4 columns (md). Each change sets/deletes param and sets `page=1`.

| Label | Control | Placeholder | Query param | Options | Default |
|---|---|---|---|---|---|
| Customer | searchable select, clearable | `Select Customer` | `customer` | `` `${name} - ${company}` `` | none |
| Product | searchable select, clearable | `Select Product` | `product` | PANEL products, `` `${code} - ${name}` `` | none |
| Order Status | select, clearable | `Select Status` | `status` | `order_created, order_rejected_by_customer, order_sent, order_rejected_by_admin, order_confirmed, order_cancelled, on_delivery, delivered` (`sdk/model/v1-orders-get200-response-data-records-inner.ts:157-166`), label `capitalize(v)` (split `_`, Title Case → "Order Created") | none |
| Date Range | two date inputs | – | `dateRange` | – | today−30 → today |

**Important quirk:** the `customer` param is **only** used by the Monthly Order Trend chart (`customer-activity-list.tsx:141-149`). Summary, top-customers and list ignore it (`:110-139`). The filter-bar Customer select and the select inside the trend card both read/write the same `customer` param, so they stay in sync.

### Summary tiles (`:167-186`)
| Label | Value | Icon |
|---|---|---|
| Total Active Customers | `totalActiveCustomers ?? 0` | `PeopleIcon` → `users` |
| Top Customer by M2 | `topCustomerByM2?.company ?? topCustomerByM2?.name ?? "-"` | `award` |
| Avg Orders/Customer | `Number(avgOrdersPerCustomer ?? 0).toFixed(2)` | `activity` |

### Charts row (`:264-321`)
1. **Card "Top 10 Customer"** — header extra button-group `M2 | Pieces`. Metric is **local state** (`useState("m2")`, `:83`), NOT in the URL, and does not reset page.
   - Chart: `bar` horizontal. Labels `company ?? name ?? "-"`, data `value`. Axis 0 → `Math.max(...values, 1)`; x grid on, y grid off; labels truncated 18 chars + `...`. Height 220 px. Color `#28a745` → `--chart-1`, radius 4, legend hidden.
   - **Datalabels: ON** (global plugin).
2. **Card "Monthly Order Trend"** — header extra: customer select (placeholder `Select Customer`, clearable, width `w-56`, no `size="large"`) writing `customer` param (resets `page=1`).
   - If no `customer`: empty state `Select customer to see trend` (`.empty`, `py-10`) (`:314-318`).
   - Else chart `line`: labels `` dayjs(`${year}-${MM}-01`).format("MMM YY") `` (`:158-162`), single series (name `Series`) data `value`; y 0 → `Math.max(...values, 1)`, step 1; grid `#d9d9d9` → `--border`; color `--chart-1`, straight, markers 4, height 150 (≈220px). **Datalabels: ON**.

### Table "Customer Activity" (`:188-252`, `:323-368`)
Title `Customer Activity`. Scroll x 1100.

| Title | Field | Render | Align |
|---|---|---|---|
| CUSTOMER NAME | `name` | raw | left |
| COMPANY | `company` | raw | left |
| TOTAL ORDERS | `totalOrders` | raw | right |
| TOTAL M2 | `totalM2` | raw | right |
| TOTAL PIECES | `totalPieces` | raw | right |
| LAST ORDER DATE | `lastOrderDate` | `DD MMM YYYY` or `-` | left |
| ACTIVITY STATUS | `activityStatus` | Tag green if `ACTIVE`, orange otherwise; label `capitalize(v)` → `Active` / `At Risk`; `-` if null | left |

Status badge: extend `status-badge.js` MAP with `AT_RISK` (warning style, `--chart-3`) — WP-0 owns that file; if not done, request it in PLAN.md "Requests to foundation". Pagination `page`/`pageSize`, `` `${from}-${to} of ${total}` ``.

### States
Table skeleton while pending; errors → `toast("error", "Unable to Load Report", err.message)`.

## Data (mock API)
Source calls (`:110-149`, `app/queries/reports.ts:62-106`):
- `reports.customerActivitySummary({ dateFrom, dateTo, status, productMasterId })`
- `reports.customerActivityList({ dateFrom, dateTo, page, pageSize, status, productMasterId })` → `{ data: records, total: count }`
- `reports.customerActivityTopCustomers({ dateFrom, dateTo, metric, limit: 10, status, productMasterId })` → array
- `reports.customerActivityTrend({ dateFrom, dateTo, customerId, status, productMasterId })` → array (only rendered when customer set; source fetches anyway)

Add to `js/api/reports.js` (computed from `reportOrders`):
- `customerActivitySummary(f)` → `{ totalActiveCustomers, topCustomerByM2: { id, company, name, totalM2 } | null, avgOrdersPerCustomer }`
- `customerActivityList({ ...f, page, pageSize })` → `{ data: [{ id, company, name, totalOrders, totalM2, totalPieces, lastOrderDate, activityStatus: "ACTIVE"|"AT_RISK" }], meta }`. Rule for mock: `AT_RISK` if last order older than 30 days (backend `atRiskDays` param, SDK `ReportsApiV1ReportsCustomerActivityListGetRequest.atRiskDays`).
- `customerActivityTop({ ...f, metric, limit })` → `[{ id, company, name, value }]`
- `customerActivityTrend({ ...f, customerId })` → `[{ year, month, value }]` (value = order count per month)
Mock needs ≥12 customers (2 pages) with at least 3 AT_RISK → extend `reportCustomers` to 12 (shared with other report pages; still fine for dropdowns).

## Business logic to port
- `capitalize`: source `app/lib/utils.ts:30-37` splits on `_` and Title-Cases each word. fe-html `lib/dom.js:21` `capitalize` does NOT split (`AT_RISK` → `At_risk`), so add a page-local `titleCase = (s) => s.split("_").map(capitalize).join(" ")` (do not edit `lib/dom.js`).
- Month label formatting via `lib/format.js`.
- Charts: `bar(el, { horizontal:true, height:220, … dataLabels:true })`, `line(el, { …, yStep:1, dataLabels:true })`; destroy the trend chart when switching to the empty state.

## Basecoat mapping notes
- Customer select in card header must not overflow on mobile: `w-56 max-w-full`, header `flex-wrap gap-2`.

## Acceptance checklist
- [ ] Filters Customer/Product/Order Status/Date Range in URL; reload keeps them; change → `page=1`.
- [ ] Order Status options show 8 Title-Cased labels ("On Delivery", "Order Rejected By Admin").
- [ ] Selecting customer in filter bar also fills the trend card select and shows the line chart; clearing shows `Select customer to see trend`.
- [ ] Changing customer filters tiles, top-10, monthly trend and table (Owner decision: source bug fixed).
- [ ] M2/Pieces on Top 10 Customer is not written to URL.
- [ ] ACTIVITY STATUS badges: Active (green) / At Risk (orange, with icon).
- [ ] Bar and line show datalabels; no permission → 403.

## Out of scope / deviations / open questions
- Owner decision 2026-11-30: source bug fixed — the `customer` filter applies to **every** section (summary tiles, top-10 chart, monthly trend, table). The mock `api` functions all take `customer`.
- Sorters / quick jumper / size changer: see `order-trend.md`.
