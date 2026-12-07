import { createQueryKeys } from "@lukemorales/query-key-factory";
import type { QueryFunctionContext } from "@tanstack/react-query";
import { apiClient } from "~/api/client";
import type { PlanningInventoryApiListInventoryMovementsRequest } from "~/sdk";

export interface InventoryReadAccess {
  accountId: string;
  canRead: boolean;
  canValidate?: boolean;
}

/** Reject an unavailable payload rather than turning it into an empty/successful result. */
export function requireInventoryData<T>(data: T | null | undefined): T {
  if (data == null) throw new Error("Inventory data is unavailable. Please refresh and try again.");
  return data;
}

export function requireInventoryRead(access: InventoryReadAccess) {
  if (!access.accountId || !access.canRead) throw new Error("Inventory read access is required.");
}

export const inventoryMovements = createQueryKeys("inventoryMovements", {
  history: (access: InventoryReadAccess, filters: PlanningInventoryApiListInventoryMovementsRequest) => ({
    queryKey: [access, filters],
    queryFn: async ({ signal }: QueryFunctionContext) => {
      requireInventoryRead(access);
      return requireInventoryData((await apiClient.planningInventory.listInventoryMovements(filters, { signal })).data?.data);
    },
  }),
});

/** Scan preview is transient; never cache submit eligibility or fabricate a legacy Batch. */
export async function lookupPlanningInventoryBundle(code: string, signal?: AbortSignal) {
  return requireInventoryData((await apiClient.planningInventory.lookupPlanningInventoryBundle({ code }, { signal })).data?.data);
}
