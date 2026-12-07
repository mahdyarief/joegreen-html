import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type {
  DropdownApiV1DropdownProductMastersGetRequest,
  ProductMasterApiV1ProductMastersGetRequest,
} from "~/sdk";

export const products = createQueryKeys("products", {
  list: (filters?: ProductMasterApiV1ProductMastersGetRequest) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      const response = await apiClient.productMaster.v1ProductMastersGet({
        page: filters?.page,
        pageSize: filters?.pageSize,
        search: filters?.search,
        category: filters?.category,
        status: filters?.status,
      });
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  dropdown: (filters: DropdownApiV1DropdownProductMastersGetRequest) => ({
    queryKey: [filters],
    queryFn: async () => {
      const response = await apiClient.dropdown.v1DropdownProductMastersGet({
        pageSize: filters?.pageSize ?? 100,
        search: filters?.search,
        category: filters?.category,
        status: filters?.status,
        context: filters?.context,
        thicknessMm: filters?.thicknessMm,
        diameterMm: filters?.diameterMm,
        availableLengthMm: filters?.availableLengthMm,
      });
      return response.data.data ?? [];
    },
  }),
  detail: (id: string) => ({
    queryKey: ["detail", id],
    queryFn: async () => {
      const response = await apiClient.productMaster.v1ProductMastersIdGet({
        id,
      });
      return response.data.data;
    },
  }),
});
