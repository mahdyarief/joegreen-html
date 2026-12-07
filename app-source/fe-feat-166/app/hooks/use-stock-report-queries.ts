import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type { DebugAdapter } from "~/routes/_dashboard.inventories.stock-management.stock-report/debug/stock-report-debug";
import { getStockReportDefaults, getStockReportFilterError } from "~/lib/stock-report";
import { Permission, usePermission } from "~/lib/permission";
import { useAuth } from "~/providers/auth-provider";
import { queries } from "~/queries";
import type { StockReportAccess } from "~/queries/stock-reports";
import type { StockReportApiV1StockReportsBatchesGetRequest } from "~/sdk";

export default function useStockReportQueries(
  requested: Partial<StockReportApiV1StockReportsBatchesGetRequest> = {},
  enabled = true,
  debug?: DebugAdapter,
) {
  const { user } = useAuth();
  const { has } = usePermission();
  const access: StockReportAccess = {
    accountId: user?.id?.toLowerCase() ?? "",
    canRead: has(Permission.INVENTORY_STOCK_REPORT_READ),
  };
  const hasAccess = Boolean(access.accountId) && access.canRead;
  const configQuery = useQuery({
    ...queries.stockReports.config(access, debug),
    enabled: enabled && hasAccess,
    staleTime: 5 * 60 * 1000,
  });
  const timezone = configQuery.isSuccess ? configQuery.data.timezone : undefined;
  const defaults = useMemo(
    () => timezone ? getStockReportDefaults(timezone) : undefined,
    [access.accountId, timezone],
  );
  const filters = {
    dateFrom: requested.dateFrom ?? defaults?.dateFrom ?? "",
    dateTo: requested.dateTo ?? defaults?.dateTo ?? "",
    timezone,
    page: requested.page ?? 1,
    pageSize: requested.pageSize ?? 10,
  };
  const validationError = timezone ? getStockReportFilterError(filters) : undefined;
  const isReady = enabled && hasAccess && Boolean(timezone) && !validationError;
  const summaryQuery = useQuery({
    ...queries.stockReports.summary(access, filters, debug),
    enabled: isReady,
  });
  const batchesQuery = useQuery({
    ...queries.stockReports.batches(access, filters, debug),
    enabled: isReady,
  });

  return {
    accessKey: `${access.accountId}:${access.canRead}`,
    access, hasAccess, configQuery, timezone, defaults, filters, validationError,
    isReady, summaryQuery, batchesQuery,
  };
}
