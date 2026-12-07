import { createQueryKeys } from "@lukemorales/query-key-factory";
import type { NotificationApiV1NotificationsMeGetRequest } from "~/sdk";
import { apiClient } from "~/api/client";

export const notification = createQueryKeys("notification", {
  list: (filters?: NotificationApiV1NotificationsMeGetRequest) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      const response = await apiClient.notification.v1NotificationsMeGet({
        page: filters?.page,
        pageSize: filters?.pageSize,
        status: filters?.status,
      });
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  unRead: () => ({
    queryKey: ["notifications", "unreadCount"],
    queryFn: async () => {
      const response =
        await apiClient.notification.v1NotificationsUnreadCountGet();
      return response.data.data;
    },
  }),
});
