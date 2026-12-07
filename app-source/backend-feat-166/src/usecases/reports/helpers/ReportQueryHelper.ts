/**
 * Shared helpers for report queries
 */
import { QueryTypes } from 'sequelize'
import { BUSINESS_TZ, toUtcRangeFromDateOnly } from '../../../helpers/TimeHelper'

interface DateRangeResult {
    startUtc: string
    endUtc: string
    timezone: string
}

interface MonthlyBucket {
    year: number
    month: number
    period: string
}

export const resolveTimezone = (timezone?: string): string => {
    return timezone || BUSINESS_TZ()
}

/**
 * Resolve date-only range into UTC ISO bounds.
 *
 * @param dateFrom - Start date (YYYY-MM-DD)
 * @param dateTo - End date (YYYY-MM-DD)
 * @param timezone - Optional IANA timezone override
 * @returns UTC start/end and resolved timezone
 */
export const resolveDateRange = (dateFrom: string, dateTo: string, timezone?: string): DateRangeResult => {
    const tz = resolveTimezone(timezone)
    const { startUtc } = toUtcRangeFromDateOnly(dateFrom, tz)
    const { endUtc } = toUtcRangeFromDateOnly(dateTo, tz)
    return { startUtc, endUtc, timezone: tz }
}

/**
 * Coerce to number with fallback.
 *
 * @param value - Input value
 * @param fallback - Default if NaN/null
 */
export const toNumber = (value: any, fallback = 0): number => {
    if (value === null || value === undefined) return fallback
    const num = Number(value)
    return Number.isNaN(num) ? fallback : num
}

/**
 * Round to 2 decimals.
 *
 * @param value - Input number
 */
export const round2 = (value: number): number => {
    return Math.round(value * 100) / 100
}

/**
 * Execute a SELECT query with replacements.
 *
 * @param sql - SQL text
 * @param replacements - Named parameters
 */
export const querySelect = async <T = any>(sql: string, replacements: Record<string, any>): Promise<T[]> => {
    const { sequelize } = DB_PRIMARY
    return sequelize.query<T>(sql, {
        type: QueryTypes.SELECT,
        replacements,
        // logging: console.log,
    })
}

/**
 * Build inclusive monthly buckets between two date-only values.
 *
 * @param dateFrom - Start date (`YYYY-MM-DD`)
 * @param dateTo - End date (`YYYY-MM-DD`)
 * @returns Array of monthly buckets in ascending order
 */
export const buildMonthlyBuckets = (dateFrom: string, dateTo: string): MonthlyBucket[] => {
    const [fromYear, fromMonth] = dateFrom.split('-').map(Number)
    const [toYear, toMonth] = dateTo.split('-').map(Number)

    const buckets: MonthlyBucket[] = []
    let year = fromYear
    let month = fromMonth

    while (year < toYear || (year === toYear && month <= toMonth)) {
        const period = `${year}-${String(month).padStart(2, '0')}`
        buckets.push({ year, month, period })

        month += 1
        if (month > 12) {
            month = 1
            year += 1
        }
    }

    return buckets
}

/**
 * Build metric aggregation SQL for m2 or pieces.
 *
 * @param metric - Metric type
 * @param alias - SQL alias for the aggregation result
 */
export const buildMetricSelect = (metric: string, alias: string) => {
    return metric === 'pieces'
        ? `SUM(oi.quantity) AS ${alias}`
        : `SUM(
            CASE
                WHEN oi.snapWidthMm IS NOT NULL AND oi.lengthMm IS NOT NULL
                THEN (oi.snapWidthMm / 1000) * (oi.lengthMm / 1000) * oi.quantity
                ELSE 0
            END
          ) AS ${alias}`
}
