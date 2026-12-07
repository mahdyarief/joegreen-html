import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type { PermissionApiV1PermissionsGetRequest } from "~/sdk";

export const permissions = createQueryKeys("permissions", {
  data: (filters: PermissionApiV1PermissionsGetRequest) => ({
    queryKey: [filters],
    queryFn: async () => {
      const response = await apiClient.permission.v1PermissionsGet(filters);
      return response?.data?.data ?? null;
    },
  }),
});
