import { REPORT, CustomerComplaintGranularityType, ProductMasterCategoryType } from '../../../constants/AppConstants'
import { BUSINESS_TZ, parseDateOnlyInTz } from '../../../helpers/TimeHelper'
import { validationError } from '../../../helpers/ErrorHelper'
import { buildPeriodBuckets, calcInclusiveDays } from '../orderVolumeTrend/OrderVolumeTrendQueryHelper'

/** Validated endpoint filters; only ranking/details pass a reason code. */
export interface ComplaintFilters {
    dateFrom: string
    dateTo: string
    category: ProductMasterCategoryType
    timezone?: string
    reasonCode?: string
}

/** A local display key with half-open UTC SQL boundaries, clipped to the selected range. */
export interface ComplaintPeriod {
    period: string
    startUtc: string
    endUtc: string
}

// Ownership matching keeps every endpoint on the same valid claim-item population.
export const complaintJoins = `
    JOIN tb_order_replacement_claim_item ci ON ci.OrderReplacementClaimId = c.id
    JOIN tb_order_item oi ON oi.id = ci.OrderItemId AND oi.OrderId = c.OrderId
`

/**
 * Format an instant as a UTC SQL datetime, independent of the driver's timezone.
 * Clone TZDate as a native Date because TZDate.toISOString() retains its local offset.
 */
export const utcSqlDate = (date: Date): string => new Date(date.getTime()).toISOString().replace('T', ' ').replace('Z', '')

/** Advance a date-only calendar label; timezone conversion happens after this arithmetic. */
function nextCalendarDate(dateOnly: string, days = 1): string {
    const value = new Date(`${dateOnly}T00:00:00.000Z`)
    value.setUTCDate(value.getUTCDate() + days)
    return value.toISOString().slice(0, 10)
}

/**
 * Resolve validated local date filters to a parameterized, index-friendly UTC population.
 * The exclusive next-midnight bound includes the entire selected end date, even at
 * subsecond precision. Claim type and current parent order status intentionally do not filter it.
 *
 * @param filters - Validated endpoint DTO, with APP_TZ used when timezone is omitted.
 * @returns Shared SQL predicates/replacements and instants used to clip trend intervals.
 */
export function buildComplaintScope(filters: ComplaintFilters) {
    const timezone = filters.timezone || BUSINESS_TZ()
    const start = parseDateOnlyInTz(filters.dateFrom, timezone)
    const end = parseDateOnlyInTz(nextCalendarDate(filters.dateTo), timezone)
    const replacements: Record<string, unknown> = {
        startUtc: utcSqlDate(start),
        endUtc: utcSqlDate(end),
        statuses: [...REPORT.CUSTOMER_COMPLAINT.INCLUDED_STATUSES],
        category: filters.category,
    }
    const conditions = [
        'c.status IN (:statuses)',
        'c.createdAt >= :startUtc',
        'c.createdAt < :endUtc',
        'oi.category = :category',
    ]
    if (filters.reasonCode) {
        conditions.push('ci.reasonCode = :reasonCode')
        replacements.reasonCode = filters.reasonCode
    }
    return { where: conditions.join(' AND '), replacements, timezone, start, end }
}

/**
 * Pair local daily/weekly/monthly labels with their actual UTC interval boundaries.
 * Each midnight is resolved independently so DST days need not last 24 hours.
 * Partial first/last periods keep their normal keys but count only within the selected dates.
 *
 * @param filters - Validated date range, category, and optional timezone.
 * @param granularity - Daily dates, Monday-based weeks, or calendar months.
 * @returns Ordered clipped intervals, also used by the caller to zero-fill missing data.
 */
export function buildComplaintPeriods(
    filters: ComplaintFilters,
    granularity: CustomerComplaintGranularityType
): ComplaintPeriod[] {
    // Check before allocating buckets, even if an internal caller bypasses endpoint validation.
    const days = calcInclusiveDays(filters.dateFrom, filters.dateTo)
    if (!Number.isInteger(days) || days < 1) throw validationError('DateRangeInvalid')
    const maxDays = REPORT.CUSTOMER_COMPLAINT.MAX_DATE_RANGE_MONTHS * 31 + 1
    if (days > maxDays) throw validationError('DateRangeMaxSixMonths')
    const scope = buildComplaintScope(filters)
    return buildPeriodBuckets(granularity, filters.dateFrom, filters.dateTo).map((period) => {
        const localStart = granularity === 'monthly' ? `${period}-01` : period
        let localEnd: string
        if (granularity === 'monthly') {
            const next = new Date(`${localStart}T00:00:00.000Z`)
            next.setUTCMonth(next.getUTCMonth() + 1)
            localEnd = next.toISOString().slice(0, 10)
        } else {
            localEnd = nextCalendarDate(localStart, granularity === 'weekly' ? 7 : 1)
        }
        // Clip actual instants, not label dates, to preserve local boundaries across offset changes.
        const start = Math.max(scope.start.getTime(), parseDateOnlyInTz(localStart, scope.timezone).getTime())
        const end = Math.min(scope.end.getTime(), parseDateOnlyInTz(localEnd, scope.timezone).getTime())
        return { period, startUtc: utcSqlDate(new Date(start)), endUtc: utcSqlDate(new Date(end)) }
    })
}

/**
 * Build a bound UNION ALL table for one trend query rather than a request per period.
 * DATETIME casts make UTC boundaries temporal values for range joins. Empty intervals
 * are omitted from SQL, while their labels remain available for application zero-filling.
 *
 * @param periods - Calendar intervals from an already range-limited report request.
 * @returns Derived-table SQL and named replacements; SQL is empty if no interval has duration.
 */
export function buildPeriodTable(periods: ComplaintPeriod[]) {
    const replacements: Record<string, unknown> = {}
    const selects = periods.filter((bucket) => bucket.startUtc < bucket.endUtc).map((bucket, index) => {
        replacements[`period${index}`] = bucket.period
        replacements[`bucketStart${index}`] = bucket.startUtc
        replacements[`bucketEnd${index}`] = bucket.endUtc
        return `SELECT :period${index} AS period,
            CAST(:bucketStart${index} AS DATETIME(3)) AS startUtc,
            CAST(:bucketEnd${index} AS DATETIME(3)) AS endUtc`
    })
    return { sql: selects.join(' UNION ALL '), replacements }
}

// Missing accessory units stay unknown; they are never inferred from current master data or PCS.
export const accessoryUomExpression = "NULLIF(TRIM(oi.snapUnitOfMeasure), '')"
// Panel identity uses the concrete Item code, while Accessories retain the master-code snapshot.
export const productCodeExpression = `CASE WHEN oi.category = 'PANEL'
    THEN NULLIF(TRIM(oi.itemCode), '') ELSE NULLIF(TRIM(oi.snapProductCode), '') END`
// Canonical Panel variants merge historical missing bindings; incomplete rows stay isolated.
// Accessory UOM is part of the key, with distinct missing/value prefixes to avoid collisions.
export const productKeyExpression = `CASE WHEN oi.category = 'PANEL' THEN
    CASE WHEN oi.lengthMm IS NOT NULL THEN CONCAT('PANEL:', oi.ProductMasterId, ':', oi.lengthMm)
         WHEN oi.ItemId IS NOT NULL THEN CONCAT('PANEL:ITEM:', oi.ItemId)
         ELSE CONCAT('PANEL:ORDER_ITEM:', oi.id) END
    ELSE CONCAT('ACCESSORY:', oi.ProductMasterId, ':',
        CASE WHEN ${accessoryUomExpression} IS NULL THEN 'MISSING'
             ELSE CONCAT('UOM:', ${accessoryUomExpression}) END) END`
