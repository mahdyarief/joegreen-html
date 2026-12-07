# Customer Complaint / Panel Replacement Report

Read-only analysis of Panel and Accessory claims. FE route: `/reports/broken-products` under Reports; unrelated to Inventories Broken Product. API base: `/v1/reports/customer-complaint`.

## Counting Rules

- One complaint = one persisted `tb_order_replacement_claim_item` row. Two items in one claim, or two claims against the same OrderItem, count as two complaints.
- Include current `UNDER_REVIEW`, `APPROVED`, `REJECTED`, `CANCELLED`; exclude `SUBMITTED` everywhere. Under Review does not include Submitted.
- Include both `PHYSICAL_REPLACEMENT` and `CREDIT`, regardless of current parent order status.
- Quantity is `claimQty`, never `approvedQty` or ordered quantity. Two complaints of 3 and 2 units mean 2 cases and 5 affected units.
- Filter and bucket by header `claim.createdAt`, not claim-item creation or review/approval time. Current status changes can alter historical results.
- `totalComplaints = sum(statusCounts) = sum(reason counts) = unfiltered detail count` for the same date/category scope.
- Reasons use the category-specific canonical codes/labels in [replacement-claim-reasons.md](../claim/replacement-claim-reasons.md). Existing data is expected to follow these codes; there is no Uncategorized bucket.

## Filters and Timezone

| Parameter | Endpoints | Rule |
|---|---|---|
| `dateFrom`, `dateTo` | All | Required inclusive `YYYY-MM-DD`, 1001-01-01 through 9998-12-31; ordered range, maximum 6 calendar months with month-end clamping |
| `category` | All | `PANEL` (default) or `ACCESSORY` |
| `timezone` | All | Optional supported IANA timezone; trimmed 1-100 characters; backend fallback `APP_TZ`; numeric offsets rejected |
| `granularity` | Trend | `daily` (default), `weekly`, `monthly` |
| `reasonCode` | Ranking/details | Optional reason for the selected category; omit for All types, not an empty string |
| `page` | Details | Positive integer, default 1; page size fixed at 10 |

FE defaults to the **full current local calendar month**, Panel, Daily, All types, page 1. Clearing dates restores that month. Date/category changes affect all sections; reason affects only ranking/details; granularity affects only trend. Category changes reset reason; detail-filter changes reset page. No status, claim-type, customer, project, pageSize, or limit filter is exposed. Unknown API query fields are ignored.

FE captures browser timezone once per mount via `Intl.DateTimeFormat().resolvedOptions().timeZone`; reload after device timezone changes. Use it for defaults, all requests/query keys, and detail timestamp display. Selected dates and trend keys remain calendar strings, not UTC timestamps.

DB timestamps stay UTC. BE converts local start midnight and midnight after dateTo to half-open UTC bounds: `createdAt >= start AND createdAt < end`. Convert every bucket boundary independently for DST; never hardcode UTC+8. Daily includes every selected date, weekly starts Monday, monthly uses calendar months. Empty periods are zero-filled; partial weeks/months count only the selected dates but retain normal bucket-start labels. A weekly key can precede dateFrom.

## Endpoints and Views

All four endpoints are GET and return `{ message, data }`; valid empty results are 200, not 404. Full field types, required/nullability metadata, examples, and errors are defined in [Swagger source](../../src/controllers/api/CustomerComplaintReportController.ts) and [response types](../../src/usecases/reports/customerComplaint/types.ts), not duplicated here.

| Endpoint | `data` | View/meaning |
|---|---|---|
| `/summary` | `totalComplaints`, `statusCounts`, `reasonDistribution` | Five KPI cards, four-status distribution, reason donut |
| `/trend` | Array of `period`, `complaintsReceived`, `approvedReplacementClaims` | Received/currently APPROVED claim-item counts by submission date; not approval-event history |
| `/top-products` | Up to 10 entries with `rank`, `productKey`, snapshot fields, `totalQuantity`, `complaintCount` | Product Listing by Type of Complaint; no Others bucket |
| `/details` | `count`, `records`, `page`, `pageSize: 10`, `pageNum` | One row per claim item, newest `claim.createdAt` then claim-item id descending |

Donut percentages are `reason count / total * 100`, rounded to two decimals; zero on empty data. Applicable zero-count reasons remain visible; rounded percentages need not sum to exactly 100. Panel donut is Causes to Revise; Accessory donut is Distribution by Complaints. Status bars scale against the largest status count, not quantity.

Trend keys: daily/weekly `YYYY-MM-DD`, monthly `YYYY-MM`. Green series counts currently APPROVED items within their original submission bucket; cancellation removes them from green, not from the included complaint total.

## Product Identity and Snapshots

| Value | Panel | Accessory |
|---|---|---|
| Ranking identity | `ProductMasterId + lengthMm` variant | `ProductMasterId + trimmed snapUnitOfMeasure` |
| Display code | `OrderItem.itemCode` | `OrderItem.snapProductCode` |
| Display name | `OrderItem.snapProductName` | `OrderItem.snapProductName` |
| UOM | `PCS` | Snapshot UOM; blank/missing is null |

Panel lengths stay separate even if names match. If length is missing, group by stored ItemId; if both are missing, isolate by OrderItem id. Resolve a group's ItemId from stored non-null bindings; no Item/ProductMaster joins, materialization, or GET backfill. Panel code is never substituted with the Product Master code.

Ranking chooses `MIN(OrderItem.id)` as the representative snapshot, with a minimum nonblank stored-code fallback from the same group. Details use each row's own snapshot; live master edits do not replace historical names/codes/UOM. Missing values stay null. Treat productKey as opaque; use it for FE ranking keys, not ProductMasterId alone.

Sort ranking by SUM(claimQty) descending, productCode ascending (null last), then productKey ascending. Accessories compare numeric quantities **without conversion**: 10 BAG ranks before 5 PC. One master with BAG and PC snapshots appears as two entries, not 15 units under the latest UOM.

## Detail and FE Behavior

Display submission date, Customer/Project, business orderCode, replacementCode, product snapshot, canonical reason, claimQty/UOM, and current status. OrderId is a decimal string to preserve BIGINT precision; the table row key is claim-item id.

Project/Customer are left-joined through the order, including soft-deleted references. Names are current persisted values, not historical snapshots; missing references are null without excluding the complaint. Replacement code is generated by the existing approval lifecycle (`RPLC-{orderCode}-{approvalSequence}`), can be null before approval, and can remain after cancellation. FE displays missing code as `-`; report reads never generate it.

`pageNum = ceil(count / 10)`, zero if empty. Beyond-last pages return empty records with the actual count/pageNum. During page-only fetching, retain previous rows behind the loading overlay; do not reuse them when date/category/reason/timezone changes. Filter/page changes preserve scroll and URL/history state. Invalid dates block FE requests; API validation still applies. Query errors are not empty success or calculated zero totals.

## Access and Query Design

- Bearer authentication and INTERNAL permission `reports.customer_complaint.read` protect every endpoint, menu, and direct FE route. RBAC must be enabled. Errors: 401 unauthenticated, 403 insufficient permission, 422 invalid query.
- Activate through existing owner-run permission sync (`POST /v1/permissions/sync`, `removeInUse: false`); it reconciles the entire registry, not only this report. Admin receives INTERNAL permissions; other intended roles need explicit assignment.
- Shared joins enforce claim-item ownership (`OrderItem.OrderId = claim.OrderId`). Summary/trend/ranking each use one aggregate SELECT; details uses a page SELECT plus count. No N+1 or raw-claim loading.
- Reuse claim `(status, createdAt)`, claim-item `(OrderReplacementClaimId, displayOrder)` indexes and primary-key lookups. Keep createdAt unwrapped in filtering. Trend uses bounded UTC interval SQL plus BE zero-fill, with a pre-allocation guard; no MySQL named timezone tables required. Clone TZDate to native Date before UTC SQL formatting.
- Deep OFFSET and separate count/row reads can be expensive or transiently inconsistent under concurrent changes. Evaluate with representative data before adding indexes or changing pagination; small-data EXPLAIN is not proof of production-volume performance.

## Source Map

- [Schema](../../src/schemas/CustomerComplaintReportSchema.ts), [query helper](../../src/usecases/reports/customerComplaint/CustomerComplaintQueryHelper.ts), [four use cases](../../src/usecases/reports/customerComplaint), [router](../../src/routes/v1/CustomerComplaintReportRouter.ts), [permission registry](../../src/constants/permissions/reports.ts).
- FE repository: `app/queries/reports.ts` and `app/routes/_dashboard.reports.broken-products._index/` (shared hook, route, views); menu permission in `app/routes/_dashboard/sidebar.tsx`. Use generated ReportsApi types; do not manually edit SDK output.
