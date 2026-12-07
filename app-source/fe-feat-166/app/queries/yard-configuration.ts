import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type {
  DropdownApiV1DropdownYardCandidatesGetRequest,
  YardConfigurationApiV1YardConfigurationsGetRequest,
} from "~/sdk";

export const yardConfiguration = createQueryKeys("yardConfiguration", {
  list: (filters: YardConfigurationApiV1YardConfigurationsGetRequest = {}) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      const response =
        await apiClient.yardConfiguration.v1YardConfigurationsGet(filters);

      return response.data.data;
    },
  }),

  detail: (id: string) => ({
    queryKey: ["detail", id],
    queryFn: async () => {
      const response =
        await apiClient.yardConfiguration.v1YardConfigurationsIdGet({ id });

      return response.data.data;
    },
  }),

  candidates: (
    filters: DropdownApiV1DropdownYardCandidatesGetRequest = {},
  ) => ({
    queryKey: ["candidates", filters],
    queryFn: async () => {
      const response = await apiClient.dropdown.v1DropdownYardCandidatesGet({
        ...filters,
        pageSize: filters.pageSize ?? 100,
      });

      return response.data.data;
    },
  }),

  candidateLanes: (id: string) => ({
    queryKey: ["candidate-lanes", id],
    queryFn: async () => {
      const response =
        await apiClient.dropdown.v1DropdownYardCandidatesIdLanesGet({ id });

      return response.data.data;
    },
  }),

  resourceSyncStatus: () => ({
    queryKey: ["resource-sync-status"],
    queryFn: async () => {
      const response =
        await apiClient.bcIntegration.v1BcResourceSyncResourcesStatusGet();

      return response.data.data;
    },
  }),
});

export async function enqueueYardResourceSync() {
  const response =
    await apiClient.bcIntegration.v1BcResourceSyncResourcesPost({ body: {} });

  return response.data.data;
}
