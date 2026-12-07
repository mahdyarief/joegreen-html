import { validate } from '../../../helpers/ZodHelper'
import { REPORT } from '../../../constants/AppConstants'
import {
    OrderVolumeTrendHistoryQueryDto,
    OrderVolumeTrendHistoryQuerySchema,
} from '../../../schemas/OrderVolumeTrendReportSchema'
import { buildMetricSelect, querySelect, resolveDateRange, round2, toNumber } from '../helpers/ReportQueryHelper'
import { buildBaseWhereClause } from './OrderVolumeTrendQueryHelper'

interface HistoryRow {
    id: number
    orderCode: string
    orderDate: string | Date
    customerId: string
    customerCompany: string
    customerName: string
    projectId: string
    projectName: string
    projectCode: string
    totalM2: number
    totalPieces: number
    status: string
    deliveryStartDate: string
    deliveryEndDate: string
}

interface OrderVolumeTrendHistoryRecord {
    id: number
    orderCode: string
    orderDate: string | Date
    customer: {
        id: string
        company: string
        name: string
    }
    project: {
        id: string
        name: string
        code: string
    }
    products: string[]
    totalM2: number
    totalPieces: number
    status: string
    deliveryStartDate: string
    deliveryEndDate: string
}

interface OrderVolumeTrendHistoryResult {
    count: number
    records: OrderVolumeTrendHistoryRecord[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListOrderVolumeTrendHistoryUseCase {
    /**
     * Build paginated order history for Order Volume & Trend dashboard.
     *
     * @param query - Raw request query params.
     * @returns Paginated history records with nested customer/project metadata.
     */
    async execute(query: unknown): Promise<OrderVolumeTrendHistoryResult> {
        // 1) Validate query params
        const dto = validate(OrderVolumeTrendHistoryQuerySchema, query) as OrderVolumeTrendHistoryQueryDto

        // 2) Resolve UTC date range and shared filters
        const { startUtc, endUtc } = resolveDateRange(dto.dateFrom, dto.dateTo, dto.timezone)
        const { whereClause, replacements } = buildBaseWhereClause({
            startUtc,
            endUtc,
            CustomerId: dto.CustomerId,
            ProductMasterId: dto.ProductMasterId,
            requirePanelExists: false,
        })

        // 3) Build page aggregate query per order (without GROUP_CONCAT)
        const pageQuery = `
            SELECT
                o.id AS id,
                o.orderCode AS orderCode,
                o.createdAt AS orderDate,
                c.id AS customerId,
                c.company AS customerCompany,
                c.name AS customerName,
                p.id AS projectId,
                p.name AS projectName,
                p.code AS projectCode,
                ${buildMetricSelect('m2', 'totalM2')},
                ${buildMetricSelect('pieces', 'totalPieces')},
                o.status AS status,
                o.deliveryStartDate AS deliveryStartDate,
                o.deliveryEndDate AS deliveryEndDate
            FROM tb_order o
            JOIN tb_project p ON p.id = o.ProjectId
            JOIN tb_customer c ON c.id = p.CustomerId
            JOIN tb_order_item oi ON oi.OrderId = o.id AND oi.category = :panelCategory
            WHERE ${whereClause}
            GROUP BY o.id
        `

        // 4) Resolve safe sorting and pagination
        const sortMap: Record<string, string> = {
            [REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.ORDER_CODE]: 'orderCode',
            [REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.ORDER_DATE]: 'orderDate',
            [REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.CUSTOMER_COMPANY]: 'customerCompany',
            [REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.PROJECT_NAME]: 'projectName',
            [REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.TOTAL_M2]: 'totalM2',
            [REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.TOTAL_PIECES]: 'totalPieces',
            [REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.STATUS]: 'status',
            [REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.DELIVERY_START_DATE]: 'deliveryStartDate',
            [REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.DELIVERY_END_DATE]: 'deliveryEndDate',
        }

        const orderBy = sortMap[dto.sortBy] || 'orderDate'
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        // 5) Fetch count and paginated rows in parallel
        const [[countRow], rows] = await Promise.all([
            querySelect<{ count: number }>(
                `SELECT COUNT(*) AS count FROM tb_order o WHERE ${whereClause}`,
                replacements
            ),
            querySelect<HistoryRow>(
                `SELECT * FROM (${pageQuery}) t ORDER BY ${orderBy} ${dto.sortOrder} LIMIT :limit OFFSET :offset`,
                {
                    ...replacements,
                    limit: pageSize,
                    offset,
                }
            ),
        ])

        // 6) Fetch product names only for rows in current page
        const orderIds = rows.map((row) => row.id)
        const productMap = new Map<number, string[]>()

        if (orderIds.length > 0) {
            const productRows = await querySelect<{ id: number; productNames: string | null }>(
                `
                SELECT
                    oi.OrderId AS id,
                    GROUP_CONCAT(DISTINCT oi.snapProductName ORDER BY oi.snapProductName SEPARATOR '|||') AS productNames
                FROM tb_order_item oi
                WHERE oi.OrderId IN (:orderIds)
                  AND oi.category = :panelCategory
                GROUP BY oi.OrderId
                `,
                {
                    orderIds,
                    panelCategory: replacements.panelCategory,
                }
            )

            for (const item of productRows) {
                const products = item.productNames
                    ? item.productNames.split('|||').filter((name) => name.trim().length > 0)
                    : []
                productMap.set(Number(item.id), products)
            }
        }

        // 7) Normalize records and map nested objects
        const records: OrderVolumeTrendHistoryRecord[] = rows.map((row) => ({
            id: Number(row.id),
            orderCode: row.orderCode,
            orderDate: row.orderDate,
            customer: {
                id: row.customerId,
                company: row.customerCompany,
                name: row.customerName,
            },
            project: {
                id: row.projectId,
                name: row.projectName,
                code: row.projectCode,
            },
            products: productMap.get(Number(row.id)) || [],
            totalM2: round2(toNumber(row.totalM2, 0)),
            totalPieces: toNumber(row.totalPieces, 0),
            status: row.status,
            deliveryStartDate: row.deliveryStartDate,
            deliveryEndDate: row.deliveryEndDate,
        }))

        // 8) Build pagination metadata
        const count = toNumber(countRow?.count, 0)
        const pageNum = Math.ceil(count / pageSize)

        // 9) Return paginated payload
        return {
            count,
            records,
            page: dto.page,
            pageSize,
            pageNum,
        }
    }
}

export const listOrderVolumeTrendHistoryUseCase = new ListOrderVolumeTrendHistoryUseCase()
