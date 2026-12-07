import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type {
  AdjustmentApiV1AdjustmentsGetRequest,
  V1AdjustmentsGet200ResponseDataRecordsInner,
  V1AdjustmentsIdGet200ResponseData,
} from "~/sdk";

export type AdjustmentRecord =
  | V1AdjustmentsGet200ResponseDataRecordsInner
  | V1AdjustmentsIdGet200ResponseData
  | Record<string, unknown>;

export const adjustments = createQueryKeys("adjustments", {
  list: (filters?: AdjustmentApiV1AdjustmentsGetRequest) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      const response = await apiClient.adjustment.v1AdjustmentsGet({
        page: filters?.page,
        pageSize: filters?.pageSize,
        searchNewItemCode: filters?.searchNewItemCode || undefined,
        searchSourceItemCode: filters?.searchSourceItemCode || undefined,
      });

      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),

  detail: (id: string) => ({
    queryKey: ["detail", id],
    queryFn: async () => {
      const response = await apiClient.adjustment.v1AdjustmentsIdGet({ id });
      return response.data.data;
    },
  }),
});
