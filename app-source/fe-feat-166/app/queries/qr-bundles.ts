import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type { QrBundleApiV1QrBundlesGetRequest } from "~/sdk";

export const qrBundles = createQueryKeys("qrBundles", {
  list: (filters?: QrBundleApiV1QrBundlesGetRequest) => ({
    queryKey: [filters],
    queryFn: async () => {
      const response = await apiClient.qrBundle.v1QrBundlesGet(filters);
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
});
