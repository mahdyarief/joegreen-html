import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type {
  AccountApiV1AccountGetRequest,
  CustomerApiV1CustomerGetRequest,
  DropdownApiV1DropdownCustomersGetRequest,
  ProjectApiV1ProjectsGetRequest,
} from "~/sdk";

export const customers = createQueryKeys("customers", {
  list: (filters?: CustomerApiV1CustomerGetRequest) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      const response = await apiClient.customer.v1CustomerGet({
        page: filters?.page,
        pageSize: filters?.pageSize,
        search: filters?.search,
        status: filters?.status,
      });
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  dropdown: (filters: DropdownApiV1DropdownCustomersGetRequest) => ({
    queryKey: ["dropdown", filters],
    queryFn: async () => {
      const response = await apiClient.dropdown.v1DropdownCustomersGet({
        pageSize: filters?.pageSize ?? 100,
        search: filters?.search,
      });
      return response.data.data ?? [];
    },
  }),
  detail: (id: string) => ({
    queryKey: ["detail", id],
    queryFn: async () => {
      const response = await apiClient.customer.v1CustomerIdGet({
        id,
      });
      return response.data.data;
    },
    contextQueries: {
      projects: (
        filters?: Omit<ProjectApiV1ProjectsGetRequest, "customerId">,
      ) => ({
        queryKey: [filters],
        queryFn: async () => {
          const response = await apiClient.project.v1ProjectsGet({
            page: filters?.page,
            pageSize: filters?.pageSize,
            search: filters?.search,
            customerId: id,
            status: filters?.status,
          });
          return {
            data: response.data.data?.records ?? [],
            total: response.data.data?.count ?? 0,
          };
        },
      }),
      users: (filters?: Omit<AccountApiV1AccountGetRequest, "customerId">) => ({
        queryKey: [filters],
        queryFn: async () => {
          const response = await apiClient.account.v1AccountGet({
            page: filters?.page,
            pageSize: filters?.pageSize,
            search: filters?.search,
            status: filters?.status,
            roleId: filters?.roleId,
            customerId: id,
          });
          return {
            data: response.data.data?.records ?? [],
            total: response.data.data?.count ?? 0,
          };
        },
      }),
    },
  }),
});
