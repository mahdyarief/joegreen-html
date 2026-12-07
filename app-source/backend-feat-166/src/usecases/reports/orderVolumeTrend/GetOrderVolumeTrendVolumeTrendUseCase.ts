import { validate } from '../../../helpers/ZodHelper'
import { REPORT } from '../../../constants/AppConstants'
import {
    OrderVolumeTrendVolumeTrendQueryDto,
    OrderVolumeTrendVolumeTrendQuerySchema,
} from '../../../schemas/OrderVolumeTrendReportSchema'
import { buildMetricSelect, querySelect, resolveDateRange, round2, toNumber } from '../helpers/ReportQueryHelper'
import { buildBaseWhereClause, buildPeriodBuckets, buildPeriodExpression } from './OrderVolumeTrendQueryHelper'

interface VolumeTrendRow {
    period: string
    value: number
}

interface VolumeTrendResult {
    records: Array<{ period: string; value: number }>
}

export class GetOrderVolumeTrendVolumeTrendUseCase {
    /**
     * Build volume trend grouped by selected granularity and metric.
     *
     * @param query - Raw request query params.
     * @returns Trend records with `period` and aggregated `value`.
     */
    async execute(query: unknown): Promise<VolumeTrendResult> {
        // 1) Validate query params
        const dto = validate(OrderVolumeTrendVolumeTrendQuerySchema, query) as OrderVolumeTrendVolumeTrendQueryDto

        // 2) Resolve UTC date range and shared filters
        const { startUtc, endUtc, timezone } = resolveDateRange(dto.dateFrom, dto.dateTo, dto.timezone)
        const { whereClause, replacements } = buildBaseWhereClause({
            startUtc,
            endUtc,
            CustomerId: dto.CustomerId,
            ProductMasterId: dto.ProductMasterId,
            requirePanelExists: false,
        })

        // 3) Build period and metric SQL fragments
        const periodExpr = buildPeriodExpression(dto.granularity, 'o.createdAt')
        const metricSql = buildMetricSelect(dto.metric, 'value')

        // 4) Build trend query (aggregate value per period)
        const querySql = `
            SELECT
                ${periodExpr} AS period,
                ${metricSql}
            FROM tb_order o
            JOIN tb_order_item oi ON oi.OrderId = o.id AND oi.category = :panelCategory
            WHERE ${whereClause}
            GROUP BY period
            ORDER BY period ASC
        `

        // 5) Execute query
        const rows = await querySelect<VolumeTrendRow>(querySql, {
            ...replacements,
            timezone,
        })

        // 6) Zero-fill missing periods for stable charts.
        const valueByPeriod = new Map<string, number>(
            rows.map((row) => [row.period, toNumber(row.value, 0)])
        )
        const periods = buildPeriodBuckets(dto.granularity, dto.dateFrom, dto.dateTo)
        const records = periods.map((period) => {
            const rawValue = valueByPeriod.get(period) ?? 0
            return {
                period,
                value: dto.metric === REPORT.ORDER_VOLUME_TREND.METRIC.PIECES ? rawValue : round2(rawValue),
            }
        })

        // 7) Return result
        return { records }
    }
}

export const getOrderVolumeTrendVolumeTrendUseCase = new GetOrderVolumeTrendVolumeTrendUseCase()
