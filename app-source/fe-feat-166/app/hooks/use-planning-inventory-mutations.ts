import { useMutation, useQueryClient, type QueryClient, type QueryKey } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import type { AxiosError } from "axios";
import { apiClient } from "~/api/client";
import { queries } from "~/queries";
import type {
  InventoryMovementSubmitBody,
  InventoryMovementSubmitResponseData,
  ProductionPlanReportApiValidateProductionPlanReportLaneRequest,
  ProductionPlanReportValidateResponse,
  RealPlanningErrorResponse,
} from "~/sdk";

// Keep string business codes and native uncertain-outcome errors local to the new flow.
type InventoryApiError = AxiosError<RealPlanningErrorResponse> | Error;

/** A timeout/missing success payload cannot establish rollback; UI must read/review before another submit. */
export class InventoryWriteOutcomeUnknownError extends Error {}

function rethrowWriteError(error: unknown): never {
  if (isAxiosError(error) && (!error.response || error.response.status === 408 || error.response.status >= 500)) {
    throw new InventoryWriteOutcomeUnknownError("The result could not be confirmed. Refresh the affected data and review it before submitting again.");
  }
  throw error;
}

function invalidate(client: QueryClient, keys: QueryKey[]) {
  // Like Stock Undo, refresh in the background: GET latency/failure must not delay POST feedback.
  void Promise.allSettled(keys.map((queryKey) => client.invalidateQueries({ queryKey }, { throwOnError: false })));
}

function movementKeys(stockIn: boolean): QueryKey[] {
  return [
    queries.stockManagement._def,
    queries.inventoryMovements._def,
    queries.productionPlannings.bundles._def,
    queries.productionPlannings.detail._def,
    ...(stockIn ? [queries.productionPlannings.list._def, queries.productionPlanReports._def] : []),
  ];
}

async function submitMovement(body: InventoryMovementSubmitBody, stockIn: boolean) {
  try {
    const bundleIds = Array.from(body.bundleIds);
    // uniqueItems generates Set<string>, but the SDK uses JSON.stringify without a Set converter.
    // Keep the generated input type while serializing the approved JSON array at this boundary.
    const requestBody = { ...body, toJSON: () => ({ bundleIds }) };
    const response = stockIn
      ? await apiClient.planningInventory.stockInPlanningInventoryBundles({ inventoryMovementSubmitBody: requestBody })
      : await apiClient.planningInventory.stockOutPlanningInventoryBundles({ inventoryMovementSubmitBody: requestBody });
    const data = response.data?.data;
    const expected = bundleIds.map((id) => id.toLowerCase());
    const valid = data && Number.isInteger(data.total) && Number.isInteger(data.successCount) && Number.isInteger(data.failedCount)
      && data.total === expected.length && data.successCount >= 0 && data.failedCount >= 0
      && data.successCount + data.failedCount === data.total && Array.isArray(data.results)
      && data.results.length === expected.length
      && data.results.every((row, index) => row && typeof row.bundleId === "string" && row.bundleId.toLowerCase() === expected[index]
        && (row.status === "SUCCESS" ? !("reason" in row) && !("reasonMessage" in row)
          : row.status === "FAILED" && typeof row.reason === "string" && typeof row.reasonMessage === "string" && Boolean(row.reasonMessage.trim())))
      && data.results.filter((row) => row.status === "SUCCESS").length === data.successCount;
    if (!data || !valid) {
      throw new InventoryWriteOutcomeUnknownError("The result could not be confirmed. Refresh the affected data and review it before submitting again.");
    }
    return data;
  } catch (error) {
    return rethrowWriteError(error);
  }
}

function useInventoryMovement(stockIn: boolean) {
  const client = useQueryClient();
  return useMutation<InventoryMovementSubmitResponseData, InventoryApiError, InventoryMovementSubmitBody>({
    mutationFn: (body: InventoryMovementSubmitBody) => submitMovement(body, stockIn),
    retry: false,
    meta: { invalidates: [] },
    // Even an all-failed result must refresh the displayed Item balance per the scan-result contract.
    onSuccess: (data) => invalidate(client, data.successCount > 0
      ? movementKeys(stockIn) : [queries.stockManagement._def]),
    // Unknown outcomes need fresh reads too; no mutation replay or fabricated FAILED rows.
    onError: (error) => error instanceof InventoryWriteOutcomeUnknownError
      ? invalidate(client, movementKeys(stockIn)) : undefined,
  });
}

export function useStockInPlanningInventory() { return useInventoryMovement(true); }
export function useStockOutPlanningInventory() { return useInventoryMovement(false); }

export function useValidateProductionPlanReportLane() {
  const client = useQueryClient();
  const refresh = () => invalidate(client, [
    queries.productionPlanReports._def,
    queries.productionPlannings.bundles._def,
    queries.productionPlannings.list._def,
    queries.productionPlannings.detail._def,
    queries.productionPlannings.salesOrderCandidates._def,
    queries.productionPlannings.salesOrders._def,
    queries.productionPlannings.salesOrderLines._def,
    queries.salesOrderPlanningMonitors._def,
  ]);
  return useMutation<ProductionPlanReportValidateResponse, InventoryApiError, ProductionPlanReportApiValidateProductionPlanReportLaneRequest>({
    mutationFn: async (request: ProductionPlanReportApiValidateProductionPlanReportLaneRequest) => {
      try {
        const response = await apiClient.productionPlanReport.validateProductionPlanReportLane(request);
        if (typeof response.data?.message !== "string" || !response.data.message.trim()) {
          throw new InventoryWriteOutcomeUnknownError("The validation result could not be confirmed. Refresh the report and review the saved result.");
        }
        return response.data;
      } catch (error) {
        return rethrowWriteError(error);
      }
    },
    retry: false,
    meta: { invalidates: [] },
    onSuccess: refresh,
    onError: (error) => error instanceof InventoryWriteOutcomeUnknownError || (isAxiosError(error) && error.response?.status === 409)
      ? refresh() : undefined,
  });
}
