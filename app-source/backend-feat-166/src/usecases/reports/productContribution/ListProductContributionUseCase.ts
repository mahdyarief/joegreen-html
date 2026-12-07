import { validate } from '../../../helpers/ZodHelper'
import {
    ProductContributionListQuerySchema,
    ProductContributionListQueryDto,
} from '../../../schemas/ProductContributionReportSchema'
import { REPORT } from '../../../constants/AppConstants'
import { buildBaseWhereClause } from './ProductContributionQueryHelper'
import { buildMetricSelect, querySelect, resolveDateRange, toNumber, round2 } from '../helpers/ReportQueryHelper'

interface ProductContributionRecord {
    itemCode: string
    productName: string
    totalOrders: number
    totalM2: number
    totalPieces: number
    contributionPercentage: number
}

interface ProductContributionListResult {
    count: number
    records: ProductContributionRecord[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListProductContributionUseCase {
    /**
     * Execute product contribution list query.
     *
     * @param query - Raw query params
     * @returns Paginated list with contribution percentage
     */
    async execute(query: unknown): Promise<ProductContributionListResult> {
        // 1) Validate query params
        const dto = validate(ProductContributionListQuerySchema, query) as ProductContributionListQueryDto

        // 2) Resolve date range + build filters
        const { startUtc, endUtc } = resolveDateRange(dto.dateFrom, dto.dateTo, dto.timezone)
        const { joinProject, joinOrderItem, whereClause, replacements } = buildBaseWhereClause({
            startUtc,
            endUtc,
            CustomerId: dto.CustomerId,
            requireItemId: true
        })

        // 3) Base aggregation per item
        const baseQuery = `
            SELECT
                MIN(COALESCE(oi.itemCode, oi.snapProductCode)) AS itemCode,
                MIN(oi.snapProductName) AS productName,
                COUNT(DISTINCT o.id) AS totalOrders,
                ${buildMetricSelect('pieces', 'totalPieces')},
                ${buildMetricSelect('m2', 'totalM2')}
            FROM tb_order o
            ${joinOrderItem}
            ${joinProject}
            WHERE ${whereClause}
            GROUP BY oi.ItemId
        `

        // 4) Pagination + sorting
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const defaultSortBy = dto.metric === REPORT.PRODUCT_CONTRIBUTION.METRIC.PIECES
            ? 'totalPieces'
            : 'totalM2'

        const sortBy = dto.sortBy || defaultSortBy
        const sortOrder = dto.sortOrder

        const sortMap: Record<string, string> = {
            totalOrders: 'totalOrders',
            totalM2: 'totalM2',
            totalPieces: 'totalPieces',
            productName: 'productName',
            itemCode: 'itemCode',
        }

        const orderBy = sortMap[sortBy] || defaultSortBy

        // 5) Total metric for contribution percentage
        const totalMetricSelect = buildMetricSelect(dto.metric, 'totalValue')

        const totalMetricQuery = `
            SELECT ${totalMetricSelect}
            FROM tb_order o
            ${joinOrderItem}
            ${joinProject}
            WHERE ${whereClause}
        `

        // 6) Execute count, list, and total metric in parallel
        const [[countRow], rows, [totalMetricRow]] = await Promise.all([
            querySelect<{ count: number }>(
                `SELECT COUNT(*) AS count FROM (${baseQuery}) t`,
                replacements
            ),
            querySelect<any>(
                `SELECT * FROM (${baseQuery}) t ORDER BY ${orderBy} ${sortOrder} LIMIT :limit OFFSET :offset`,
                { ...replacements, limit: pageSize, offset }
            ),
            querySelect<{ totalValue: number }>(totalMetricQuery, replacements),
        ])

        // 7) Normalize rows + compute contribution %
        const totalMetricValue = toNumber(totalMetricRow?.totalValue, 0)

        const records: ProductContributionRecord[] = rows.map((row: any) => {
            const totalOrders = toNumber(row.totalOrders, 0)
            const totalPieces = toNumber(row.totalPieces, 0)
            const totalM2 = round2(toNumber(row.totalM2, 0))

            const metricValue = dto.metric === REPORT.PRODUCT_CONTRIBUTION.METRIC.PIECES
                ? totalPieces
                : totalM2

            const contributionPercentage = totalMetricValue > 0
                ? round2((metricValue / totalMetricValue) * 100)
                : 0

            return {
                itemCode: row.itemCode,
                productName: row.productName,
                totalOrders,
                totalM2,
                totalPieces,
                contributionPercentage,
            }
        })

        const count = toNumber(countRow?.count, 0)
        const pageNum = Math.ceil(count / pageSize)

        // 8) Return paginated response
        return {
            count,
            records,
            page: dto.page,
            pageSize,
            pageNum,
        }
    }
}

export const listProductContributionUseCase = new ListProductContributionUseCase()
