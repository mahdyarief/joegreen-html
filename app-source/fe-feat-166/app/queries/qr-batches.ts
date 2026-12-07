import { createQueryKeys } from "@lukemorales/query-key-factory";
import type { QueryFunctionContext } from "@tanstack/react-query";
import { apiClient } from "~/api/client";
import type { QrBatchApiV1QrBatchesGetRequest } from "~/sdk";

export const qrBatches = createQueryKeys("qrBatches", {
  list: (filters?: QrBatchApiV1QrBatchesGetRequest) => ({
    queryKey: [filters],
    queryFn: async ({ signal }: QueryFunctionContext) => {
      const response = await apiClient.qrBatch.v1QrBatchesGet(filters, { signal });
      if (!response.data.data) throw new Error("Production plans are unavailable.");
      return {
        data: response.data.data.records ?? [],
        total: response.data.data.count ?? 0,
      };
    },
  }),
  detail: (id: string) => ({
    queryKey: [id],
    queryFn: async ({ signal }: QueryFunctionContext) => {
      const response = await apiClient.qrBatch.v1QrBatchesIdGet({
        id,
      }, { signal });
      if (!response.data.data) throw new Error("Production plan is unavailable.");
      return response.data.data;
    },
  }),
});
