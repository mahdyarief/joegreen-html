import { SCAN_REPORT } from '../constants/AppConstants'
import { z } from '../helpers/ZodHelper'
import { isDateRangeWithinMaxMonths, uuidField } from './CommonSchema'

/** Keep local calendar dates within SQL-safe bounds, including conversion of the exclusive end. */
const scanReportDate = z.iso.date().refine(
    (value) => value >= SCAN_REPORT.MIN_DATE && value <= SCAN_REPORT.MAX_DATE,
    { error: 'ScanReportDateUnsupported' }
)

/** Accept runtime-supported named timezones; explicit numeric offsets are not report timezones. */
const scanReportTimezone = z.string()
    .trim()
    .min(1, { error: 'ReportTimezoneInvalid' })
    .max(SCAN_REPORT.TIMEZONE_MAX_LENGTH, { error: 'ReportTimezoneInvalid' })
    .refine((value) => {
        // Use the same runtime timezone support that date-boundary conversion depends on.
        if (/^[+-]/.test(value)) return false
        try {
            new Intl.DateTimeFormat('en', { timeZone: value })
            return true
        } catch {
            return false
        }
    }, { error: 'ReportTimezoneInvalid' })

/** Validate bounded local-date filters; actor visibility is enforced separately by the use case. */
export const ListScanHistoryQuerySchema = z.object({
    dateFrom: scanReportDate,
    dateTo: scanReportDate,
    timezone: scanReportTimezone.optional(),
    userId: uuidField.optional(),
    page: z.coerce.number().int().positive().default(1),
    pageSize: z.coerce.number().int().positive()
        .max(SCAN_REPORT.MAX_PAGE_SIZE)
        .default(SCAN_REPORT.DEFAULT_PAGE_SIZE),
}).superRefine((data, ctx) => {
    // Calendar-month validation preserves month-end clamping rather than assuming a fixed day count.
    if (data.dateFrom > data.dateTo) {
        ctx.addIssue({ code: 'custom', path: ['dateFrom'], message: 'DateRangeInvalid' })
    } else if (!isDateRangeWithinMaxMonths(
        data.dateFrom, data.dateTo, SCAN_REPORT.MAX_DATE_RANGE_MONTHS
    )) {
        ctx.addIssue({ code: 'custom', path: ['dateTo'], message: 'DateRangeMaxThreeMonths' })
    }

    // Individually valid integers can still overflow when converted into a SQL offset.
    if (!Number.isSafeInteger((data.page - 1) * data.pageSize)) {
        ctx.addIssue({ code: 'custom', path: ['page'], message: 'ScanReportPaginationInvalid' })
    }
})

export type ListScanHistoryQueryDto = z.infer<typeof ListScanHistoryQuerySchema>
