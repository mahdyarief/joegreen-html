import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type { AccountApiV1AccountGetRequest } from "~/sdk";

export const users = createQueryKeys("users", {
  list: (filters?: AccountApiV1AccountGetRequest) => ({
    queryKey: [filters],
    queryFn: async () => {
      const response = await apiClient.account.v1AccountGet(filters);
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  detail: (id: string) => ({
    queryKey: [id],
    queryFn: async () => {
      const response = await apiClient.account.v1AccountIdGet({
        id,
      });
      return response.data.data;
    },
  }),
  profile: () => ({
    queryKey: ["profile"],
    queryFn: async () => {
      const response = await apiClient.auth.v1ProfileGet();
      return response.data.data;
    },
  }),
});
