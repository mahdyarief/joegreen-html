import { validate } from '../../../helpers/ZodHelper'
import { ORDER_REPLACEMENT_CLAIM } from '../../../constants/AppConstants'
import { querySelect, toNumber } from '../helpers/ReportQueryHelper'
import { buildComplaintScope, buildComplaintPeriods, buildPeriodTable, complaintJoins } from './CustomerComplaintQueryHelper'
import { CustomerComplaintTrendQuerySchema } from '../../../schemas/CustomerComplaintReportSchema'
import { CustomerComplaintTrendPeriod } from './types'

export class GetCustomerComplaintTrendUseCase {
    /**
     * Count eligible complaint items by local calendar period and current claim status.
     * Approved items remain in their submission bucket rather than their review bucket.
     *
     * @param query - Raw report filters and daily/weekly/monthly granularity.
     * @returns Chronological period keys with received/approved counts, including empty periods.
     */
    async execute(query: unknown): Promise<CustomerComplaintTrendPeriod[]> {
        // Step 1: Convert validated local periods to clipped, non-overlapping UTC ranges.
        const dto = validate(CustomerComplaintTrendQuerySchema, query)
        const scope = buildComplaintScope(dto)
        const periods = buildComplaintPeriods(dto, dto.granularity)
        const table = buildPeriodTable(periods)
        // Step 2: Aggregate all periods in one range-join query without MySQL timezone tables.
        const rows = table.sql ? await querySelect<{
            period: string; complaintsReceived: string | number; approvedReplacementClaims: string | number
        }>(`SELECT buckets.period, COUNT(*) AS complaintsReceived,
                SUM(CASE WHEN c.status = :approved THEN 1 ELSE 0 END) AS approvedReplacementClaims
            FROM (${table.sql}) buckets
            JOIN tb_order_replacement_claim c ON c.createdAt >= buckets.startUtc AND c.createdAt < buckets.endUtc
            ${complaintJoins}
            WHERE ${scope.where} GROUP BY buckets.period ORDER BY buckets.period`,
            { ...scope.replacements, ...table.replacements, approved: ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED }) : []
        // Step 3: Restore the full calendar so periods with no eligible rows still appear as zero.
        const byPeriod = new Map(rows.map((row) => [row.period, row]))
        return periods.map(({ period }) => ({ period,
            complaintsReceived: toNumber(byPeriod.get(period)?.complaintsReceived),
            approvedReplacementClaims: toNumber(byPeriod.get(period)?.approvedReplacementClaims),
        }))
    }
}

export const getCustomerComplaintTrendUseCase = new GetCustomerComplaintTrendUseCase()
