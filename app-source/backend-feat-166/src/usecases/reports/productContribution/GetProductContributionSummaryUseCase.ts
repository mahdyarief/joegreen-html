import { validate } from '../../../helpers/ZodHelper'
import {
    ProductContributionSummaryQuerySchema,
    ProductContributionSummaryQueryDto,
} from '../../../schemas/ProductContributionReportSchema'
import { buildBaseWhereClause } from './ProductContributionQueryHelper'
import { buildMetricSelect, querySelect, resolveDateRange, toNumber } from '../helpers/ReportQueryHelper'

interface ProductContributionSummaryResult {
    totalProductsOrdered: number
    topProductByM2: { productName: string } | null
    topProductByPieces: { productName: string } | null
}

export class GetProductContributionSummaryUseCase {
    /**
     * Execute summary report query.
     *
     * @param query - Raw query params
     * @returns Summary payload
     */
    async execute(query: unknown): Promise<ProductContributionSummaryResult> {
        // 1) Validate query params
        const dto = validate(ProductContributionSummaryQuerySchema, query) as ProductContributionSummaryQueryDto

        // 2) Resolve date range + build filters
        const { startUtc, endUtc } = resolveDateRange(dto.dateFrom, dto.dateTo, dto.timezone)
        const { joinProject, joinOrderItem, whereClause, replacements } = buildBaseWhereClause({
            startUtc,
            endUtc,
            CustomerId: dto.CustomerId,
            requireItemId: false,
        })

        // 3) Total distinct products (ProductMasterId)
        const totalProductsQuery = `
            SELECT COUNT(DISTINCT oi.ProductMasterId) AS totalProductsOrdered
            FROM tb_order o
            ${joinOrderItem}
            ${joinProject}
            WHERE ${whereClause}
        `

        // 4) Top product by total m2
        const topByM2Query = `
            SELECT MIN(pm.name) AS productName,
                   ${buildMetricSelect('m2', 'totalM2')}
            FROM tb_order o
            ${joinOrderItem}
            ${joinProject}
            JOIN tb_product_master pm ON pm.id = oi.ProductMasterId
            WHERE ${whereClause}
            GROUP BY oi.ProductMasterId
            ORDER BY totalM2 DESC
            LIMIT 1
        `

        // 5) Top product by total pieces
        const topByPiecesQuery = `
            SELECT MIN(pm.name) AS productName,
                   ${buildMetricSelect('pieces', 'totalPieces')}
            FROM tb_order o
            ${joinOrderItem}
            ${joinProject}
            JOIN tb_product_master pm ON pm.id = oi.ProductMasterId
            WHERE ${whereClause}
            GROUP BY oi.ProductMasterId
            ORDER BY totalPieces DESC
            LIMIT 1
        `

        // 6) Run queries in parallel
        const [[totalRow], [topM2], [topPieces]] = await Promise.all([
            querySelect<{ totalProductsOrdered: number }>(totalProductsQuery, replacements),
            querySelect<{ productName: string; totalM2: number }>(topByM2Query, replacements),
            querySelect<{ productName: string; totalPieces: number }>(topByPiecesQuery, replacements),
        ])

        // 7) Normalize response values
        return {
            totalProductsOrdered: toNumber(totalRow?.totalProductsOrdered, 0),
            topProductByM2: topM2
                ? { productName: topM2.productName }
                : null,
            topProductByPieces: topPieces
                ? { productName: topPieces.productName }
                : null,
        }
    }
}

export const getProductContributionSummaryUseCase = new GetProductContributionSummaryUseCase()
