# Customer Complaint / Panel Replacement

| | |
|---|---|
| Menu path | `/reports/broken-products` (sidebar group: Reports) |
| Visible to | INTERNAL |
| Permission | `reports.customer_complaint.read` (`Permission.REPORT_CUSTOMER_COMPLAINT_READ`, `route.tsx:29-32`, `app/lib/permission.tsx:80`) |
| Work package | WP-7 |
| Depends on | WP-0 `components/charts.js` (`line` multi-series, `doughnut`), `lib/format.js`; `lib/replacement-claim-reasons` port (shared with WP-3/WP-4) |
| Size | 666 LOC, complexity Med-High (validation, 4 independent query states) |
| Status | Implemented; logic/API checks PASS; browser NOT RUN — see [verification](../../testing/wp7-wp8-checks.md) |

Source root: `fe-feat-166/app/routes/_dashboard.reports.broken-products._index/`. Backend rules: `backend-feat-166/docs/reports/customer_complaint.md` (read it — counting, defaults, empty/zero rules). QA list: `fe-feat-166/docs/testing/customerComplaint/PL-300-browser-checklist.md`. Unrelated to `/inventories/broken-product`.

## Routes
| Hash path | Page file to create | Source | Permission |
|---|---|---|---|
| `/reports/broken-products` | `js/pages/reports/broken-products.js` (+ `broken-products-logic.js`) | `route.tsx`, `report-broken-product-list-filter.tsx`, `report-broken-product-list.tsx`, `hooks/useCustomerComplaintReport.ts`, `partials/*` | `reports.customer_complaint.read` |

## Screens

### Page
Title and `document.title` base: `Customer Complaint / Panel Replacement Report`; description `Analyze complaint trends and replacement resolution metrics` (`route.tsx:12-20`).

### URL state (`hooks/useCustomerComplaintReport.ts:22-118`)
| Param | Values | Default | Notes |
|---|---|---|---|
| `dateFrom`, `dateTo` | `YYYY-MM-DD` | first / last day of **current local month** (`:24-32`) | strict date-only regex + round-trip check (`:18-20`) |
| `category` | `PANEL` \| `ACCESSORY` | `PANEL` (anything else → PANEL) | change clears `reasonCode`, page=1 |
| `reasonCode` | codes of current category only | none ("All types") | invalid code ignored; change → page=1 |
| `granularity` | `daily`\|`weekly`\|`monthly` | `daily` | change does NOT reset page |
| `page` | positive int | 1 | invalid → 1 |
Every update (`updateFilters`, `:63-79`) deletes legacy params `dateRange, Status, Reason, reason, status, keyword, limit, pageSize`, always writes current `dateFrom`/`dateTo`, then applies changes. Use `navigate(..., { replace: true })` and keep scroll position.

Validation (`:51-61`), shown in priority order, blocks all requests:
1. `Enter a valid date range.`
2. `Dates must be between 01 Jan 1001 and 31 Dec 9998.`
3. `End date must be on or after start date.`
4. `Date range must not exceed 6 months.` (dateTo > dateFrom + 6 months)

### Filter bar (`report-broken-product-list-filter.tsx:16-70`)
| Label | Control | Options | Param |
|---|---|---|---|
| Product | select (id `complaint-category`) | `Panel` = PANEL, `Accessories` = ACCESSORY | `category` |
| Date Range | two date inputs (id `complaint-date-range`), clearable; min `1001-01-01`, max `9998-12-31`; picker disables days > 6 months from the first-picked anchor | – | `dateFrom`,`dateTo`; clearing → defaults (current month) |
Field shows `validationError` as inline error (`.field` `data-invalid` + `[role=alert]`); inputs empty when dates invalid.

### Body states (`report-broken-product-list.tsx:37-53`)
- Validation error → only a warning alert: title `Invalid date range`, description = message. (`.alert` warning variant.)
- First load (until all 4 queries settled once) → centered spinner, `role=status`, `aria-label="Loading customer complaint report"`, min-h 320.
- Per-section `ReportQueryState` (`partials/report-query-state.tsx`): pending → spinner (`aria-label="Loading report"`, min-height 220, or 100 for tiles); refetching → children + overlay spinner `aria-label="Updating report"`; error → destructive alert with message by HTTP status + `Retry` button:
  - 503 `Customer complaint report is temporarily unavailable.`
  - 403 `You do not have permission to view this report.`
  - 422 server `message` ?? `The report filters are invalid.`
  - else `Unable to load this report. Please try again.`
  Summary error still renders the zero tiles above the alert with description `Summary data is unavailable. The zeros above are placeholders, not calculated totals.` (`:140-144`).

### Summary tiles (`:63-69`, `:94-100`, `partials/total-card.tsx`)
Grid 1 / 2 (≥500px) / 3 (≥760) / 5 (≥1200) cols. Icon box `size-10`, value `text-2xl font-bold`, numbers `toLocaleString()`.
| Label | Value | Icon / tint |
|---|---|---|
| Total Complaints | `totalComplaints` | alert, blue |
| Approved Claims | `statusCounts.approved` | check, green |
| Rejected Claims | `statusCounts.rejected` | x-circle, red |
| Under Review | `statusCounts.underReview` | clock, amber |
| Cancelled Claims | `statusCounts.cancelled` | x-circle, gray |

### Cards grid (2 cols on xl, `:146-210`)
1. **Complaint Trend** — header extra button-group `Daily | Weekly | Monthly` (`aria-label="Complaint trend grouping"`) → `granularity`. Empty data → `.empty` `No complaints recorded for this period.`
   Chart `line` (`partials/complaint-trend.tsx`):
   - Series 1 `Complaints received` = `complaintsReceived`, color `#ef4444` (→ `--destructive`).
   - Series 2 `Approved replacement claims` = `approvedReplacementClaims`, color `#2fb567` (→ `--chart-1`).
   - Labels: monthly `MMM YYYY` from `YYYY-MM`; daily `DD MMM YYYY`; weekly `Week of DD MMM YYYY`.
   - Width 2, markers 3 (0 if > 45 points). Shared tooltip (`interaction.mode: index` → Apex `tooltip.shared: true`). X grid off, max 7 ticks, no rotation (`xaxis.tickAmount: 7`, `labels.rotate: 0`); y beginAtZero, suggestedMax 1, integer ticks (`forceNiceScale`, `decimalsInFloat: 0`), grid `#eef0f4` → `--border`. Height 250.
   - Legend hidden; custom legend below (dots red/green + the two series names, `:44-47`). **Datalabels: OFF**.
2. **Causes to Revise** (PANEL) / **Distribution by Complaints** (ACCESSORY) — chart `doughnut` (`partials/complaint-reasons.tsx`).
   - Data = `reasonDistribution[].count`, labels `.label`; if `total === 0`: single grey slice `["No complaints"]`, data `[1]`, color `#e5e7eb` (→ `--muted`), tooltip disabled.
   - Colors `REASON_COLORS = #419be6, #2fb567, #f2a737, #8c61ed, #ec4899` (→ `--chart-4, --chart-1, --chart-3` + purple/pink). Export them from the logic file (reused by ranking list).
   - Cutout 70 %, no border, 220px square. Center overlay: total (`text-xl font-semibold`) + `cases`. `aria-label` `` `Complaint reasons: ${total} cases` ``.
   - Legend list: dot + label + `percentage.toLocaleString(undefined,{maximumFractionDigits:2})%`. **Datalabels: OFF**, legend off.
3. **Distribution by Claim Status** — not a chart library: 4 rows grid `105px | bar | count` (`:178-189`). Bar `role=meter` width = `count / maxCount * 100%`, colors Under Review `#f2a737`, Approved `#2fb567`, Rejected `#ef4444`, Cancelled `#9ca3af` (map to `--chart-3`, `--chart-1`, `--destructive`, `--muted-foreground`). Order: Under Review, Approved, Rejected, Cancelled.
4. **Product Listing by Type of Complaint** — reason filter (radio-style button group, `aria-label="Complaint type"`): `All types` + category options (`app/lib/replacement-claim-reasons.ts:12-51`: PANEL Crack / Broken Panel, Surface Flatness, Chipped Edges, Porous Surface, Stained Surface; ACCESSORY Too Coarse, Not Sticky, Slow Setting, Others). Selected = primary tint. Filter shown above list; on error shown below the alert (`:196,208`).
   Header row `PRODUCT` / `AFFECTED PIECES` (PANEL) or `AFFECTED QUANTITY`. List (max-h 440, scroll) of `partials/top-product.tsx` items: rank circle colored `REASON_COLORS[(rank-1)%5]`, name, code ?? `-`; right: `totalQuantity` + `` `${PANEL ? "pcs" : uom ?? "-"} - ${n} complaint(s)` `` (singular when 1). Empty: `No product recorded for this complaint type.`

### Table "Detailed Reports" (`:102-136`, `:212-237`)
Header right text: `` `${selectedReasonLabel} - ${categoryLabel}` `` (default `All complaint types - Panel`). Fixed layout, scroll x 1625.
| Title | Field | Render |
|---|---|---|
| DATE | `createdAt` | `formatDate` = UTC → browser tz, `DD MMM YYYY` |
| CUSTOMER / PROJECT | `customerCompany` | company ?? `-`, second line `text-xs muted` projectName ?? `-` |
| ORDER ID | `orderCode` | `font-medium text-primary`, break-all |
| REPLACEMENT ID | `replacementCode` | ?? `-` |
| PRODUCT | `productName` | name + second line productCode ?? `-` |
| CAUSE (PANEL) / COMPLAINT (ACCESSORY) | `reasonLabel` | badge colored by index of reasonCode in options: `blue, green, orange, purple, magenta` |
| PCS (PANEL) / QTY / UOM (ACCESSORY) | `quantity` | PANEL `toLocaleString()`; else `` `${qty} ${uom ?? "-"}` ``; right-aligned |
| STATUS | `status` | badge: UNDER_REVIEW `Under Review` orange, APPROVED `Approved` green, REJECTED `Rejected` red, CANCELLED `Cancelled` default |
Empty: `No complaints recorded for these filters.` Pagination fixed pageSize 10, no size changer, total text `0 of 0` when empty else `` `${from}-${to} of ${total}` ``. Page change keeps previous rows visible behind overlay (`placeholderData`, `:95-102`); filter change does not.

## Data (mock API)
Source calls (`hooks/useCustomerComplaintReport.ts:81-103`), all with `{ dateFrom, dateTo, category, timezone }`, disabled when invalid:
- `reports.customerComplaintSummary(filters)` → `{ totalComplaints, statusCounts: { underReview, approved, rejected, cancelled }, reasonDistribution: [{ reasonCode, label, count, percentage }] }`
- `reports.customerComplaintTrend({ ...filters, granularity })` → `[{ period, complaintsReceived, approvedReplacementClaims }]` (zero-filled; weekly key = Monday, may precede dateFrom)
- `reports.customerComplaintTopProducts({ ...filters, reasonCode })` → ≤10 `[{ rank, productKey, ProductMasterId, ItemId, category, productName, productCode, uom, totalQuantity, complaintCount }]`
- `reports.customerComplaintDetails({ ...filters, reasonCode, page })` → `{ count, records, page, pageSize: 10, pageNum }`; record fields per `sdk/model/v1-reports-customer-complaint-details-get200-response-data-records-inner.ts` (`id, replacementClaimId, OrderId, orderCode, replacementCode, createdAt, CustomerId, customerCompany, ProjectId, projectName, ProductMasterId, ItemId, category, productName, productCode, uom, reasonCode, reasonLabel, quantity, status`).

`js/api/reports.js` add `complaintSummary`, `complaintTrend`, `complaintTopProducts`, `complaintDetails` (details returns the backend shape above, not `meta`, since the page uses `count`). Rules from backend doc: percentage = count/total*100 rounded 2dp, all category reasons listed even with 0, newest first, ranking by sum(quantity) desc.
`js/mock/reports.js` add `complaints` (~30 rows in the current month + ~10 in previous months; ≥12 PANEL in current month for 2 detail pages; all 4 statuses; every reason code; ≥3 ACCESSORY with uoms `BAG`/`PC`/null; some `replacementCode: null`). Support an `?mockError=503` style toggle only if cheap (optional).

## Business logic to port
`js/pages/reports/broken-products-logic.js`:
- `readFilters(query)` → `{ dateFrom, dateTo, category, reasonCode, granularity, page, validationError }` (port `useCustomerComplaintReport.ts:18-61` incl. 6-month rule with month-end clamp; add assert self-check for the 4 messages).
- `writeFilters(query, changes, resetPage)` (port `:63-79`).
- `trendLabel(period, granularity)`, `REASON_COLORS`, `STATUS_META`, `errorMessage(err)` (status-based copy).
- Reason options: port `app/lib/replacement-claim-reasons.ts` once; if WP-3 already created `js/pages/orders/replacement-claim-reasons.js`, import it instead.
- Timezone: `Intl.DateTimeFormat().resolvedOptions().timeZone`, passed to api; mock may ignore it.

## Basecoat mapping notes
- AntD `Alert` → `.alert` / `.alert[data-variant=destructive]` with a `.btn[data-size=sm]` Retry in the alert.
- `Radio.Group` buttons → `.button-group` of `.btn` with `aria-pressed`, `flex-wrap`.
- Status bar `role=meter` → plain div with inline width style (`style="width:${pct}%"` via `html```).
- `@container` queries: keep Tailwind `@container` / `@min-[500px]:` classes (Tailwind browser runtime supports them).

## Acceptance checklist
- [ ] No query → current month, Panel, Daily, All types, page 1; URL gets `dateFrom`/`dateTo` after first change.
- [ ] Each validation message appears for crafted URLs (`dateFrom=2026-13-01`, `dateFrom=1000-01-01`, reversed, 7-month range) and no API call fires.
- [ ] Switching to Accessories: card title `Distribution by Complaints`, column `COMPLAINT` / `QTY / UOM`, ranking header `AFFECTED QUANTITY`, reason chips change and `reasonCode` cleared.
- [ ] Reason chip filters ranking + details only (tiles, trend, doughnut unchanged); header shows `<reason> - <category>`.
- [ ] Granularity changes only trend labels (`Week of …`) without resetting page.
- [ ] Zero data → grey "No complaints" doughnut, `0 cases`, trend empty text, `0 of 0`.
- [ ] Simulated API error shows the right alert copy and Retry re-fetches.
- [ ] Neither chart shows datalabels; legend lists are custom markup.
- [ ] No permission → 403.

## Out of scope / deviations / open questions
- Real HTTP status-based errors cannot happen with mock data; expose `fail()` with a status property in mock to test (optional).
- Range-picker anchor-based disabling of dates > 6 months is not possible with two native inputs; rely on validation message instead (deviation).
