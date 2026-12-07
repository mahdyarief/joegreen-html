import { createQueryKeys } from "@lukemorales/query-key-factory";
import type { QueryFunctionContext } from "@tanstack/react-query";
import { apiClient } from "~/api/client";
import type { DebugAdapter } from "~/routes/_dashboard.inventories.stock-management.stock-report/debug/stock-report-debug";
import { getStockReportFilterError, isStockReportTimezone } from "~/lib/stock-report";
import type {
  StockReportApiV1StockReportsBatchesGetRequest,
  StockReportApiV1StockReportsSummaryGetRequest,
} from "~/sdk";

export type StockReportAccess = {
  accountId: string;
  canRead: boolean;
};

function requireAccess(access: StockReportAccess) {
  if (!access.accountId || !access.canRead) {
    throw new Error("Stock Report access is required.");
  }
}

function requireFilters(filters: StockReportApiV1StockReportsBatchesGetRequest) {
  const error = getStockReportFilterError(filters);
  if (error) throw new Error(error);
}

export const stockReports = createQueryKeys("stockReports", {
  config: (access: StockReportAccess, debug?: DebugAdapter) => ({
    queryKey: [{ ...access, debug: debug?.key }],
    queryFn: async ({ signal }: QueryFunctionContext) => {
      requireAccess(access);
      if (debug) return debug.config();
      const response = await apiClient.order.v1OrdersConfigGet({ signal });
      const timezone = response.data.data?.timezone?.trim();
      if (!isStockReportTimezone(timezone)) {
        throw new Error("Business timezone could not be loaded. Retry to load Stock Report.");
      }
      return { timezone };
    },
  }),
  summary: (access: StockReportAccess, filters: StockReportApiV1StockReportsSummaryGetRequest, debug?: DebugAdapter) => {
    // Pick the period explicitly so pagination never changes summary identity or payload.
    const period = { dateFrom: filters.dateFrom, dateTo: filters.dateTo, timezone: filters.timezone };
    return {
      queryKey: [{ ...access, ...period, debug: debug?.key }],
      queryFn: async ({ signal }: QueryFunctionContext) => {
        requireAccess(access);
        requireFilters(period);
        if (debug) return debug.summary(signal);
        const response = await apiClient.stockReport.v1StockReportsSummaryGet(period, { signal });
        if (!response.data.data) throw new Error("Stock Report summary is unavailable.");
        return response.data.data;
      },
    };
  },
  batches: (access: StockReportAccess, filters: StockReportApiV1StockReportsBatchesGetRequest, debug?: DebugAdapter) => {
    const request = {
      dateFrom: filters.dateFrom, dateTo: filters.dateTo, timezone: filters.timezone,
      page: filters.page ?? 1, pageSize: filters.pageSize ?? 10,
    };
    return {
      queryKey: [{ ...access, ...request, debug: debug?.key }],
      queryFn: async ({ signal }: QueryFunctionContext) => {
        requireAccess(access);
        requireFilters(request);
        if (debug) return debug.batches(request, signal);
        const response = await apiClient.stockReport.v1StockReportsBatchesGet(request, { signal });
        if (!response.data.data) throw new Error("Stock Report batches are unavailable.");
        return response.data.data;
      },
    };
  },
});
