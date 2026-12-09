# Order Volume & Trend

| | |
|---|---|
| Menu path | `/reports/order-trend` (sidebar group: Reports) |
| Visible to | INTERNAL |
| Permission | `reports.order_volume_trend.read` (route guard, `route.tsx:27-30`) |
| Work package | WP-7 |
| Depends on | WP-0 `components/charts.js` (`line`, `bar`), `lib/format.js` (dates); customer + product dropdown options (see Data) |
| Size | 586 LOC, complexity Low-Med |
| Status | Implemented; logic/API checks PASS; browser NOT RUN — see [verification](../../testing/wp7-wp8-checks.md) |

Source root: `fe-feat-166/app/routes/_dashboard.reports.order-trend._index/`.

## Routes
| Hash path | Page file to create | Source | Permission |
|---|---|---|---|
| `/reports/order-trend` | `js/pages/reports/order-trend.js` | `route.tsx`, `order-trend-list-filter.tsx`, `order-trend-list.tsx`, `partials/total-card.tsx` | `reports.order_volume_trend.read` |

## Screens

### Page
- `document.title = "Order Volume & Trend | JOE Green"`.
- `pageTitle({ title: "Order Volume & Trend", description: "Analyze order and quantity trends over time." })` (`route.tsx:15-18`). No header actions, no back link.

### Filter bar (`order-trend-list-filter.tsx:117-166`)
Filter controls are 36 px tall with labels above. The date fields sit together and the filter groups wrap on narrow screens. Every change sets the param (or deletes when empty) **and sets `page=1`** (`:98-109`).

| Label | Control | Placeholder | Query param | Options | Default |
|---|---|---|---|---|---|
| Customer | searchable select, clearable | `Select Customer` | `customer` (customer id) | customers dropdown, label `` `${name} - ${company}` `` (`:41-46`), search debounced 500 ms | none |
| Product | searchable select, clearable | `Select Product` | `product` (productMaster id) | products dropdown `category: "PANEL"`, label `` `${code} - ${name}` `` (`:78-83`) | none |
| Date Range | two `input type=date` (from / to), clearable | – | `dateRange` = `YYYY-MM-DD,YYYY-MM-DD` | – | today − 30 days → today (`:11-12`, `:92-94`) |

Only write `dateRange` when both dates are set; clearing either deletes the param (falls back to default range).

### Summary tiles (`order-trend-list.tsx:137-158`, `partials/total-card.tsx`)
Row of 4 equal `flex-1` cards (wrap on mobile). Card = icon in `bg-primary/10` rounded box + label (`text-sm`) + value (`text-xl font-bold`).

| Label | Value | Icon (Lucide stand-in) |
|---|---|---|
| Total Order | `totalOrders ?? 0` | `NoteIcon` → `file-text` |
| Total M2 | `Number(totalM2 ?? 0).toFixed(2)` | `BoxIcon` → `box` |
| Total Pieces | `totalPieces ?? 0` | `PiecesIcon` → `layers` |
| Avg Order/Day | `Number(avgOrdersPerDay ?? 0).toFixed(2)` | `AvgIcon` → `chart` / `activity` |

### Charts row (`:254-308`) — 2 cards side by side on lg, stacked below
1. **Card "Order Trend"** (`:256-281`). Header extra: button-group `Daily | Weekly | Monthly` → query `granularity` (`daily` default; changing resets `page=1`).
   - Chart: `line` (source `components/line-chart.tsx`).
   - Series: one, name `"Series"` (default label), data = `orderTrend[].value` (Number).
   - Labels: `formatPeriodLabel(period, granularity)` (`:21-44`): daily `DD MMM`; weekly `DD MMM - DD MMM` (start + 6 days); monthly period `YYYY-MM` → `MMM YY`; invalid → raw period; missing → `-`.
   - Y axis: min 0, max `Math.max(...values, 1)`, tick step 1. Grid lines x+y color `#d9d9d9` (→ `--border`).
   - Style: color `#28a745` (→ `--chart-1`), straight lines (`tension: 0` → `stroke.curve: "straight"`), width 2, markers size 4. Legend hidden. Height ratio ≈ 120 (chart.js aspect) → use ~260px.
   - **Datalabels: ON.** `chartjs-plugin-datalabels` is registered globally in `app/lib/chartRegister.ts` and `line-chart.tsx` does not disable it, so each point shows its value. Port as ApexCharts `dataLabels: { enabled: true }`.
2. **Card "Volume Trend"** (`:285-306`). Header extra: button-group `M2 | Pieces` → query `metric` (`m2` default; resets `page=1`).
   - Chart: `bar` vertical (source `components/bar-chart.tsx`).
   - Series: one, data = `volumeTrend[].value`; labels as above (same granularity param).
   - Y axis: min 0, max `Math.max(...values, 1)`; x grid hidden, y grid shown. X tick labels truncated to 18 chars + `...` (`bar-chart.tsx:27-32`).
   - Style: single color `#28a745` (→ `--chart-1`), `borderRadius: 4`, legend hidden. **Datalabels: ON** (same reason).

### Table "Order History" (`:160-242`, `:310-355`)
Title `Order History` (`text-lg font-semibold`) above table. Header cells transparent bg (default `.table` look is fine). Horizontal scroll (`scroll.x: 1300`) → `.table-container` overflow.

| Title | Field | Render | Align |
|---|---|---|---|
| ORDER ID | `orderCode` | `font-medium text-primary`, `-` if empty | left |
| ORDER DATE | `orderDate` | `DD MMM YYYY` or `-` | left |
| CUSTOMER | `customer` | `customer.company ?? customer.name ?? "-"` | left |
| PROJECT | `project` | `project.code ?? project.name ?? "-"` | left |
| PRODUCT | `products[]` | `join(", ")` or `-` | left |
| TOTAL M2 | `totalM2` | raw | right |
| TOTAL PIECES | `totalPieces` | raw | right |
| DELIVERY DATE | `deliveryStartDate/EndDate` | `formatDateRange` (`:46-53`): `DD MMM YYYY - DD MMM YYYY`, `-` per missing side, `-` if both missing | left |

All columns have client-side asc/desc sorters on the current page (optional, see Out of scope). No row actions.

Pagination: query `page` (default 1) and `pageSize` (default 10); total text `` `${from}-${to} of ${total}` `` (`:322`). Page changes do not reset anything else.

### States
- Loading: table `loading` while history query pending → skeleton rows; tiles show `0` until summary resolves; charts render empty.
- Empty table: default empty (`components/data-table.js` empty state).
- Errors: none handled in source → `toast("error", "Unable to Load Report", err.message)` once per failed load.

## Data (mock API)
Source calls (`order-trend-list.tsx:82-121`, `app/queries/reports.ts:107-151`):
- `reports.orderVolumeTrendSummary({ dateFrom, dateTo, customerId, productMasterId })` → `data.data`
- `reports.orderVolumeTrendOrderTrend({ dateFrom, dateTo, granularity, customerId, productMasterId })` → `data.data.records`
- `reports.orderVolumeTrendVolumeTrend({ dateFrom, dateTo, granularity, metric, customerId, productMasterId })` → `data.data.records`
- `reports.orderVolumeTrendHistory({ dateFrom, dateTo, customerId, productMasterId, page, pageSize })` → `{ data: records, total: count }`
- `customers.dropdown({ search })` (pageSize 100), `products.dropdown({ search, category: "PANEL" })`.

`js/api/reports.js` (owned by WP-7, shared by all four report pages):
- `orderTrendSummary(f)` → `{ totalOrders, totalM2, totalPieces, avgOrdersPerDay }`
- `orderTrendSeries({ ...f, granularity })` → `[{ period, value }]` (value = order count); period `YYYY-MM-DD` daily, Monday `YYYY-MM-DD` weekly, `YYYY-MM` monthly
- `volumeTrendSeries({ ...f, granularity, metric })` → `[{ period, value }]` (sum of m2 or pieces)
- `orderHistory({ ...f, page, pageSize })` → `{ data: [record], meta: { page, pageSize, total } }`
- `customerOptions({ search })` → `[{ id, name, company }]`; `productOptions({ search, category })` → `[{ id, code, name }]`

`js/mock/reports.js` — `reportOrders` array, ~40 rows spread over the last 90 days (so default 30-day range shows ~15 and pagination has 2 pages at pageSize 10):
`{ id: number, orderCode: "SO-xxxx", orderDate: ISO, customer: { id, name, company }, project: { id, name, code }, products: string[], productIds: string[], totalM2: number(2dp), totalPieces: number, status: order_created|order_sent|order_confirmed|on_delivery|delivered|order_rejected_by_admin|order_rejected_by_customer|order_cancelled, deliveryStartDate, deliveryEndDate }`.
Plus `reportCustomers` (5) and `reportProducts` (8 PANEL, 4 ACCESSORY). Every API function filters this one array by date/customer/product and aggregates; all four report docs reuse it.

## Business logic to port
- `formatPeriodLabel`, `formatDateRange` (`order-trend-list.tsx:21-53`) → inline in page using `lib/format.js`.
- Bucketing by granularity (daily/weekly Monday/monthly) is backend logic; implement once in `js/api/reports.js` as `bucket(date, granularity)`.
- chart.js + react-chartjs-2 + chartjs-plugin-datalabels → WP-0 `components/charts.js` (ApexCharts). Required opts: `line(el, { labels, series:[{name,data}], yMax, yStep, dataLabels:true, colors })`, `bar(el, { labels, data, yMax, horizontal:false, labelMaxLength:18, dataLabels:true })`. Return value is destroy → call it in the page cleanup and before re-render.

## Basecoat mapping notes
- AntD `Segmented` in card header → `.button-group` with `aria-pressed` inside `.card > header` (flex, justify-between).
- AntD `RangePicker` → two `input type=date` in one `.field` labeled "Date Range"; set `max` of from = to and vice versa.
- Searchable `Select` → Basecoat `.select` combobox (or native select pre-filled with all options; mock has few).

## Acceptance checklist
- [ ] Without query: date inputs show today−30 → today; all 4 calls use that range.
- [ ] Changing Customer / Product / Date Range updates URL (`customer`, `product`, `dateRange`) and resets `page=1`; reload keeps filters.
- [ ] Daily/Weekly/Monthly changes labels format (`DD MMM` / `DD MMM - DD MMM` / `MMM YY`) and both charts.
- [ ] M2/Pieces only changes Volume Trend chart.
- [ ] Line and bar charts show value datalabels; legends hidden; re-render on theme change without duplicate charts.
- [ ] Tiles: Total M2 and Avg Order/Day show 2 decimals.
- [ ] Table shows 8 columns with exact titles; delivery date range formatted; pagination text `1-10 of N`.
- [ ] User without `reports.order_volume_trend.read` → 403.

## Out of scope / deviations / open questions
- Column sorters are implemented client-side on the current page, matching source.
- Simple pagination, quick jumper and page-size chooser are implemented; `pageSize` is preserved in the URL.
- `timezone` param exists in the SDK but the page never sends it.
- Customer/product options are served by `api.reports` (local mock) to keep WP-7 independent of WP-1/WP-2; switch to `api.customers.dropdown` / `api.products.dropdown` later if they exist.
