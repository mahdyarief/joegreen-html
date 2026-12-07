import { createQueryKeys } from "@lukemorales/query-key-factory";
import type { QueryFunctionContext } from "@tanstack/react-query";
import { apiClient } from "~/api/client";
import { requirePlanningData } from "~/lib/production-planning-api";
import type {
  SalesOrderPlanningMonitorApiListSalesOrderPlanningMonitorsRequest,
  SalesOrderPlanningMonitorApiListSalesOrderPlanningMonitorLinesRequest,
} from "~/sdk";

export const salesOrderPlanningMonitors = createQueryKeys("salesOrderPlanningMonitors", {
  list: (filters: SalesOrderPlanningMonitorApiListSalesOrderPlanningMonitorsRequest = {}) => ({
    queryKey: [filters],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.salesOrderPlanningMonitor.listSalesOrderPlanningMonitors(filters, { signal })).data.data,
    ),
  }),
  overview: (id: number) => ({
    queryKey: [id],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.salesOrderPlanningMonitor.getSalesOrderPlanningMonitor({ id }, { signal })).data.data,
    ),
  }),
  lines: (filters: SalesOrderPlanningMonitorApiListSalesOrderPlanningMonitorLinesRequest) => ({
    queryKey: [filters],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.salesOrderPlanningMonitor.listSalesOrderPlanningMonitorLines(filters, { signal })).data.data,
    ),
  }),
});
