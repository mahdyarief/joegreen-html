import { validate } from '../../../helpers/ZodHelper'
import { CustomerActivitySummaryQuerySchema, CustomerActivitySummaryQueryDto } from '../../../schemas/CustomerActivityReportSchema'
import { buildBaseWhereClause } from './CustomerActivityQueryHelper'
import { querySelect, resolveDateRange, round2, toNumber } from '../helpers/ReportQueryHelper'
import { buildMetricSelect } from '../helpers/ReportQueryHelper'

interface CustomerActivitySummaryResult {
    totalActiveCustomers: number
    topCustomerByM2: { id: string; company: string; name: string; totalM2: number } | null
    avgOrdersPerCustomer: number
}

export class GetCustomerActivitySummaryUseCase {
    /**
     * Execute summary report query.
     *
     * @param query - Raw query params
     * @returns Summary payload
     */
    async execute(query: unknown): Promise<CustomerActivitySummaryResult> {
        // 1) Validate query params
        const dto = validate(CustomerActivitySummaryQuerySchema, query) as CustomerActivitySummaryQueryDto

        // 2) Resolve date range + build filters
        const { startUtc, endUtc } = resolveDateRange(dto.dateFrom, dto.dateTo, dto.timezone)
        const { whereClause, replacements } = buildBaseWhereClause({
            startUtc,
            endUtc,
            status: dto.status,
            ProductMasterId: dto.ProductMasterId,
        })

        // 4) Summary aggregates (orders per customer)
        const summaryQuery = `
            SELECT COUNT(*) AS totalCustomers, AVG(totalOrders) AS avgOrdersPerCustomer FROM (
                SELECT
                    p.CustomerId AS CustomerId,
                    COUNT(DISTINCT o.id) AS totalOrders
                FROM tb_order o
                JOIN tb_order_item oi ON oi.OrderId = o.id AND oi.category = 'PANEL'
                JOIN tb_project p ON p.id = o.ProjectId
                JOIN tb_customer c ON c.id = p.CustomerId
                WHERE ${whereClause}
                GROUP BY p.CustomerId
            ) t
        `

        // 5) Top customer by total m2
        const topCustomerQuery = `
            SELECT
                c.id AS id,
                c.company AS company,
                c.name AS name,
                ${buildMetricSelect('m2', 'totalM2')}
            FROM tb_order o
            JOIN tb_order_item oi ON oi.OrderId = o.id AND oi.category = 'PANEL'
            JOIN tb_project p ON p.id = o.ProjectId
            JOIN tb_customer c ON c.id = p.CustomerId
            WHERE ${whereClause}
            GROUP BY c.id
            ORDER BY totalM2 DESC
            LIMIT 1
        `

        // 6) Run summary + top customer in parallel
        const [[summaryRow], [topCustomer]] = await Promise.all([
            querySelect<{ totalCustomers: number; avgOrdersPerCustomer: number }>(summaryQuery, replacements),
            querySelect<{ id: string; company: string; name: string; totalM2: number }>(topCustomerQuery, replacements),
        ])

        // 7) Normalize response values
        const totalCustomers = toNumber(summaryRow?.totalCustomers, 0)
        const avgOrdersPerCustomer = round2(toNumber(summaryRow?.avgOrdersPerCustomer, 0))

        // Note: timezone currently unused in summary but resolved for consistency
        return {
            totalActiveCustomers: totalCustomers,
            topCustomerByM2: topCustomer
                ? {
                    id: topCustomer.id,
                    company: topCustomer.company,
                    name: topCustomer.name,
                    totalM2: round2(toNumber(topCustomer.totalM2, 0)),
                }
                : null,
            avgOrdersPerCustomer,
        }
    }
}

export const getCustomerActivitySummaryUseCase = new GetCustomerActivitySummaryUseCase()
