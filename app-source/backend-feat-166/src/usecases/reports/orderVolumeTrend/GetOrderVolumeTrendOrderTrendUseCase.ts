import { validate } from '../../../helpers/ZodHelper'
import {
    OrderVolumeTrendOrderTrendQueryDto,
    OrderVolumeTrendOrderTrendQuerySchema,
} from '../../../schemas/OrderVolumeTrendReportSchema'
import { querySelect, resolveDateRange, toNumber } from '../helpers/ReportQueryHelper'
import { buildBaseWhereClause, buildPeriodBuckets, buildPeriodExpression } from './OrderVolumeTrendQueryHelper'

interface OrderTrendRow {
    period: string
    value: number
}

interface OrderTrendResult {
    records: Array<{ period: string; value: number }>
}

export class GetOrderVolumeTrendOrderTrendUseCase {
    /**
     * Build order count trend grouped by selected granularity.
     *
     * @param query - Raw request query params.
     * @returns Trend records with `period` and order count `value`.
     */
    async execute(query: unknown): Promise<OrderTrendResult> {
        // 1) Validate query params
        const dto = validate(OrderVolumeTrendOrderTrendQuerySchema, query) as OrderVolumeTrendOrderTrendQueryDto

        // 2) Resolve UTC date range and shared filters
        const { startUtc, endUtc, timezone } = resolveDateRange(dto.dateFrom, dto.dateTo, dto.timezone)
        const { whereClause, replacements } = buildBaseWhereClause({
            startUtc,
            endUtc,
            CustomerId: dto.CustomerId,
            ProductMasterId: dto.ProductMasterId,
        })

        // 3) Build period expression by granularity
        const periodExpr = buildPeriodExpression(dto.granularity, 'o.createdAt')

        // 4) Build trend query (count orders per period)
        const querySql = `
            SELECT
                ${periodExpr} AS period,
                COUNT(*) AS value
            FROM tb_order o
            WHERE ${whereClause}
            GROUP BY period
            ORDER BY period ASC
        `

        // 5) Execute query
        const rows = await querySelect<OrderTrendRow>(querySql, {
            ...replacements,
            timezone,
        })

        // 6) Zero-fill missing periods for stable charts
        const valueByPeriod = new Map<string, number>(
            rows.map((row) => [row.period, toNumber(row.value, 0)])
        )
        const periods = buildPeriodBuckets(dto.granularity, dto.dateFrom, dto.dateTo)

        return {
            records: periods.map((period) => ({
                period,
                value: valueByPeriod.get(period) ?? 0,
            })),
        }
    }
}

export const getOrderVolumeTrendOrderTrendUseCase = new GetOrderVolumeTrendOrderTrendUseCase()
