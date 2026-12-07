import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient, axiosInstance } from "~/api/client";
import type {
  V1BcCustomersSearchGet200Response,
  V1BcCustomersImportPostRequest,
  V1BcItemsImportPostRequest,
  V1BcItemsSearchGet200ResponseData,
  V1BcItemsSearchGet200ResponseDataItemsInner,
  V1BcProjectsImportPostRequest,
  V1BcProjectsSearchGet200ResponseData,
  V1BcProjectsSearchGet200ResponseDataItemsInner,
  BcIntegrationApiV1BcIntegrationLogsGetRequest,
  BcIntegrationApiV1BcIntegrationLogsSummaryGetRequest,
  DropdownApiV1DropdownBcProductionOrderLinesGetRequest,
  DropdownApiV1DropdownBcResourcesGetRequest,
  V1BcIntegrationLogsGet200ResponseData,
  V1BcIntegrationLogsGet200ResponseDataRecordsInner,
  V1BcIntegrationLogsRunIdGet200ResponseData,
  V1BcIntegrationLogsRunIdRetryPost202ResponseData,
  V1BcIntegrationLogsSummaryGet200ResponseData,
  V1DropdownBcProductionOrderLinesGet200ResponseDataInner,
  V1DropdownBcResourcesGet200ResponseDataInner,
} from "~/sdk";

type SearchBcCustomersFilters = {
  customerNo?: string;
  customerName?: string;
  businessRegistrationNumber?: string;
  limit?: number;
};

export type SearchBcItemsFilters = {
  no?: string;
  description?: string;
  thickness?: number;
  hollow?: number;
  diameter?: number;
  width?: number;
  length?: number;
  wiredNonWired?: string;
  limit?: number;
};

export type BcItemSearchResponseData = V1BcItemsSearchGet200ResponseData;
export type BcItemSearchRow = V1BcItemsSearchGet200ResponseDataItemsInner;
export type BcItemImportPayload = V1BcItemsImportPostRequest;
export type SearchBcProjectsFilters = {
  codePrefix?: string;
  bsoNoPrefix?: string;
  projectName?: string;
  customerNoPrefix?: string;
  limit?: number;
};
export type BcProjectSearchResponseData = V1BcProjectsSearchGet200ResponseData;
export type BcProjectSearchRow =
  V1BcProjectsSearchGet200ResponseDataItemsInner;
export type BcProjectImportPayload = V1BcProjectsImportPostRequest;
export type BcIntegrationLogListFilters =
  BcIntegrationApiV1BcIntegrationLogsGetRequest;
export type BcIntegrationLogSummaryFilters =
  BcIntegrationApiV1BcIntegrationLogsSummaryGetRequest;
export type BcIntegrationLogListData = V1BcIntegrationLogsGet200ResponseData;
export type BcIntegrationLogRow =
  V1BcIntegrationLogsGet200ResponseDataRecordsInner;
export type BcIntegrationLogSummaryData =
  V1BcIntegrationLogsSummaryGet200ResponseData;
export type BcIntegrationLogDetailData =
  V1BcIntegrationLogsRunIdGet200ResponseData;
export type BcIntegrationLogRetryData =
  V1BcIntegrationLogsRunIdRetryPost202ResponseData;
export type BcProductionOrderLineDropdownItem =
  V1DropdownBcProductionOrderLinesGet200ResponseDataInner;
export type BcResourceDropdownItem =
  V1DropdownBcResourcesGet200ResponseDataInner;

export const bcIntegration = createQueryKeys("bcIntegration", {
  customerSyncStatus: () => ({
    queryKey: ["customer-sync-status"],
    queryFn: async () => {
      const response =
        await apiClient.bcIntegration.v1BcMasterSyncCustomersStatusGet();

      return response.data.data;
    },
  }),
  itemSyncStatus: () => ({
    queryKey: ["item-sync-status"],
    queryFn: async () => {
      const response =
        await apiClient.bcIntegration.v1BcMasterSyncItemsStatusGet();

      return response.data.data;
    },
  }),
  bsoSyncStatus: () => ({
    queryKey: ["bso-sync-status"],
    queryFn: async () => {
      const response =
        await apiClient.bcIntegration.v1BcBsoSyncBlanketSalesOrdersStatusGet();

      return response.data.data;
    },
  }),
  productionOrderSyncStatus: () => ({
    queryKey: ["production-order-sync-status"],
    queryFn: async () => {
      const response =
        await apiClient.bcIntegration.v1BcProdOrderSyncProductionOrdersStatusGet();

      return response.data.data;
    },
  }),
  productionOrderLinesDropdown: (
    filters: DropdownApiV1DropdownBcProductionOrderLinesGetRequest,
  ) => ({
    queryKey: ["production-order-lines-dropdown", filters],
    queryFn: async () => {
      const response =
        await apiClient.dropdown.v1DropdownBcProductionOrderLinesGet({
          pageSize: filters.pageSize ?? 20,
          search: filters.search,
          productMasterId: filters.productMasterId,
          itemId: filters.itemId,
        });

      return response.data.data ?? [];
    },
  }),
  resourcesDropdown: (filters: DropdownApiV1DropdownBcResourcesGetRequest) => ({
    queryKey: ["resources-dropdown", filters],
    queryFn: async () => {
      const response = await apiClient.dropdown.v1DropdownBcResourcesGet({
        pageSize: filters.pageSize ?? 100,
        search: filters.search || undefined,
      });

      return response.data.data ?? [];
    },
  }),
  customerImportStatus: (jobId: string) => ({
    queryKey: ["customer-import-status", jobId],
    queryFn: async () => {
      const response =
        await apiClient.bcIntegration.v1BcCustomersImportJobIdStatusGet({
          jobId,
        });

      return response.data.data;
    },
  }),
  itemImportStatus: (jobId: string) => ({
    queryKey: ["item-import-status", jobId],
    queryFn: async () => {
      const response =
        await apiClient.bcIntegration.v1BcItemsImportJobIdStatusGet({
          jobId,
        });

      return response.data.data;
    },
  }),
  projectImportStatus: (jobId: string) => ({
    queryKey: ["project-import-status", jobId],
    queryFn: async () => {
      const response =
        await apiClient.bcIntegration.v1BcProjectsImportJobIdStatusGet({
          jobId,
        });

      return response.data.data;
    },
  }),
  logs: (filters: BcIntegrationLogListFilters) => ({
    queryKey: ["logs", filters],
    queryFn: async () => {
      const response =
        await apiClient.bcIntegration.v1BcIntegrationLogsGet(filters);

      return response.data.data;
    },
  }),
  logSummary: (filters: BcIntegrationLogSummaryFilters) => ({
    queryKey: ["log-summary", filters],
    queryFn: async () => {
      const response =
        await apiClient.bcIntegration.v1BcIntegrationLogsSummaryGet(filters);

      return response.data.data;
    },
  }),
  logDetail: (runId: string) => ({
    queryKey: ["log-detail", runId],
    queryFn: async () => {
      const response =
        await apiClient.bcIntegration.v1BcIntegrationLogsRunIdGet({
          runId,
        });

      return response.data.data;
    },
  }),
});

export async function searchBcCustomers(
  filters: SearchBcCustomersFilters,
) {
  const response =
    await axiosInstance.get<V1BcCustomersSearchGet200Response>(
      "/v1/bc/customers/search",
      {
        params: {
          customerNo: filters.customerNo,
          customerName: filters.customerName,
          businessRegistrationNumber: filters.businessRegistrationNumber,
          limit: filters.limit,
        },
      },
    );

  return response.data.data;
}

export async function importBcCustomers(payload: V1BcCustomersImportPostRequest) {
  const response = await apiClient.bcIntegration.v1BcCustomersImportPost({
    v1BcCustomersImportPostRequest: payload,
  });

  return response.data.data;
}

export async function searchBcItems(filters: SearchBcItemsFilters) {
  const response = await apiClient.bcIntegration.v1BcItemsSearchGet({
    no: filters.no,
    description: filters.description,
    thickness: filters.thickness,
    hollow: filters.hollow,
    diameter: filters.diameter,
    width: filters.width,
    length: filters.length,
    wiredNonWired: filters.wiredNonWired,
    limit: filters.limit,
  });

  return response.data.data;
}

export async function importBcItems(payload: BcItemImportPayload) {
  const response = await apiClient.bcIntegration.v1BcItemsImportPost({
    v1BcItemsImportPostRequest: payload,
  });

  return response.data.data;
}

export async function searchBcProjects(filters: SearchBcProjectsFilters) {
  const response = await apiClient.bcIntegration.v1BcProjectsSearchGet({
    codePrefix: filters.codePrefix,
    bsoNoPrefix: filters.bsoNoPrefix,
    projectName: filters.projectName,
    customerNoPrefix: filters.customerNoPrefix,
    limit: filters.limit,
  });

  return response.data.data;
}

export async function importBcProjects(payload: BcProjectImportPayload) {
  const response = await apiClient.bcIntegration.v1BcProjectsImportPost({
    v1BcProjectsImportPostRequest: payload,
  });

  return response.data.data;
}

export async function enqueueBcCustomerSync() {
  const response = await apiClient.bcIntegration.v1BcMasterSyncCustomersPost();

  return response.data.data;
}

export async function enqueueBcItemSync() {
  const response = await apiClient.bcIntegration.v1BcMasterSyncItemsPost();

  return response.data.data;
}

export async function enqueueBcBsoSync() {
  const response =
    await apiClient.bcIntegration.v1BcBsoSyncBlanketSalesOrdersPost();

  return response.data.data;
}

export async function enqueueBcProductionOrderSync() {
  await apiClient.bcIntegration.v1BcProdOrderSyncProductionOrdersPost();
}

export async function retryBcIntegrationLog(runId: string) {
  const response =
    await apiClient.bcIntegration.v1BcIntegrationLogsRunIdRetryPost({
      runId,
    });

  return response.data.data;
}
