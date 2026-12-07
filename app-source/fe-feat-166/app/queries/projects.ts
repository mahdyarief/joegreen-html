import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type {
  DropdownApiV1DropdownProjectsGetRequest,
  ProjectApiV1ProjectsGetRequest,
  ProjectApiV1ProjectsIdAllowedProductsGetRequest,
} from "~/sdk";

export const projects = createQueryKeys("projects", {
  list: (filters?: ProjectApiV1ProjectsGetRequest) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      const response = await apiClient.project.v1ProjectsGet({
        page: filters?.page,
        pageSize: filters?.pageSize,
        search: filters?.search,
        customerId: filters?.customerId,
        status: filters?.status,
        bsoStatus: filters?.bsoStatus,
      });
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  listAllowedProduct: (
    filters?: ProjectApiV1ProjectsIdAllowedProductsGetRequest,
  ) => ({
    queryKey: ["list-allowed-product", filters],
    queryFn: async () => {
      const response = await apiClient.project.v1ProjectsIdAllowedProductsGet({
        id: filters?.id!,
        ...filters,
      });
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  dropdown: (filters: DropdownApiV1DropdownProjectsGetRequest) => ({
    queryKey: [filters],
    queryFn: async () => {
      const response = await apiClient.dropdown.v1DropdownProjectsGet({
        pageSize: filters?.pageSize ?? 100,
        search: filters?.search,
        customerId: filters?.customerId,
        bsoStatus: filters?.bsoStatus,
      });
      return response.data.data ?? [];
    },
  }),
  detail: (id: string) => ({
    queryKey: ["detail", id],
    queryFn: async () => {
      const response = await apiClient.project.v1ProjectsIdGet({
        id,
      });
      return response.data.data;
    },
  }),
});
