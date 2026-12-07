import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router";
import dayjs from "~/lib/dayjs";
import { replacementClaimReasonOptions } from "~/lib/replacement-claim-reasons";
import { queries } from "~/queries";
import type {
  V1ReportsCustomerComplaintTopProductsGet200ResponseDataInner,
  V1ReportsCustomerComplaintDetailsGet200ResponseDataRecordsInner,
} from "~/sdk";

export type ComplaintCategory = V1ReportsCustomerComplaintTopProductsGet200ResponseDataInner["category"];
export type ComplaintReason = V1ReportsCustomerComplaintDetailsGet200ResponseDataRecordsInner["reasonCode"];
export type ComplaintGranularity = "daily" | "weekly" | "monthly";
export const COMPLAINT_MIN_DATE = "1001-01-01";
export const COMPLAINT_MAX_DATE = "9998-12-31";

const isDateOnly = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  dayjs(value).isValid() && dayjs(value).format("YYYY-MM-DD") === value;

export default function useCustomerComplaintReport() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [defaults] = useState(() => {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const now = dayjs().tz(timezone);
    return {
      timezone,
      dateFrom: now.startOf("month").format("YYYY-MM-DD"),
      dateTo: now.endOf("month").format("YYYY-MM-DD"),
    };
  });

  const dateFrom = searchParams.get("dateFrom") ?? defaults.dateFrom;
  const dateTo = searchParams.get("dateTo") ?? defaults.dateTo;
  const category: ComplaintCategory =
    searchParams.get("category") === "ACCESSORY" ? "ACCESSORY" : "PANEL";
  const reasonOptions = replacementClaimReasonOptions[category];
  const reasonCode = reasonOptions.find(
    ({ value }) => value === searchParams.get("reasonCode"),
  )?.value;
  const rawGranularity = searchParams.get("granularity");
  const granularity: ComplaintGranularity =
    rawGranularity === "weekly" || rawGranularity === "monthly"
      ? rawGranularity : "daily";
  const rawPage = searchParams.get("page");
  const requestedPage = rawPage && /^\d+$/.test(rawPage) ? Number(rawPage) : 1;
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 &&
    requestedPage <= 900719925474099 ? requestedPage : 1;

  let validationError: string | undefined;
  if (!isDateOnly(dateFrom) || !isDateOnly(dateTo)) {
    validationError = "Enter a valid date range.";
  } else if (dateFrom < COMPLAINT_MIN_DATE || dateTo < COMPLAINT_MIN_DATE ||
    dateFrom > COMPLAINT_MAX_DATE || dateTo > COMPLAINT_MAX_DATE) {
    validationError = "Dates must be between 01 Jan 1001 and 31 Dec 9998.";
  } else if (dateFrom > dateTo) {
    validationError = "End date must be on or after start date.";
  } else if (dateTo > dayjs(dateFrom).add(6, "month").format("YYYY-MM-DD")) {
    validationError = "Date range must not exceed 6 months.";
  }

  const updateFilters = (changes: Record<string, string | undefined>, resetPage: boolean) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      // Retire the dummy report's parameters without changing other routes.
      for (const name of [
        "dateRange", "Status", "Reason", "reason", "status", "keyword", "limit", "pageSize",
      ]) next.delete(name);
      next.set("dateFrom", dateFrom);
      next.set("dateTo", dateTo);
      for (const [name, value] of Object.entries(changes)) {
        if (value === undefined) next.delete(name);
        else next.set(name, value);
      }
      if (resetPage) next.set("page", "1");
      return next;
    }, { preventScrollReset: true });
  };

  const filters = { dateFrom, dateTo, category, timezone: defaults.timezone };
  const enabled = !validationError;
  const summaryQuery = useQuery({
    ...queries.reports.customerComplaintSummary(filters), enabled,
  });
  const trendQuery = useQuery({
    ...queries.reports.customerComplaintTrend({ ...filters, granularity }), enabled,
  });
  const topProductsQuery = useQuery({
    ...queries.reports.customerComplaintTopProducts({ ...filters, reasonCode }), enabled,
  });
  const detailsFilters = { ...filters, reasonCode, page };
  const detailsQuery = useQuery({
    ...queries.reports.customerComplaintDetails(detailsFilters), enabled,
    placeholderData: (previousData, previousQuery) => {
      const previousKey = previousQuery?.queryKey;
      const previousFilters = previousKey?.[previousKey.length - 1] as typeof detailsFilters | undefined;
      const sameFilters = previousFilters && (
        ["dateFrom", "dateTo", "category", "timezone", "reasonCode"] as const
      ).every((key) => previousFilters[key] === detailsFilters[key]);
      return sameFilters ? previousData : undefined;
    },
  });

  return {
    filters, reasonCode, reasonOptions, granularity, page, validationError,
    summaryQuery, trendQuery, topProductsQuery, detailsQuery,
    setDateRange: (range: [string, string] | null) => updateFilters({
      dateFrom: range?.[0] ?? defaults.dateFrom,
      dateTo: range?.[1] ?? defaults.dateTo,
    }, true),
    setCategory: (value: ComplaintCategory) => updateFilters({ category: value, reasonCode: undefined }, true),
    setReason: (value?: ComplaintReason) => updateFilters({ reasonCode: value }, true),
    setGranularity: (value: ComplaintGranularity) => updateFilters({ granularity: value }, false),
    setPage: (value: number) => updateFilters({ page: String(value) }, false),
    formatDate: (value: string) => dayjs.utc(value).tz(defaults.timezone).format("DD MMM YYYY"),
  };
}

export type CustomerComplaintReportState = ReturnType<typeof useCustomerComplaintReport>;
