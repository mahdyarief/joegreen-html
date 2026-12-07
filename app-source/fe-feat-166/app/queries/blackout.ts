import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type { DeliveryBlackoutApiV1DeliveryBlackoutsGetRequest } from "~/sdk";

export const deliveryBlackouts = createQueryKeys("deliveryBlackouts", {
  list: (filters: DeliveryBlackoutApiV1DeliveryBlackoutsGetRequest = {}) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      const response =
        await apiClient.deliveryBlackout.v1DeliveryBlackoutsGet(filters);

      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),

  detail: (id: string) => ({
    queryKey: ["detail", id],
    queryFn: async () => {
      const response =
        await apiClient.deliveryBlackout.v1DeliveryBlackoutsIdGet({ id });
      return response.data.data;
    },
  }),
});
