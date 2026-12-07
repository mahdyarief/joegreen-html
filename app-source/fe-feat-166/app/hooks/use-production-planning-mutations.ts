import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { queries } from "~/queries";
import {
  createProductionPlanning,
  updateProductionPlanning,
  deleteProductionPlanning,
} from "~/queries/production-plannings";
import type { RealPlanningErrorResponse } from "~/sdk";
import type { AxiosError } from "axios";
import type {
  ProductionPlanningApiCreateProductionPlanningRequest,
  ProductionPlanningApiUpdateProductionPlanningRequest,
  ProductionPlanningApiDeleteProductionPlanningRequest,
  RealPlanningMutation,
  RealPlanningDeleteResponse,
} from "~/sdk";

type PlanningError = AxiosError<RealPlanningErrorResponse> | Error;

/** Forms leave on success; mark caches stale without refetching the mounted wizard. */
function invalidatePlanningQueries(client: QueryClient, process: boolean) {
  const invalidations = [
    client.invalidateQueries({ queryKey: queries.productionPlannings._def, refetchType: "none" }),
    ...(process ? [
      client.invalidateQueries({ queryKey: queries.salesOrderPlanningMonitors._def, refetchType: "none" }),
      client.invalidateQueries({ queryKey: queries.orders._def, refetchType: "none" }),
      client.invalidateQueries({ queryKey: queries.productionPlanReports.list._def, refetchType: "none" }),
      client.invalidateQueries({ queryKey: queries.productionPlanReports.summary._def, refetchType: "none" }),
    ] : []),
  ];
  return Promise.all(invalidations);
}

export function useCreateProductionPlanning() {
  const client = useQueryClient();
  return useMutation<RealPlanningMutation, PlanningError, ProductionPlanningApiCreateProductionPlanningRequest>({
    mutationFn: createProductionPlanning,
    retry: false,
    // Explicit empty meta suppresses the provider's invalidate-everything fallback.
    meta: { invalidates: [] },
    onSuccess: (_data, request) => invalidatePlanningQueries(client, request.realPlanningCreateInput.status === "PROCESSED"),
  });
}

export function useUpdateProductionPlanning() {
  const client = useQueryClient();
  return useMutation<RealPlanningMutation, PlanningError, ProductionPlanningApiUpdateProductionPlanningRequest>({
    mutationFn: updateProductionPlanning,
    retry: false,
    meta: { invalidates: [] },
    onSuccess: (_data, request) => invalidatePlanningQueries(client, request.realPlanningUpdateInput.status === "PROCESSED"),
  });
}

export function useDeleteProductionPlanning() {
  const client = useQueryClient();
  return useMutation<RealPlanningDeleteResponse, PlanningError, ProductionPlanningApiDeleteProductionPlanningRequest>({
    mutationFn: deleteProductionPlanning,
    retry: false,
    meta: { invalidates: [] },
    // Delete stays on List: refresh the active reader, not supporting dropdowns.
    onSuccess: async () => {
      await invalidatePlanningQueries(client, false);
      await client.refetchQueries({ queryKey: queries.productionPlannings.list._def, type: "active" });
    },
  });
}
