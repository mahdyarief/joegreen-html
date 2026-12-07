/**
 * GetCustomerActivityTopCustomersUseCase
 */
import { validate } from '../../../helpers/ZodHelper'
import { CustomerActivityTopCustomersQuerySchema, CustomerActivityTopCustomersQueryDto } from '../../../schemas/CustomerActivityReportSchema'
import { buildBaseWhereClause } from './CustomerActivityQueryHelper'
import { querySelect, resolveDateRange, round2, toNumber } from '../helpers/ReportQueryHelper'
import { buildMetricSelect } from '../helpers/ReportQueryHelper'

interface CustomerActivityTopCustomerRow {
    id: string
    company: string
    name: string
    totalM2: number
    totalPieces: number
}

export class GetCustomerActivityTopCustomersUseCase {
    /**
     * Execute top customers report query.
     *
     * @param query - Raw query params
     * @returns Top customers with value for selected metric
     */
    async execute(query: unknown): Promise<Array<{ id: string; company: string; name: string; value: number }>> {
        // 1) Validate query params
        const dto = validate(CustomerActivityTopCustomersQuerySchema, query) as CustomerActivityTopCustomersQueryDto

        // 2) Resolve date range + build filters
        const { startUtc, endUtc } = resolveDateRange(dto.dateFrom, dto.dateTo, dto.timezone)
        const { whereClause, replacements } = buildBaseWhereClause({
            startUtc,
            endUtc,
            status: dto.status,
            ProductMasterId: dto.ProductMasterId,
        })

        // 4) Base aggregation per customer (panel-only)
        const metricSelect = dto.metric === 'pieces'
            ? buildMetricSelect('pieces', 'totalPieces')
            : buildMetricSelect('m2', 'totalM2')

        const baseQuery = `
            SELECT
                c.id AS id,
                c.company AS company,
                c.name AS name,
                ${metricSelect}
            FROM tb_order o
            JOIN tb_order_item oi ON oi.OrderId = o.id AND oi.category = 'PANEL'
            JOIN tb_project p ON p.id = o.ProjectId
            JOIN tb_customer c ON c.id = p.CustomerId
            WHERE ${whereClause}
            GROUP BY c.id
        `

        // 5) Sort + limit by selected metric
        const orderBy = dto.metric === 'pieces' ? 'totalPieces' : 'totalM2'
        const rows = await querySelect<CustomerActivityTopCustomerRow>(
            `SELECT * FROM (${baseQuery}) t ORDER BY ${orderBy} DESC LIMIT :limit`,
            { ...replacements, limit: dto.limit }
        )

        // 6) Normalize response values
        return rows.map((row) => {
            const value = dto.metric === 'pieces'
                ? toNumber(row.totalPieces, 0)
                : round2(toNumber(row.totalM2, 0))

            return {
                id: row.id,
                company: row.company,
                name: row.name,
                value,
            }
        })
    }
}

export const getCustomerActivityTopCustomersUseCase = new GetCustomerActivityTopCustomersUseCase()
