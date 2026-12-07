/**
 * Order Volume & Trend Report Schemas
 */
import { z } from '../helpers/ZodHelper'
import { REPORT } from '../constants/AppConstants'
import { isDateRangeWithinMaxMonths, paginationFields, uuidField } from './CommonSchema'

const granularityEnum = z.enum([
    REPORT.ORDER_VOLUME_TREND.GRANULARITY.DAILY,
    REPORT.ORDER_VOLUME_TREND.GRANULARITY.WEEKLY,
    REPORT.ORDER_VOLUME_TREND.GRANULARITY.MONTHLY,
])
const metricEnum = z.enum([
    REPORT.ORDER_VOLUME_TREND.METRIC.M2,
    REPORT.ORDER_VOLUME_TREND.METRIC.PIECES,
])

// ============================================
// BASE QUERY
// ============================================
export const OrderVolumeTrendBaseQuerySchema = z.object({
    dateFrom: z.iso.date(),
    dateTo: z.iso.date(),
    timezone: z.string().min(1).optional(),
    CustomerId: uuidField.optional(),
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

export type OrderVolumeTrendBaseQueryDto = z.infer<typeof OrderVolumeTrendBaseQuerySchema>

// ============================================
// SUMMARY QUERY
// ============================================
export const OrderVolumeTrendSummaryQuerySchema = OrderVolumeTrendBaseQuerySchema

export type OrderVolumeTrendSummaryQueryDto = z.infer<typeof OrderVolumeTrendSummaryQuerySchema>

// ============================================
// ORDER TREND QUERY
// ============================================
export const OrderVolumeTrendOrderTrendQuerySchema = OrderVolumeTrendBaseQuerySchema.extend({
    granularity: granularityEnum.default(REPORT.ORDER_VOLUME_TREND.GRANULARITY.DAILY),
})

export type OrderVolumeTrendOrderTrendQueryDto = z.infer<typeof OrderVolumeTrendOrderTrendQuerySchema>

// ============================================
// VOLUME TREND QUERY
// ============================================
export const OrderVolumeTrendVolumeTrendQuerySchema = OrderVolumeTrendBaseQuerySchema.extend({
    granularity: granularityEnum.default(REPORT.ORDER_VOLUME_TREND.GRANULARITY.DAILY),
    metric: metricEnum,
})

export type OrderVolumeTrendVolumeTrendQueryDto = z.infer<typeof OrderVolumeTrendVolumeTrendQuerySchema>

// ============================================
// HISTORY QUERY
// ============================================
export const OrderVolumeTrendHistoryQuerySchema = OrderVolumeTrendBaseQuerySchema.extend({
    ...paginationFields.shape,
    sortBy: z.enum([
        REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.ORDER_CODE,
        REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.ORDER_DATE,
        REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.CUSTOMER_COMPANY,
        REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.PROJECT_NAME,
        REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.TOTAL_M2,
        REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.TOTAL_PIECES,
        REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.STATUS,
        REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.DELIVERY_START_DATE,
        REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.DELIVERY_END_DATE,
    ]).default(REPORT.ORDER_VOLUME_TREND.HISTORY_SORT_BY.ORDER_DATE),
    sortOrder: z.enum(['ASC', 'DESC']).default('DESC'),
})

export type OrderVolumeTrendHistoryQueryDto = z.infer<typeof OrderVolumeTrendHistoryQuerySchema>
