/**
 * Product Contribution Report Schemas
 */
import { z } from '../helpers/ZodHelper'
import { isDateRangeWithinMaxMonths, paginationFields, uuidField } from './CommonSchema'
import { REPORT } from '../constants/AppConstants'

const metricEnum = z.enum([
    REPORT.PRODUCT_CONTRIBUTION.METRIC.M2,
    REPORT.PRODUCT_CONTRIBUTION.METRIC.PIECES,
])

// ============================================
// BASE QUERY
// ============================================
export const ProductContributionBaseQuerySchema = z.object({
    dateFrom: z.iso.date(),
    dateTo: z.iso.date(),
    timezone: z.string().min(1).optional(),
    CustomerId: uuidField.optional(),
}).superRefine((data, ctx) => {
    if (data.dateFrom > data.dateTo) {
        ctx.addIssue({
            code: 'custom',
            path: ['dateFrom'],
            message: 'DateRangeInvalid',
        })
        return
    }

    if (!isDateRangeWithinMaxMonths(data.dateFrom, data.dateTo, 6)) {
        ctx.addIssue({
            code: 'custom',
            path: ['dateTo'],
            message: 'DateRangeMaxSixMonths',
        })
    }
})

export type ProductContributionBaseQueryDto = z.infer<typeof ProductContributionBaseQuerySchema>

// ============================================
// SUMMARY QUERY
// ============================================
export const ProductContributionSummaryQuerySchema = ProductContributionBaseQuerySchema

export type ProductContributionSummaryQueryDto = z.infer<typeof ProductContributionSummaryQuerySchema>

// ============================================
// CONTRIBUTION (PIE) QUERY
// ============================================
export const ProductContributionPieQuerySchema = ProductContributionBaseQuerySchema.extend({
    metric: metricEnum,
})

export type ProductContributionPieQueryDto = z.infer<typeof ProductContributionPieQuerySchema>

// ============================================
// TOP PRODUCTS QUERY
// ============================================
export const ProductContributionTopProductsQuerySchema = ProductContributionBaseQuerySchema.extend({
    metric: metricEnum,
    limit: z.coerce
        .number()
        .min(1)
        .max(REPORT.PRODUCT_CONTRIBUTION.MAX_TOP_LIMIT)
        .default(REPORT.PRODUCT_CONTRIBUTION.DEFAULT_TOP_LIMIT),
})

export type ProductContributionTopProductsQueryDto = z.infer<typeof ProductContributionTopProductsQuerySchema>

// ============================================
// LIST QUERY
// ============================================
export const ProductContributionListQuerySchema = ProductContributionBaseQuerySchema.extend({
    ...paginationFields.shape,
    metric: metricEnum,
    sortBy: z.enum(['totalOrders', 'totalM2', 'totalPieces', 'productName', 'itemCode']).optional(),
    sortOrder: z.enum(['ASC', 'DESC']).default('DESC'),
})

export type ProductContributionListQueryDto = z.infer<typeof ProductContributionListQuerySchema>
