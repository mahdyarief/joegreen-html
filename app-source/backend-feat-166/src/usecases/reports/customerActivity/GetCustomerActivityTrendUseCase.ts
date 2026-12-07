/**
 * GetCustomerActivityTrendUseCase
 */
import { validate } from '../../../helpers/ZodHelper'
import { CustomerActivityTrendQuerySchema, CustomerActivityTrendQueryDto } from '../../../schemas/CustomerActivityReportSchema'
import { buildBaseWhereClause } from './CustomerActivityQueryHelper'
import { buildMonthlyBuckets, querySelect, resolveDateRange, toNumber } from '../helpers/ReportQueryHelper'

interface TrendRow {
    year: number
    month: number
    period: string
    value: number
}

interface TrendResultRow {
    year: number
    month: number
    value: number
}

export class GetCustomerActivityTrendUseCase {
    /**
     * Execute monthly order trend report query.
     *
     * @param query - Raw query params
     * @returns Monthly buckets with order counts
     */
    async execute(query: unknown): Promise<TrendResultRow[]> {
        // 1) Validate query params
        const dto = validate(CustomerActivityTrendQuerySchema, query) as CustomerActivityTrendQueryDto

        // 2) Resolve date range + build filters
        const { startUtc, endUtc, timezone } = resolveDateRange(dto.dateFrom, dto.dateTo, dto.timezone)
        const { whereClause, replacements } = buildBaseWhereClause({
            startUtc,
            endUtc,
            status: dto.status,
            ProductMasterId: dto.ProductMasterId,
            CustomerId: dto.CustomerId,
        })

        // 3) Aggregate orders per month (panel-only) using timezone-aware month bucket.
        // Fallback to SG fixed offset (+08:00) when CONVERT_TZ is unavailable.
        const localCreatedAtExpr = `
            COALESCE(
                CONVERT_TZ(o.createdAt, '+00:00', :timezone),
                DATE_ADD(o.createdAt, INTERVAL 8 HOUR)
            )
        `
        const rows = await querySelect<TrendRow>(
            `
            SELECT
                YEAR(${localCreatedAtExpr}) AS year,
                MONTH(${localCreatedAtExpr}) AS month,
                DATE_FORMAT(${localCreatedAtExpr}, '%Y-%m') AS period,
                COUNT(DISTINCT o.id) AS value
            FROM tb_order o
            JOIN tb_order_item oi ON oi.OrderId = o.id AND oi.category = 'PANEL'
            JOIN tb_project p ON p.id = o.ProjectId
            JOIN tb_customer c ON c.id = p.CustomerId
            WHERE ${whereClause}
            GROUP BY YEAR(${localCreatedAtExpr}), MONTH(${localCreatedAtExpr}), period
            ORDER BY year ASC, month ASC
            `,
            {
                ...replacements,
                timezone,
            }
        )

        // 4) Fill missing months with zero to keep chart timeline stable.
        const valueByPeriod = new Map<string, number>(
            rows.map((row) => [row.period, toNumber(row.value, 0)])
        )
        const buckets = buildMonthlyBuckets(dto.dateFrom, dto.dateTo)
        return buckets.map(({ year, month, period }) => ({
            year,
            month,
            value: valueByPeriod.get(period) ?? 0,
        }))
    }
}

export const getCustomerActivityTrendUseCase = new GetCustomerActivityTrendUseCase()
