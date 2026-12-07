/**
 * Shared helpers for Customer Activity reports
 */
import { endOfDayInTz } from '../../../helpers/TimeHelper'
import { resolveTimezone } from '../helpers/ReportQueryHelper'
import { REPORT } from '../../../constants/AppConstants'

/**
 * Build base SQL where clause for report queries.
 *
 * @param options - Filter options
 * @returns whereClause string + replacements for Sequelize
 */
export const buildBaseWhereClause = (options: {
    startUtc: string
    endUtc: string
    status?: string
    ProductMasterId?: string
    CustomerId?: string
}) => {
    const where: string[] = []
    const replacements: Record<string, any> = {
        startUtc: options.startUtc,
        endUtc: options.endUtc,
    }

    where.push('o.createdAt BETWEEN :startUtc AND :endUtc')

    if (options.status) {
        where.push('o.status = :status')
        replacements.status = options.status
    }

    if (options.ProductMasterId) {
        where.push('oi.ProductMasterId = :ProductMasterId')
        replacements.ProductMasterId = options.ProductMasterId
    }

    // Customer activity reports must only count active customers.
    where.push('c.deletedAt IS NULL')
    where.push('p.deletedAt IS NULL')

    if (options.CustomerId) {
        where.push('p.CustomerId = :CustomerId')
        replacements.CustomerId = options.CustomerId
    }

    return { whereClause: where.join(' AND '), replacements }
}

/**
 * Compute activity status based on last order date.
 *
 * @param lastOrderDate - Last order date
 * @param dateTo - End of requested range (YYYY-MM-DD)
 * @param atRiskDays - Threshold days
 * @param timezone - Optional timezone override
 */
export const computeAtRiskStatus = (lastOrderDate: Date | string | null, dateTo: string, atRiskDays: number, timezone?: string) => {
    if (!lastOrderDate) return REPORT.CUSTOMER_ACTIVITY.STATUS.AT_RISK

    const tz = resolveTimezone(timezone)
    const endOfRange = endOfDayInTz(dateTo, tz)
    const threshold = new Date(endOfRange.getTime())
    threshold.setDate(threshold.getDate() - atRiskDays)

    const lastDate = new Date(lastOrderDate)
    return lastDate >= threshold
        ? REPORT.CUSTOMER_ACTIVITY.STATUS.ACTIVE
        : REPORT.CUSTOMER_ACTIVITY.STATUS.AT_RISK
}
