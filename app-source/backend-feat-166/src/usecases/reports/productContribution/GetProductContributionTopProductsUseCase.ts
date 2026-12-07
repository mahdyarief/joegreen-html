import { validate } from '../../../helpers/ZodHelper'
import {
    ProductContributionTopProductsQuerySchema,
    ProductContributionTopProductsQueryDto,
} from '../../../schemas/ProductContributionReportSchema'
import { REPORT } from '../../../constants/AppConstants'
import { buildBaseWhereClause } from './ProductContributionQueryHelper'
import { buildMetricSelect, querySelect, resolveDateRange, toNumber, round2 } from '../helpers/ReportQueryHelper'

interface TopProductRow {
    productCode: string
    productName: string
    value: number
    percentage: number
}

interface TopProductsResult {
    items: TopProductRow[]
    others: {
        productCode: string
        productName: string
        value: number
        percentage: number
    } | null
}

export class GetProductContributionTopProductsUseCase {
    /**
     * Execute top products report query.
     *
     * @param query - Raw query params
     * @returns Top products by selected metric
     */
    async execute(query: unknown): Promise<TopProductsResult> {
        // 1) Validate query params
        const dto = validate(ProductContributionTopProductsQuerySchema, query) as ProductContributionTopProductsQueryDto

        // 2) Resolve date range + build filters
        const { startUtc, endUtc } = resolveDateRange(dto.dateFrom, dto.dateTo, dto.timezone)
        const { joinProject, joinOrderItem, whereClause, replacements } = buildBaseWhereClause({
            startUtc,
            endUtc,
            CustomerId: dto.CustomerId,
            requireItemId: false,
        })

        // 3) Select metric aggregation
        const metricSelect = buildMetricSelect(dto.metric, 'value')

        // 4) Query top N products by metric
        const querySql = `
            SELECT
                MIN(pm.code) AS productCode,
                MIN(pm.name) AS productName,
                ${metricSelect}
            FROM tb_order o
            ${joinOrderItem}
            ${joinProject}
            JOIN tb_product_master pm ON pm.id = oi.ProductMasterId
            WHERE ${whereClause}
            GROUP BY oi.ProductMasterId
            ORDER BY value DESC
            LIMIT :limit
        `

        const totalMetricSelect = buildMetricSelect(dto.metric, 'totalValue')

        const totalMetricQuery = `
            SELECT ${totalMetricSelect}
            FROM tb_order o
            ${joinOrderItem}
            ${joinProject}
            WHERE ${whereClause}
        `

        // 5) Execute top items + total metric in parallel
        const [rows, [totalRow]] = await Promise.all([
            querySelect<{ productCode: string; productName: string; value: number }>(
                querySql,
                { ...replacements, limit: dto.limit }
            ),
            querySelect<{ totalValue: number }>(totalMetricQuery, replacements),
        ])

        const totalMetricValue = toNumber(totalRow?.totalValue, 0)

        // 6) Normalize response values + compute percentages
        const items: TopProductRow[] = rows.map((row) => {
            const value = dto.metric === REPORT.PRODUCT_CONTRIBUTION.METRIC.PIECES
                ? toNumber(row.value, 0)
                : round2(toNumber(row.value, 0))

            const percentage = totalMetricValue > 0
                ? round2((value / totalMetricValue) * 100)
                : 0

            return {
                productCode: row.productCode,
                productName: row.productName,
                value,
                percentage,
            }
        })

        const itemsSum = items.reduce((acc, item) => acc + item.value, 0)
        const othersValue = round2(Math.max(totalMetricValue - itemsSum, 0))
        const othersPercentage = totalMetricValue > 0
            ? round2((othersValue / totalMetricValue) * 100)
            : 0

        return {
            items,
            others: othersValue > 0
                ? { productCode: 'OTHERS', productName: 'Others', value: othersValue, percentage: othersPercentage }
                : null,
        }
    }
}

export const getProductContributionTopProductsUseCase = new GetProductContributionTopProductsUseCase()
