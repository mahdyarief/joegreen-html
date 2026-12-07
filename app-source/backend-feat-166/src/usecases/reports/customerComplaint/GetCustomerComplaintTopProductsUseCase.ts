import { validate } from '../../../helpers/ZodHelper'
import { REPORT } from '../../../constants/AppConstants'
import { querySelect, toNumber } from '../helpers/ReportQueryHelper'
import {
    accessoryUomExpression, buildComplaintScope, complaintJoins, productCodeExpression, productKeyExpression,
} from './CustomerComplaintQueryHelper'
import { CustomerComplaintTopProductsQuerySchema } from '../../../schemas/CustomerComplaintReportSchema'
import { CustomerComplaintTopProduct } from './types'

export class GetCustomerComplaintTopProductsUseCase {
    /**
     * Rank up to ten Panel variants or accessory product/UOM groups by claimed quantity.
     * Identity and display values come from stored OrderItems, including legacy fallbacks;
     * accessory quantities are compared numerically without conversion between UOMs.
     *
     * @param query - Raw report filters with an optional category-compatible reason code.
     * @returns Stable ranks, representative snapshots, quantity totals, and complaint-item counts.
     */
    async execute(query: unknown): Promise<CustomerComplaintTopProduct[]> {
        const dto = validate(CustomerComplaintTopProductsQuerySchema, query)
        const scope = buildComplaintScope(dto)
        // The grouped subquery chooses one deterministic snapshot before its primary-key lookup.
        // A stored code fallback preserves legacy rows without joining current product masters.
        const rows = await querySelect<Omit<CustomerComplaintTopProduct, 'rank' | 'totalQuantity' | 'complaintCount'> & {
            totalQuantity: number | string; complaintCount: number | string
        }>(`SELECT grouped.productKey, snapshot.ProductMasterId, grouped.ItemId, snapshot.category,
                snapshot.snapProductName AS productName,
                COALESCE(CASE WHEN snapshot.category = 'PANEL' THEN NULLIF(TRIM(snapshot.itemCode), '')
                    ELSE NULLIF(TRIM(snapshot.snapProductCode), '') END, grouped.fallbackCode) AS productCode,
                CASE WHEN snapshot.category = 'PANEL' THEN :panelUom ELSE grouped.uom END AS uom,
                grouped.totalQuantity, grouped.complaintCount
            FROM (
                SELECT ${productKeyExpression} AS productKey, MIN(oi.id) AS snapshotId,
                    MIN(CASE WHEN oi.category = 'PANEL' THEN oi.ItemId ELSE NULL END) AS ItemId,
                    MIN(${productCodeExpression}) AS fallbackCode,
                    MIN(${accessoryUomExpression}) AS uom,
                    SUM(ci.claimQty) AS totalQuantity, COUNT(*) AS complaintCount
                FROM tb_order_replacement_claim c ${complaintJoins}
                WHERE ${scope.where} GROUP BY productKey
            ) grouped
            JOIN tb_order_item snapshot ON snapshot.id = grouped.snapshotId
            ORDER BY grouped.totalQuantity DESC, productCode IS NULL ASC, productCode ASC, grouped.productKey ASC
            LIMIT :limit`,
            { ...scope.replacements, panelUom: REPORT.CUSTOMER_COMPLAINT.PANEL_UOM,
                limit: REPORT.CUSTOMER_COMPLAINT.TOP_PRODUCTS_LIMIT })
        // SQL controls rank order; normalize driver aggregate strings for the public numeric contract.
        return rows.map((row, index) => ({ ...row, rank: index + 1,
            totalQuantity: toNumber(row.totalQuantity), complaintCount: toNumber(row.complaintCount),
        }))
    }
}

export const getCustomerComplaintTopProductsUseCase = new GetCustomerComplaintTopProductsUseCase()
