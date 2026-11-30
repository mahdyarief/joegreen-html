# Product Contribution

| | |
|---|---|
| Menu path | `/reports/product-contribution` (sidebar group: Reports) |
| Visible to | INTERNAL |
| Permission | `reports.product_contribution.read` (`route.tsx:27-30`) |
| Work package | WP-7 |
| Depends on | WP-0 `components/charts.js` (`doughnut`, `bar` horizontal), `lib/format.js`; `api.reports` from `order-trend.md` |
| Size | 495 LOC, complexity Low-Med |
| Status | Implemented; logic/API checks PASS; browser NOT RUN — see [verification](../../testing/wp7-wp8-checks.md) |

Source root: `fe-feat-166/app/routes/_dashboard.reports.product-contribution._index/`.

## Routes
| Hash path | Page file to create | Source | Permission |
|---|---|---|---|
| `/reports/product-contribution` | `js/pages/reports/product-contribution.js` | `route.tsx`, `product-contribution-list-filter.tsx`, `product-contribution-list.tsx`, `partials/total-card.tsx` | `reports.product_contribution.read` |

## Screens

### Page
- Title `Product Contribution`, description `Identify products that contribute most to order volume.` (`route.tsx:15-18`). No actions.

### Filter bar (`product-contribution-list-filter.tsx:79-118`)
Each change sets/deletes the param and sets `page=1`.

| Label | Control | Placeholder | Query param | Options | Default |
|---|---|---|---|---|---|
| Customer | searchable select, clearable | `Select Customer` | `customer` | `` `${name} - ${company}` `` (`:41-46`) | none |
| Date Range | two date inputs | – | `dateRange=YYYY-MM-DD,YYYY-MM-DD` | – | today−30 → today |

(No product filter on this page.)

### Summary tiles (`product-contribution-list.tsx:121-137`, `partials/total-card.tsx`)
3 equal cards. Value is `text-xl font-bold max-w-[250px] truncate` with tooltip = full value (`total-card.tsx:27-31`) → use `title` attribute.

| Label | Value | Icon |
|---|---|---|
| Total Products Ordered | `totalProductsOrdered ?? 0` | `box` |
| Top Product by M2 | `topProductByM2?.productName ?? "-"` | `MedalIcon` → `award` |
| Top Product by Pieces | `topProductByPieces?.productName ?? "-"` | `layers` |

### Metric switch (`:213-225`)
Full-width row above charts: button-group `M2 | Pieces` → query `metric` (default `m2`; resets `page=1`). Affects doughnut, top-10 bar **and** table query.

### Charts row (`:227-253`)
1. **Card "Product Contribution"** — chart `doughnut` (`components/doughnut-chart.tsx`).
   - Data building (`:74-112`): take `topProducts.items` (requested with `limit: 10`); first 5 (`PRODUCT_CONTRIBUTION_CHART_LIMIT`) shown; if API returns `others` use it, else if more than 5 items, aggregate items 6..n into one bucket (sum `value`, sum `percentage`). Bucket label `others.productName ?? "Others"`.
   - Series = `percentage` per slice; labels = `productName ?? "-"`.
   - Colors (fixed order): `#2196F3, #4CAF50, #FF9800, #9C27B0, #E91E63, #9E9E9E` → map to `--chart-4, --chart-1, --chart-3`, plus purple/pink/grey; keep 6 distinct, last (Others) = `--muted-foreground`.
   - Cutout 65 % (`plotOptions.pie.donut.size: "65%"`), slice spacing 6 px (→ `stroke.width: 6` with stroke color = card bg), no border.
   - Center text: fixed `"100%"` (`centerText` prop), `600 16px`, color `#333` → `--foreground` (Apex `donut.labels.total` with formatter returning `"100%"`, `showAlways: true`).
   - Legend hidden in chart; custom legend list to the right (`doughnut-chart.tsx:67-91`): per row dot (2.5 size, slice color) + label (truncate, `title`=label) + right-aligned `formatPercentage` (integer → `N%`, else `toFixed(2)%`). Chart box 250×250, list fills rest; stack on mobile.
   - **Datalabels: OFF** (`doughnut-chart.tsx:59`).
2. **Card "Top 10 Products"** — chart `bar` horizontal.
   - Labels `items[].productName ?? "-"` (all items, up to 10), data `items[].value` (m2 or pieces per metric).
   - X axis 0 → `Math.max(...values, 1)`; x grid shown, y grid hidden; y tick labels truncated 18 chars + `...`.
   - Height 220 px, `maintainAspectRatio: false`. Color `#28a745` → `--chart-1`, radius 4, legend hidden.
   - **Datalabels: ON** (global plugin, not disabled in `bar-chart.tsx`).

### Table (`:139-200`, `:256-301`)
Title text **`Product Contribution Details`** (`:282`; Owner decision 2026-11-30: the source title "Order History" is a copy bug, fixed). Scroll x 1100.

| Title | Field | Render | Align |
|---|---|---|---|
| ITEM CODE | `itemCode` | `font-medium text-primary`, `-` | left |
| PRODUCT NAME | `productName` | raw | left |
| TOTAL ORDERS | `totalOrders` | raw | center |
| TOTAL M2 | `totalM2` | raw | center |
| TOTAL PIECES | `totalPieces` | raw | center |
| % CONTRIBUTION | `contributionPercentage` | `` `${Number(v ?? 0).toFixed(2)}%` `` | center |

Sorters client-side on all columns (optional). Pagination `page`/`pageSize` (10), text `` `${from}-${to} of ${total}` ``.

### States
Table skeleton while list pending; tiles `0`/`-` until summary resolves; error → `toast("error", "Unable to Load Report", err.message)`.

## Data (mock API)
Source calls (`:45-72`, `app/queries/reports.ts:152-186`):
- `reports.productContributionSummary({ dateFrom, dateTo, customerId })`
- `reports.productContributionTopProducts({ dateFrom, dateTo, metric, limit: 10, customerId })` → `{ items, others }`
- `reports.productContributionList({ dateFrom, dateTo, metric, page, pageSize, customerId })` → `{ data: records, total: count }`

Add to `js/api/reports.js` (computed from `mock/reports.js` `reportOrders`; each order needs per-product lines → store `lines: [{ productId, itemCode, productName, m2, pieces }]` on each order record):
- `productContributionSummary(f)` → `{ totalProductsOrdered, topProductByM2: { productName } | null, topProductByPieces: { productName } | null }`
- `productContributionTop({ ...f, metric, limit })` → `{ items: [{ productCode, productName, value, percentage }], others: null | {…} }` — return `others: null` and ≥7 items so the client-side fallback aggregation is exercised.
- `productContributionList({ ...f, metric, page, pageSize })` → `{ data: [{ itemCode, productName, totalOrders, totalM2, totalPieces, contributionPercentage }], meta }`, sorted by metric desc. Need ≥12 products for 2 pages.

## Business logic to port
- "Others" bucket build (`product-contribution-list.tsx:74-112`) → small pure function in page file (`buildContributionSlices(items, others, limit=5)`); add an assert-based self-check (e.g. 8 items → 6 slices, last = sum of 3).
- `formatPercentage` (`doughnut-chart.tsx:18-22`).
- charts: WP-0 `doughnut(el, { labels, data, colors, centerText, cutout:"65%", dataLabels:false })` and `bar(el, { horizontal:true, height:220, yMax, labelMaxLength:18, dataLabels:true })`. Legend list is page markup, not chart legend.

## Basecoat mapping notes
- Metric `Segmented size="middle"` standalone → `.button-group` (`data-size` default).
- Tile tooltip → native `title`.

## Acceptance checklist
- [ ] Default range today−30 → today; Customer + Date Range in URL; change resets `page=1`.
- [ ] M2/Pieces toggles doughnut, top-10 bar and table (URL `metric`).
- [ ] Doughnut shows ≤6 slices, last labelled "Others" when >5 products; center reads `100%`; legend list shows percentages (`12%` or `12.35%`); no datalabels on slices.
- [ ] Top 10 horizontal bar shows value labels; long names truncated with `...`.
- [ ] Table title `Product Contribution Details`, 6 columns, `% CONTRIBUTION` with 2 decimals and `%`.
- [ ] Long top-product names truncate in tiles with full text on hover.
- [ ] No permission → 403.

## Out of scope / deviations / open questions
- Center text is hard-coded `100%` in source even when "Others" percentages don't sum to 100 — keep.
- Owner decision 2026-11-30: table title fixed to "Product Contribution Details".
- Sorters / quick jumper / size changer as in `order-trend.md`.
