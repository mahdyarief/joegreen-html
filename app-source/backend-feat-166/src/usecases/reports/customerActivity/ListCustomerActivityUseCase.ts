/**
 * ListCustomerActivityUseCase
 */
import { validate } from '../../../helpers/ZodHelper'
import { CustomerActivityListQuerySchema, CustomerActivityListQueryDto } from '../../../schemas/CustomerActivityReportSchema'
import { REPORT, CustomerActivityStatusType } from '../../../constants/AppConstants'
import {
    buildBaseWhereClause,
    computeAtRiskStatus,
} from './CustomerActivityQueryHelper'
import { querySelect, resolveDateRange, round2, toNumber } from '../helpers/ReportQueryHelper'
import { buildMetricSelect } from '../helpers/ReportQueryHelper'

interface CustomerActivityListRecord {
    id: string
    company: string
    name: string
    totalOrders: number
    totalM2: number
    totalPieces: number
    lastOrderDate: Date | string | null
    activityStatus: CustomerActivityStatusType
}

interface CustomerActivityListResult {
    count: number
    records: CustomerActivityListRecord[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListCustomerActivityUseCase {
    /**
     * Execute customer activity list report query.
     *
     * @param query - Raw query params
     * @returns Paginated customer activity list
     */
    async execute(query: unknown): Promise<CustomerActivityListResult> {
        // 1) Validate query params
        const dto = validate(CustomerActivityListQuerySchema, query) as CustomerActivityListQueryDto

        // 2) Resolve date range + build filters
        const { startUtc, endUtc, timezone } = resolveDateRange(dto.dateFrom, dto.dateTo, dto.timezone)
        const { whereClause, replacements } = buildBaseWhereClause({
            startUtc,
            endUtc,
            status: dto.status,
            ProductMasterId: dto.ProductMasterId,
        })

        // 4) Base aggregation per customer (panel-only)
        const baseQuery = `
            SELECT
                c.id AS id,
                c.company AS company,
                c.name AS name,
                COUNT(DISTINCT o.id) AS totalOrders,
                ${buildMetricSelect('pieces', 'totalPieces')},
                ${buildMetricSelect('m2', 'totalM2')},
                MAX(o.createdAt) AS lastOrderDate
            FROM tb_order o
            JOIN tb_order_item oi ON oi.OrderId = o.id AND oi.category = 'PANEL'
            JOIN tb_project p ON p.id = o.ProjectId
            JOIN tb_customer c ON c.id = p.CustomerId
            WHERE ${whereClause}
            GROUP BY c.id
        `

        // 5) Pagination + counts
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const sortBy = dto.sortBy
        const sortOrder = dto.sortOrder
        const sortMap: Record<string, string> = {
            lastOrderDate: 'lastOrderDate',
            totalOrders: 'totalOrders',
            totalM2: 'totalM2',
            totalPieces: 'totalPieces',
            company: 'company',
            name: 'name',
        }

        const orderBy = sortMap[sortBy] || 'lastOrderDate'

        const [[countRow], rows] = await Promise.all([
            querySelect<{ count: number }>(
                `SELECT COUNT(*) AS count FROM (${baseQuery}) t`,
                replacements
            ),
            // 6) Fetch paged records
            querySelect<any>(
                `SELECT * FROM (${baseQuery}) t ORDER BY ${orderBy} ${sortOrder} LIMIT :limit OFFSET :offset`,
                { ...replacements, limit: pageSize, offset }
            ),
        ])

        // 7) Normalize response values + compute at-risk
        const records: CustomerActivityListRecord[] = rows.map((row: any) => {
            const totalOrders = toNumber(row.totalOrders, 0)
            const totalPieces = toNumber(row.totalPieces, 0)
            const totalM2 = round2(toNumber(row.totalM2, 0))
            const lastOrderDate = row.lastOrderDate ? new Date(row.lastOrderDate) : null
            const activityStatus = computeAtRiskStatus(lastOrderDate, dto.dateTo, dto.atRiskDays, timezone) as CustomerActivityStatusType

            return {
                id: row.id,
                company: row.company,
                name: row.name,
                totalOrders,
                totalPieces,
                totalM2,
                lastOrderDate,
                activityStatus,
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

export const listCustomerActivityUseCase = new ListCustomerActivityUseCase()
