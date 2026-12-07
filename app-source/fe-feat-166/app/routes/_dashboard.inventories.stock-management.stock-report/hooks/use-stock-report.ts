import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import useStockReportQueries from "~/hooks/use-stock-report-queries";
import dayjs from "~/lib/dayjs";
import { getStockReportDefaults, getStockReportFilterError } from "~/lib/stock-report";
import { queries } from "~/queries";
import { useAuth } from "~/providers/auth-provider";
import { useStockReportDebug } from "../debug/stock-report-debug";

const readPage = (value: string | null, fallback: number) =>
  value === null ? fallback : /^\d+$/.test(value) ? Number(value) : NaN;

export default function useStockReport() {
  const { user } = useAuth();
  const debug = useStockReportDebug(user?.id ?? "");
  const [params, setParams] = useSearchParams();
  const requested = {
    dateFrom: params.get("dateFrom") ?? undefined,
    dateTo: params.get("dateTo") ?? undefined,
    page: readPage(params.get("page"), 1),
    pageSize: readPage(params.get("pageSize"), 10),
  };
  const report = useStockReportQueries(requested, true, debug.adapter);
  const queryClient = useQueryClient();
  const [denied, setDenied] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const context = `${report.accessKey}:${debug.adapter?.key ?? "live"}:${params.toString()}`;
  const currentContext = useRef(context);
  currentContext.current = context;
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const activeQueries = [report.configQuery,
    ...(report.isReady ? [report.summaryQuery, report.batchesQuery] : []),
  ];
  const queryDenied = activeQueries.some((query) =>
    query.isError && query.error?.response?.status === 403);
  useEffect(() => { if (queryDenied) setDenied(true); }, [queryDenied]);

  const retryAccess = async () => {
    if (recovering) return;
    const recoveryContext = context;
    setDenied(true);
    setRecovering(true);
    try {
      const config = await report.configQuery.refetch({ throwOnError: true });
      if (!config.isSuccess || !mounted.current || currentContext.current !== recoveryContext) return;
      const timezone = config.data.timezone;
      const defaults = timezone === report.timezone && report.defaults
        ? report.defaults : getStockReportDefaults(timezone);
      const filters = {
        ...requested,
        dateFrom: requested.dateFrom ?? defaults.dateFrom,
        dateTo: requested.dateTo ?? defaults.dateTo,
        timezone,
      };
      if (getStockReportFilterError(filters)) return;
      // Revalidate both resources, even when their previous values remain cached.
      await Promise.all([
        queryClient.fetchQuery({ ...queries.stockReports.summary(report.access, filters, debug.adapter), staleTime: 0, retry: false }),
        queryClient.fetchQuery({ ...queries.stockReports.batches(report.access, filters, debug.adapter), staleTime: 0, retry: false }),
      ]);
      if (mounted.current && currentContext.current === recoveryContext) setDenied(false);
    } catch {
      // Keep denial latched on any failed recovery; never reveal cached rows.
    } finally {
      if (mounted.current) setRecovering(false);
    }
  };

  const update = (changes: Record<string, string>, resetPage: boolean) => {
    if (!report.timezone) return;
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set("dateFrom", report.filters.dateFrom);
      next.set("dateTo", report.filters.dateTo);
      for (const [key, value] of Object.entries(changes)) next.set(key, value);
      if (resetPage) next.set("page", "1");
      return next;
    }, { preventScrollReset: true });
  };

  return {
    ...report,
    debug,
    accessDenied: denied || queryDenied,
    recovering,
    retryAccess,
    setDateRange: (range: [string, string] | null) => {
      const dates = range ? { dateFrom: range[0], dateTo: range[1] } : report.defaults;
      if (dates) update(dates, true);
    },
    setPage: (page: number, size = report.filters.pageSize) => update({
      page: String(size === report.filters.pageSize ? page : 1), pageSize: String(size),
    }, false),
    resetPagination: () => update({ page: "1", pageSize: "10" }, false),
    formatDate: (value: string) => report.timezone
      ? dayjs.utc(value).tz(report.timezone).format("DD MMM YYYY HH:mm") : "-",
  };
}

export type StockReportState = ReturnType<typeof useStockReport>;
