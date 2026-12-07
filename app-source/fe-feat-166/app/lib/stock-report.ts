import dayjs from "~/lib/dayjs";
import type { StockReportApiV1StockReportsBatchesGetRequest } from "~/sdk";

export const STOCK_REPORT_MIN_DATE = "1001-01-01";
export const STOCK_REPORT_MAX_DATE = "9998-12-31";

export function isStockReportTimezone(value: unknown): value is string {
  if (typeof value !== "string" || !value || value.length > 100 ||
    value !== value.trim() || /^[+-]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

export function getStockReportPeriodError(dateFrom: string, dateTo: string) {
  const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    dayjs(value).isValid() && dayjs(value).format("YYYY-MM-DD") === value;
  if (!isDate(dateFrom) || !isDate(dateTo)) return "Enter a valid date range.";
  if (dateFrom < STOCK_REPORT_MIN_DATE || dateTo < STOCK_REPORT_MIN_DATE ||
    dateFrom > STOCK_REPORT_MAX_DATE || dateTo > STOCK_REPORT_MAX_DATE) {
    return "Dates must be between 01 Jan 1001 and 31 Dec 9998.";
  }
  if (dateFrom > dateTo) return "End date must be on or after start date.";
  if (dateTo > dayjs(dateFrom).add(3, "month").format("YYYY-MM-DD")) {
    return "Date range must not exceed 3 months.";
  }
  return undefined;
}

export function getStockReportPaginationError(page: number, pageSize: number) {
  if (!Number.isSafeInteger(page) || page < 1 ||
    !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100 ||
    !Number.isSafeInteger((page - 1) * pageSize)) {
    return "Enter a valid page and page size (1-100).";
  }
  return undefined;
}

export function getStockReportFilterError(
  filters: StockReportApiV1StockReportsBatchesGetRequest,
) {
  return getStockReportPeriodError(filters.dateFrom, filters.dateTo) ??
    (!isStockReportTimezone(filters.timezone) ? "Report timezone is unavailable." : undefined) ??
    getStockReportPaginationError(filters.page ?? 1, filters.pageSize ?? 10);
}

export function getStockReportDefaults(timezone: string) {
  const today = dayjs().tz(timezone).format("YYYY-MM-DD");
  return {
    dateFrom: today,
    dateTo: today,
  };
}
