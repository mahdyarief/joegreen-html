import { createQueryKeys } from "@lukemorales/query-key-factory";
import type { ItemApiV1ItemsGetRequest } from "~/sdk";
import { apiClient } from "~/api/client";

export const stockManagement = createQueryKeys("stockManagement", {
  list: (filters?: ItemApiV1ItemsGetRequest) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      await new Promise((r) => setTimeout(r, 300));

      const response = await apiClient.item.v1ItemsGet({
        page: filters?.page,
        pageSize: filters?.pageSize,
        category: filters?.category,
        search: filters?.search,
        lowStockOnly: filters?.lowStockOnly ? true : undefined,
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
    const response = await apiClient.item.v1ItemsIdGet({
        id,
      });
      return response.data.data;
    },
  }),
});
