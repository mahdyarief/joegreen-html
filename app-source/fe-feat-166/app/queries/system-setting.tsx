import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";

export const systemSetting = createQueryKeys("systemSetting", {
  detail: (key: string) => ({
    queryKey: ["detail", key],
    queryFn: async () => {
      const response =
        await apiClient.systemSetting.v1SystemSettingsKeyKeyGet({
          key,
        });

      return response.data.data;
    },
  }),
  orderLeadTimes: () => ({
    queryKey: ["orderLeadTimes"],
    queryFn: async () => {
      const response =
        await apiClient.systemSetting.v1SystemSettingsOrderLeadTimesGet();

      return response.data.data ?? [];
    },
  }),
});
