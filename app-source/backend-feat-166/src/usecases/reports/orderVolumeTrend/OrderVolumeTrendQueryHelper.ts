/**
 * Shared helpers for Order Volume & Trend reports
 */
import { ORDER, PRODUCT_MASTER } from '../../../constants/AppConstants'

interface BaseWhereResult {
    whereClause: string
    replacements: Record<string, any>
}

/**
 * Build reusable SQL filter clauses for Order Volume & Trend reports.
 *
 * @param options - Filter options.
 * @param options.startUtc - Start UTC datetime bound (inclusive).
 * @param options.endUtc - End UTC datetime bound (inclusive).
 * @param options.CustomerId - Optional customer filter.
 * @param options.ProductMasterId - Optional product filter at order-existence level.
 * @param options.requirePanelExists - Whether to enforce panel-item existence via EXISTS clause.
 * @returns SQL where clause and named replacements map.
 */
export const buildBaseWhereClause = (options: {
    startUtc: string
    endUtc: string
    CustomerId?: string
    ProductMasterId?: string
    requirePanelExists?: boolean
}): BaseWhereResult => {
    const where: string[] = []
    const replacements: Record<string, any> = {
        status: ORDER.STATUS.ORDER_CONFIRMED,
        panelCategory: PRODUCT_MASTER.CATEGORY.PANEL,
        startUtc: options.startUtc,
        endUtc: options.endUtc,
    }

    where.push('o.status = :status')
    where.push('o.createdAt BETWEEN :startUtc AND :endUtc')

    const requirePanelExists = options.requirePanelExists !== false
    if (requirePanelExists) {
        // Ensure order has at least one PANEL item
        where.push(`
            EXISTS (
                SELECT 1
                FROM tb_order_item oi_panel
                WHERE oi_panel.OrderId = o.id
                  AND oi_panel.category = :panelCategory
            )
        `)
    }

    if (options.CustomerId) {
        where.push(`
            EXISTS (
                SELECT 1
                FROM tb_project p_filter
                WHERE p_filter.id = o.ProjectId
                  AND p_filter.deletedAt IS NULL
                  AND p_filter.CustomerId = :CustomerId
            )
        `)
        replacements.CustomerId = options.CustomerId
    }

    if (options.ProductMasterId) {
        where.push(`
            EXISTS (
                SELECT 1
                FROM tb_order_item oi_filter
                WHERE oi_filter.OrderId = o.id
                  AND oi_filter.category = :panelCategory
                  AND oi_filter.ProductMasterId = :ProductMasterId
            )
        `)
        replacements.ProductMasterId = options.ProductMasterId
    }

    return {
        whereClause: where.map((w) => `(${w.trim()})`).join(' AND '),
        replacements,
    }
}

/**
 * Build SQL expression that groups datetime into period buckets.
 *
 * Weekly bucket uses Monday as start-of-week.
 *
 * @param granularity - Bucket granularity (`daily`, `weekly`, `monthly`).
 * @param datetimeExpr - SQL datetime expression in UTC.
 * @returns SQL expression string that produces a normalized period key.
 */
export const buildPeriodExpression = (granularity: 'daily' | 'weekly' | 'monthly', datetimeExpr = 'o.createdAt') => {
    // TODO(timezone): enable dynamic timezone bucketing when needed.
    // Uncomment below and replace current tzExpr assignment:
    // const tzExpr = `COALESCE(
    //     CONVERT_TZ(${datetimeExpr}, '+00:00', :timezone),
    //     DATE_ADD(${datetimeExpr}, INTERVAL 8 HOUR)
    // )`
    // Keep +08:00 fallback to preserve SG behavior if DB timezone tables are unavailable.

    const tzExpr = `DATE_ADD(${datetimeExpr}, INTERVAL 8 HOUR)`

    if (granularity === 'monthly') {
        return `DATE_FORMAT(${tzExpr}, '%Y-%m')`
    }

    if (granularity === 'weekly') {
        return `DATE_FORMAT(DATE_SUB(DATE(${tzExpr}), INTERVAL WEEKDAY(DATE(${tzExpr})) DAY), '%Y-%m-%d')`
    }

    return `DATE_FORMAT(DATE(${tzExpr}), '%Y-%m-%d')`
}

/**
 * Calculate inclusive calendar day count between two date-only values.
 *
 * @param dateFrom - Start date (`YYYY-MM-DD`).
 * @param dateTo - End date (`YYYY-MM-DD`).
 * @returns Number of days including both start and end dates.
 */
export const calcInclusiveDays = (dateFrom: string, dateTo: string): number => {
    const start = new Date(`${dateFrom}T00:00:00.000Z`)
    const end = new Date(`${dateTo}T00:00:00.000Z`)
    const diffMs = end.getTime() - start.getTime()
    return Math.floor(diffMs / 86400000) + 1
}

const DAY_MS = 86400000

/**
 * Parse date-only string (`YYYY-MM-DD`) into UTC Date at 00:00:00.
 */
const parseDateOnlyUtc = (dateOnly: string): Date => new Date(`${dateOnly}T00:00:00.000Z`)

/**
 * Format UTC Date into date-only string (`YYYY-MM-DD`).
 */
const formatDateOnlyUtc = (date: Date): string => {
    const year = date.getUTCFullYear()
    const month = String(date.getUTCMonth() + 1).padStart(2, '0')
    const day = String(date.getUTCDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

/**
 * Get Monday (start-of-week) for a UTC Date.
 */
const startOfWeekMondayUtc = (date: Date): Date => {
    const day = date.getUTCDay() // 0: Sunday ... 6: Saturday
    const diffToMonday = (day + 6) % 7 // Monday => 0
    return new Date(date.getTime() - diffToMonday * DAY_MS)
}

/**
 * Build inclusive period buckets for trend responses.
 * - daily: YYYY-MM-DD
 * - weekly: Monday date (YYYY-MM-DD)
 * - monthly: YYYY-MM
 */
export const buildPeriodBuckets = (
    granularity: 'daily' | 'weekly' | 'monthly',
    dateFrom: string,
    dateTo: string
): string[] => {
    const fromDate = parseDateOnlyUtc(dateFrom)
    const toDate = parseDateOnlyUtc(dateTo)

    if (granularity === 'daily') {
        const buckets: string[] = []
        for (let ts = fromDate.getTime(); ts <= toDate.getTime(); ts += DAY_MS) {
            buckets.push(formatDateOnlyUtc(new Date(ts)))
        }
        return buckets
    }

    if (granularity === 'weekly') {
        const buckets: string[] = []
        let cursor = startOfWeekMondayUtc(fromDate)
        const end = startOfWeekMondayUtc(toDate).getTime()
        while (cursor.getTime() <= end) {
            buckets.push(formatDateOnlyUtc(cursor))
            cursor = new Date(cursor.getTime() + 7 * DAY_MS)
        }
        return buckets
    }

    const buckets: string[] = []
    let year = fromDate.getUTCFullYear()
    let month = fromDate.getUTCMonth() + 1
    const toYear = toDate.getUTCFullYear()
    const toMonth = toDate.getUTCMonth() + 1

    while (year < toYear || (year === toYear && month <= toMonth)) {
        buckets.push(`${year}-${String(month).padStart(2, '0')}`)
        month += 1
        if (month > 12) {
            month = 1
            year += 1
        }
    }

    return buckets
}
