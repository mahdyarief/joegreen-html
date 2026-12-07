import { validate } from '../../../helpers/ZodHelper'
import { ORDER_REPLACEMENT_CLAIM, REPORT } from '../../../constants/AppConstants'
import { querySelect, toNumber } from '../helpers/ReportQueryHelper'
import { accessoryUomExpression, buildComplaintScope, complaintJoins, productCodeExpression } from './CustomerComplaintQueryHelper'
import { CustomerComplaintDetailsQuerySchema } from '../../../schemas/CustomerComplaintReportSchema'
import { CustomerComplaintDetail, CustomerComplaintDetails } from './types'

export class ListCustomerComplaintDetailsUseCase {
    /**
     * Read one row per eligible claim item with fixed ten-row pagination.
     * Historical customer/project references remain visible after soft deletion;
     * display values use each item's own snapshot rather than the ranking representative.
     *
     * @param query - Raw date/category/timezone/reason filters and one-based page number.
     * @returns Matching total and page metadata, with nullable legacy fields and UTC timestamps.
     */
    async execute(query: unknown): Promise<CustomerComplaintDetails> {
        // Step 1: Resolve the common population before applying pagination to detail rows only.
        const dto = validate(CustomerComplaintDetailsQuerySchema, query)
        const scope = buildComplaintScope(dto)
        const pageSize = REPORT.CUSTOMER_COMPLAINT.DETAIL_PAGE_SIZE
        type DetailRow = Omit<CustomerComplaintDetail, 'createdAt' | 'quantity' | 'reasonLabel'> & {
            createdAt: Date | string; quantity: number | string
        }
        // Step 2: Fetch rows and their matching total without excluding soft-deleted reference names.
        // Casting the order key in SQL avoids BIGINT precision loss before it reaches JavaScript.
        const [rows, counts] = await Promise.all([
            querySelect<DetailRow>(`SELECT ci.id, c.id AS replacementClaimId,
                    CAST(c.OrderId AS CHAR) AS OrderId, o.orderCode, c.code AS replacementCode, c.createdAt,
                    customer.id AS CustomerId, customer.company AS customerCompany,
                    project.id AS ProjectId, project.name AS projectName,
                    oi.ProductMasterId, CASE WHEN oi.category = 'PANEL' THEN oi.ItemId ELSE NULL END AS ItemId,
                    oi.category, oi.snapProductName AS productName, ${productCodeExpression} AS productCode,
                    CASE WHEN oi.category = 'PANEL' THEN :panelUom ELSE ${accessoryUomExpression} END AS uom,
                    ci.reasonCode, ci.claimQty AS quantity, c.status
                FROM tb_order_replacement_claim c ${complaintJoins}
                JOIN tb_order o ON o.id = c.OrderId
                LEFT JOIN tb_project project ON project.id = o.ProjectId
                LEFT JOIN tb_customer customer ON customer.id = project.CustomerId
                WHERE ${scope.where} ORDER BY c.createdAt DESC, ci.id DESC LIMIT :limit OFFSET :offset`,
                { ...scope.replacements, panelUom: REPORT.CUSTOMER_COMPLAINT.PANEL_UOM,
                    limit: pageSize, offset: (dto.page - 1) * pageSize }),
            querySelect<{ count: number | string }>(`SELECT COUNT(*) AS count
                FROM tb_order_replacement_claim c ${complaintJoins}
                JOIN tb_order o ON o.id = c.OrderId WHERE ${scope.where}`, scope.replacements),
        ])
        // Step 3: Preserve the frozen wire types, including UTC for timezone-less driver strings.
        const count = toNumber(counts[0]?.count)
        return {
            count, page: dto.page, pageSize, pageNum: Math.ceil(count / pageSize),
            records: rows.map((row) => ({ ...row,
                OrderId: String(row.OrderId),
                createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString()
                    : new Date(row.createdAt.endsWith('Z') || /[+-]\d\d:\d\d$/.test(row.createdAt)
                        ? row.createdAt : `${row.createdAt.replace(' ', 'T')}Z`).toISOString(),
                quantity: toNumber(row.quantity),
                reasonLabel: ORDER_REPLACEMENT_CLAIM.REASON_LABEL[row.reasonCode],
            })),
        }
    }
}

export const listCustomerComplaintDetailsUseCase = new ListCustomerComplaintDetailsUseCase()
