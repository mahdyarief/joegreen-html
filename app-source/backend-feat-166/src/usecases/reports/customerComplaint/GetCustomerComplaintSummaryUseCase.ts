import { validate } from '../../../helpers/ZodHelper'
import { ORDER_REPLACEMENT_CLAIM, CustomerComplaintStatusType, OrderReplacementClaimReasonCodeType } from '../../../constants/AppConstants'
import { querySelect, round2, toNumber } from '../helpers/ReportQueryHelper'
import { buildComplaintScope, complaintJoins } from './CustomerComplaintQueryHelper'
import { CustomerComplaintSummaryQuerySchema } from '../../../schemas/CustomerComplaintReportSchema'
import { CustomerComplaintSummary } from './types'

export class GetCustomerComplaintSummaryUseCase {
    /**
     * Build KPI, status, and reason distributions from one grouped claim-item query.
     * Counts use current eligible claim statuses, not distinct claim headers or pieces.
     *
     * @param query - Raw date/category/timezone filters; reason chips do not apply here.
     * @returns All status counters and category reasons, including zero-valued entries.
     */
    async execute(query: unknown): Promise<CustomerComplaintSummary> {
        const dto = validate(CustomerComplaintSummaryQuerySchema, query)
        const scope = buildComplaintScope(dto)
        const rows = await querySelect<{
            status: CustomerComplaintStatusType; reasonCode: OrderReplacementClaimReasonCodeType; count: string | number
        }>(`SELECT c.status, ci.reasonCode, COUNT(*) AS count
            FROM tb_order_replacement_claim c ${complaintJoins}
            WHERE ${scope.where} GROUP BY c.status, ci.reasonCode`, scope.replacements)
        // Only aggregate rows enter memory; every chart shares the same complaint denominator.
        const statusCounts = { underReview: 0, approved: 0, rejected: 0, cancelled: 0 }
        const statusKey = {
            UNDER_REVIEW: 'underReview', APPROVED: 'approved', REJECTED: 'rejected', CANCELLED: 'cancelled',
        } as const
        const reasonCounts = new Map<string, number>()
        let totalComplaints = 0
        for (const row of rows) {
            const count = toNumber(row.count)
            totalComplaints += count
            statusCounts[statusKey[row.status]] += count
            reasonCounts.set(row.reasonCode, (reasonCounts.get(row.reasonCode) || 0) + count)
        }
        // The canonical list keeps absent reasons visible and percentages safe for an empty report.
        return {
            totalComplaints,
            statusCounts,
            reasonDistribution: Object.values(ORDER_REPLACEMENT_CLAIM.REASON_CODE[dto.category]).map((reasonCode) => {
                const count = reasonCounts.get(reasonCode) || 0
                return { reasonCode, label: ORDER_REPLACEMENT_CLAIM.REASON_LABEL[reasonCode], count,
                    percentage: totalComplaints ? round2(count / totalComplaints * 100) : 0 }
            }),
        }
    }
}

export const getCustomerComplaintSummaryUseCase = new GetCustomerComplaintSummaryUseCase()
