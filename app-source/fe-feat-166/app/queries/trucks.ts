import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type {
  DropdownApiV1DropdownTrucksGetRequest,
  TruckApiV1TrucksGetRequest,
} from "~/sdk";

export const trucks = createQueryKeys("trucks", {
  list: (filters?: TruckApiV1TrucksGetRequest) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      const response = await apiClient.truck.v1TrucksGet({
        page: filters?.page,
        pageSize: filters?.pageSize,
        status: filters?.status,
        size: filters?.size,
      });
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  dropdown: (filters?: DropdownApiV1DropdownTrucksGetRequest) => ({
    queryKey: ["dropdown", filters],
    queryFn: async () => {
      const response = await apiClient.dropdown.v1DropdownTrucksGet({
        pageSize: filters?.pageSize ?? 100,
      });
      return response.data.data ?? [];
    },
  }),
  detail: (id: string) => ({
    queryKey: ["detail", id],
    queryFn: async () => {
      const response = await apiClient.truck.v1TrucksIdGet({
        id,
      });
      return response.data.data;
    },
  }),
});
