import { validate } from '../../../helpers/ZodHelper'
import {
    OrderVolumeTrendSummaryQueryDto,
    OrderVolumeTrendSummaryQuerySchema,
} from '../../../schemas/OrderVolumeTrendReportSchema'
import { buildMetricSelect, querySelect, resolveDateRange, round2, toNumber } from '../helpers/ReportQueryHelper'
import { buildBaseWhereClause, calcInclusiveDays } from './OrderVolumeTrendQueryHelper'

interface SummaryRow {
    totalOrders: number
    totalPieces: number
    totalM2: number
}

interface OrderVolumeTrendSummaryResult {
    totalOrders: number
    totalM2: number
    totalPieces: number
    avgOrdersPerDay: number
}

export class GetOrderVolumeTrendSummaryUseCase {
    /**
     * Build summary metrics for Order Volume & Trend dashboard.
     *
     * @param query - Raw request query params.
     * @returns Summary metrics (`totalOrders`, `totalM2`, `totalPieces`, `avgOrdersPerDay`).
     */
    async execute(query: unknown): Promise<OrderVolumeTrendSummaryResult> {
        // 1) Validate query params
        const dto = validate(OrderVolumeTrendSummaryQuerySchema, query) as OrderVolumeTrendSummaryQueryDto

        // 2) Resolve UTC date range and shared filters
        const { startUtc, endUtc } = resolveDateRange(dto.dateFrom, dto.dateTo, dto.timezone)
        const { whereClause, replacements } = buildBaseWhereClause({
            startUtc,
            endUtc,
            CustomerId: dto.CustomerId,
            ProductMasterId: dto.ProductMasterId,
            requirePanelExists: false,
        })

        // 3) Build aggregate query (orders + pieces + m2)
        const summaryQuery = `
            SELECT
                COUNT(DISTINCT o.id) AS totalOrders,
                ${buildMetricSelect('pieces', 'totalPieces')},
                ${buildMetricSelect('m2', 'totalM2')}
            FROM tb_order o
            JOIN tb_order_item oi ON oi.OrderId = o.id AND oi.category = :panelCategory
            WHERE ${whereClause}
        `

        // 4) Execute query
        const [row] = await querySelect<SummaryRow>(summaryQuery, replacements)

        // 5) Normalize numbers
        const totalOrders = toNumber(row?.totalOrders, 0)
        const totalPieces = toNumber(row?.totalPieces, 0)
        const totalM2 = round2(toNumber(row?.totalM2, 0))

        // 6) Calculate average orders per inclusive calendar day
        const daysInclusive = Math.max(calcInclusiveDays(dto.dateFrom, dto.dateTo), 1)
        const avgOrdersPerDay = round2(totalOrders / daysInclusive)

        // 7) Return normalized payload
        return {
            totalOrders,
            totalM2,
            totalPieces,
            avgOrdersPerDay,
        }
    }
}

export const getOrderVolumeTrendSummaryUseCase = new GetOrderVolumeTrendSummaryUseCase()
