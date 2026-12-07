import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import { Permission } from "~/lib/permission";
import type {
  DropdownApiV1DropdownRolesGetRequest,
  UserGuideApiListUserGuidesRequest,
} from "~/sdk";

const normalizeListFilters = (
  filters: UserGuideApiListUserGuidesRequest = {},
) => ({
  page: filters.page ?? 1,
  pageSize: filters.pageSize ?? 10,
  search: filters.search?.trim() || undefined,
  format: filters.format,
});

export const userGuides = createQueryKeys("userGuides", {
  visibleRoles: (search?: string) => {
    const params = {
      permissionCode: Permission.SETTINGS_USER_GUIDE_READ,
      pageSize: 100,
      search: search?.trim() || undefined,
    } satisfies DropdownApiV1DropdownRolesGetRequest;

    return {
      queryKey: ["visibleRoles", params],
      queryFn: async () => {
        const response = await apiClient.dropdown.v1DropdownRolesGet(params);
        return response.data.data ?? [];
      },
    };
  },
  list: (filters: UserGuideApiListUserGuidesRequest = {}) => {
    const params = normalizeListFilters(filters);

    return {
      queryKey: ["list", params],
      queryFn: async () => {
        const response = await apiClient.userGuide.listUserGuides(params);
        const data = response.data.data;

        return {
          data: data?.records ?? [],
          total: data?.count ?? 0,
          page: data?.page ?? params.page,
          pageSize: data?.pageSize ?? params.pageSize,
          pageNum: data?.pageNum ?? 0,
        };
      },
    };
  },
  detail: (id: string) => ({
    queryKey: ["detail", id],
    queryFn: async () => {
      const response = await apiClient.userGuide.getUserGuide({ id });
      return response.data.data;
    },
  }),
});
