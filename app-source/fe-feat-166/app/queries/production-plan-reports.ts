import { createQueryKeys } from "@lukemorales/query-key-factory";
import type { QueryFunctionContext } from "@tanstack/react-query";
import { apiClient } from "~/api/client";
import { requireInventoryData, requireInventoryRead, type InventoryReadAccess } from "./planning-inventory";
import type {
  ProductionPlanReportApiGetProductionPlanReportSummaryRequest,
  ProductionPlanReportApiListProductionPlanReportsRequest,
} from "~/sdk";

export const productionPlanReports = createQueryKeys("productionPlanReports", {
  summary: (access: InventoryReadAccess, filters: ProductionPlanReportApiGetProductionPlanReportSummaryRequest) => {
    const period = { dueDateFrom: filters.dueDateFrom, dueDateTo: filters.dueDateTo };
    return {
      queryKey: [access, period],
      queryFn: async ({ signal }: QueryFunctionContext) => {
        requireInventoryRead(access);
        return requireInventoryData((await apiClient.productionPlanReport.getProductionPlanReportSummary(period, { signal })).data?.data);
      },
    };
  },
  list: (access: InventoryReadAccess, filters: ProductionPlanReportApiListProductionPlanReportsRequest) => ({
    queryKey: [access, filters],
    queryFn: async ({ signal }: QueryFunctionContext) => {
      requireInventoryRead(access);
      return requireInventoryData((await apiClient.productionPlanReport.listProductionPlanReports(filters, { signal })).data?.data);
    },
  }),
  detail: (access: InventoryReadAccess, id: string) => ({
    // canValidate affects the server projection; prevent stale capability reuse after permission changes.
    queryKey: [access, id],
    queryFn: async ({ signal }: QueryFunctionContext) => {
      requireInventoryRead(access);
      return requireInventoryData((await apiClient.productionPlanReport.getProductionPlanReport({ id }, { signal })).data?.data);
    },
  }),
});
