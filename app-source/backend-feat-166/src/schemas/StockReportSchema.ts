import { STOCK_REPORT } from '../constants/AppConstants'
import { z } from '../helpers/ZodHelper'
import { isDateRangeWithinMaxMonths } from './CommonSchema'

// Bound real calendar dates to the supported SQL range, leaving room for the next-day cutoff.
const reportDate = z.iso.date().refine(
    (value) => value >= STOCK_REPORT.MIN_DATE && value <= STOCK_REPORT.MAX_DATE,
    { error: 'StockReportDateUnsupported' }
)

// Accept runtime-supported named zones, not numeric offsets that lose calendar/DST semantics.
const reportTimezone = z.string().trim().min(1, { error: 'ReportTimezoneInvalid' })
    .max(STOCK_REPORT.TIMEZONE_MAX_LENGTH, { error: 'ReportTimezoneInvalid' })
    .refine((value) => {
        if (/^[+-]/.test(value)) return false
        try {
            new Intl.DateTimeFormat('en', { timeZone: value })
            return true
        } catch {
            return false
        }
    }, { error: 'ReportTimezoneInvalid' })

const periodFields = {
    dateFrom: reportDate,
    dateTo: reportDate,
    timezone: reportTimezone.optional(),
}

/** Apply the same ordered, three-calendar-month limit to summary and list, not a fixed 90 days. */
function validatePeriod(data: { dateFrom: string; dateTo: string }, ctx: z.RefinementCtx): void {
    if (data.dateFrom > data.dateTo) {
        ctx.addIssue({ code: 'custom', path: ['dateFrom'], message: 'DateRangeInvalid' })
    } else if (!isDateRangeWithinMaxMonths(data.dateFrom, data.dateTo, STOCK_REPORT.MAX_DATE_RANGE_MONTHS)) {
        ctx.addIssue({ code: 'custom', path: ['dateTo'], message: 'DateRangeMaxThreeMonths' })
    }
}

// Cards use only the period; list pagination must not change summary membership.
export const StockReportSummaryQuerySchema = z.object(periodFields).superRefine(validatePeriod)

export const ListStockReportBatchesQuerySchema = z.object({
    ...periodFields,
    page: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).default(1),
    pageSize: z.coerce.number().int().positive()
        .max(STOCK_REPORT.MAX_PAGE_SIZE).default(STOCK_REPORT.DEFAULT_PAGE_SIZE),
}).superRefine(validatePeriod).refine(
    // Individually safe page/size values can still produce an unsafe OFFSET when multiplied.
    (data) => Number.isSafeInteger((data.page - 1) * data.pageSize),
    { path: ['page'], error: 'StockReportPaginationInvalid' }
)

export type StockReportSummaryQueryDto = z.infer<typeof StockReportSummaryQuerySchema>
export type ListStockReportBatchesQueryDto = z.infer<typeof ListStockReportBatchesQuerySchema>
