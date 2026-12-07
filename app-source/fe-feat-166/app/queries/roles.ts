import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type { RoleApiV1RoleGetRequest } from "~/sdk";

export const roles = createQueryKeys("roles", {
  list: (filters?: RoleApiV1RoleGetRequest) => ({
    queryKey: [filters],
    queryFn: async () => {
      const response = await apiClient.role.v1RoleGet(filters);
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  detail: (id: string) => ({
    queryKey: [id],
    queryFn: async () => {
      const response = await apiClient.role.v1RoleIdGet({
        id,
      });
      return response.data.data;
    },
  }),
});
