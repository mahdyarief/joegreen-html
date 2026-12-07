/**
 * Customer Activity Report Schemas
 */
import { z } from '../helpers/ZodHelper'
import { isDateRangeWithinMaxMonths, paginationFields, uuidField } from './CommonSchema'
import { ORDER, REPORT } from '../constants/AppConstants'

const orderStatusEnum = z.enum([
    ORDER.STATUS.ORDER_CREATED,
    ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER,
    ORDER.STATUS.ORDER_SENT,
    ORDER.STATUS.ORDER_REJECTED_BY_ADMIN,
    ORDER.STATUS.ORDER_CONFIRMED,
    ORDER.STATUS.ORDER_CANCELLED,
    ORDER.STATUS.ON_DELIVERY,
    ORDER.STATUS.DELIVERED,
])

// ============================================
// BASE QUERY
// ============================================
export const CustomerActivityBaseQuerySchema = z.object({
    dateFrom: z.iso.date(),
    dateTo: z.iso.date(),
    timezone: z.string().min(1).optional(),
    status: orderStatusEnum.default(ORDER.STATUS.ORDER_CONFIRMED),
    ProductMasterId: uuidField.optional(),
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

export type CustomerActivityBaseQueryDto = z.infer<typeof CustomerActivityBaseQuerySchema>

// ============================================
// SUMMARY QUERY
// ============================================
export const CustomerActivitySummaryQuerySchema = CustomerActivityBaseQuerySchema

export type CustomerActivitySummaryQueryDto = z.infer<typeof CustomerActivitySummaryQuerySchema>

// ============================================
// TOP CUSTOMERS QUERY
// ============================================
export const CustomerActivityTopCustomersQuerySchema = CustomerActivityBaseQuerySchema.extend({
    metric: z.enum([REPORT.CUSTOMER_ACTIVITY.METRIC.M2, REPORT.CUSTOMER_ACTIVITY.METRIC.PIECES]),
    limit: z.coerce.number().min(1).max(REPORT.CUSTOMER_ACTIVITY.MAX_TOP_LIMIT).default(REPORT.CUSTOMER_ACTIVITY.DEFAULT_TOP_LIMIT),
})

export type CustomerActivityTopCustomersQueryDto = z.infer<typeof CustomerActivityTopCustomersQuerySchema>

// ============================================
// TREND QUERY
// ============================================
export const CustomerActivityTrendQuerySchema = CustomerActivityBaseQuerySchema.extend({
    CustomerId: uuidField.optional(),
})

export type CustomerActivityTrendQueryDto = z.infer<typeof CustomerActivityTrendQuerySchema>

// ============================================
// LIST QUERY
// ============================================
export const CustomerActivityListQuerySchema = CustomerActivityBaseQuerySchema.extend({
    ...paginationFields.shape,
    atRiskDays: z.coerce.number().min(1).max(REPORT.CUSTOMER_ACTIVITY.MAX_AT_RISK_DAYS).default(REPORT.CUSTOMER_ACTIVITY.DEFAULT_AT_RISK_DAYS),
    sortBy: z.enum(['lastOrderDate', 'totalOrders', 'totalM2', 'totalPieces', 'company', 'name']).default('lastOrderDate'),
    sortOrder: z.enum(['ASC', 'DESC']).default('DESC'),
})

export type CustomerActivityListQueryDto = z.infer<typeof CustomerActivityListQuerySchema>
