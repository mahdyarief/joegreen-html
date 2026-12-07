import { createQueryKeys } from "@lukemorales/query-key-factory";
import type { QueryFunctionContext } from "@tanstack/react-query";
import { apiClient } from "~/api/client";
import { requirePlanningData, PlanningWriteOutcomeUnknownError } from "~/lib/production-planning-api";
import {
  V1DropdownOrdersGetContextEnum,
  V1DropdownOrdersOrderIdItemsGetContextEnum,
  V1DropdownProductMastersGetContextEnum,
} from "~/sdk";
import type {
  ProductionPlanningApiListProductionPlanningsRequest,
  ProductionPlanningApiListPlanningSalesOrderCandidatesRequest,
  ProductionPlanningApiListProductionPlanningBundlesRequest,
  ProductionPlanningApiCreateProductionPlanningRequest,
  ProductionPlanningApiUpdateProductionPlanningRequest,
  ProductionPlanningApiDeleteProductionPlanningRequest,
  DropdownApiListPlanningYardsRequest,
  DropdownApiListPlanningHistoricalYardsRequest,
  DropdownApiV1DropdownProductMastersGetRequest,
} from "~/sdk";

/** Real planning has its own keys; prototype/QR/Yard caches retain their existing behavior. */
export const productionPlannings = createQueryKeys("productionPlannings", {
  salesOrderCandidates: (filters: ProductionPlanningApiListPlanningSalesOrderCandidatesRequest) => ({
    queryKey: [filters],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.productionPlanning.listPlanningSalesOrderCandidates(filters, { signal })).data.data,
    ),
  }),
  list: (filters: ProductionPlanningApiListProductionPlanningsRequest = {}) => ({
    queryKey: [filters],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.productionPlanning.listProductionPlannings(filters, { signal })).data.data,
    ),
  }),
  detail: (id: string) => ({
    queryKey: [id],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.productionPlanning.getProductionPlanning({ id }, { signal })).data.data,
    ),
  }),
  exportStatus: (id: string) => ({
    queryKey: [id],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.productionPlanning.getProductionPlanningExportStatus({ id }, { signal })).data.data,
    ),
  }),
  bundles: (filters: ProductionPlanningApiListProductionPlanningBundlesRequest) => ({
    queryKey: [filters],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.productionPlanning.listProductionPlanningBundles(filters, { signal })).data.data,
    ),
  }),
  editData: (id: string) => ({
    queryKey: [id],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.productionPlanning.getProductionPlanningEditData({ id }, { signal })).data.data,
    ),
  }),
  yards: (filters: DropdownApiListPlanningYardsRequest = {}) => ({
    queryKey: [filters],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.dropdown.listPlanningYards(filters, { signal })).data.data,
    ),
  }),
  yardLanes: (id: string) => ({
    queryKey: [id],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.dropdown.getPlanningYardLanes({ id }, { signal })).data.data,
    ),
  }),
  historicalYards: (filters: DropdownApiListPlanningHistoricalYardsRequest = {}) => ({
    queryKey: [filters],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.dropdown.listPlanningHistoricalYards(filters, { signal })).data.data,
    ),
  }),
  salesOrders: (search = "") => ({
    queryKey: [search],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.dropdown.v1DropdownOrdersGet({
        context: V1DropdownOrdersGetContextEnum.ProductionPlanning, search, pageSize: 100,
      }, { signal })).data.data,
    ),
  }),
  salesOrderLines: (orderId: number) => ({
    queryKey: [orderId],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.dropdown.v1DropdownOrdersOrderIdItemsGet({
        orderId, context: V1DropdownOrdersOrderIdItemsGetContextEnum.ProductionPlanning, pageSize: 50,
      }, { signal })).data.data,
    ),
  }),
  products: (filters: Omit<DropdownApiV1DropdownProductMastersGetRequest, "context"> = {}) => ({
    queryKey: [filters],
    queryFn: async ({ signal }: QueryFunctionContext) => requirePlanningData(
      (await apiClient.dropdown.v1DropdownProductMastersGet({
        ...filters, context: V1DropdownProductMastersGetContextEnum.ProductionPlanning,
      }, { signal })).data.data,
    ),
  }),
});

// Callers supply the Process key; adapters never generate a new one on retry.
export async function createProductionPlanning(request: ProductionPlanningApiCreateProductionPlanningRequest) {
  const data = (await apiClient.productionPlanning.createProductionPlanning(request)).data?.data;
  if (!data?.id || !data.code || !Number.isSafeInteger(data.version) || data.version < 1 || data.status !== request.realPlanningCreateInput.status) throw new PlanningWriteOutcomeUnknownError("The save result could not be confirmed. Inspect the planning list before submitting a new operation.");
  return data;
}
export async function updateProductionPlanning(request: ProductionPlanningApiUpdateProductionPlanningRequest) {
  const data = (await apiClient.productionPlanning.updateProductionPlanning(request)).data?.data;
  if (!data?.id || !data.code || !Number.isSafeInteger(data.version) || data.version < 1 || data.id !== request.id || data.status !== request.realPlanningUpdateInput.status) throw new PlanningWriteOutcomeUnknownError("The save result could not be confirmed. Inspect the planning list before submitting a new operation.");
  return data;
}
export async function deleteProductionPlanning(request: ProductionPlanningApiDeleteProductionPlanningRequest) {
  return (await apiClient.productionPlanning.deleteProductionPlanning(request)).data;
}
