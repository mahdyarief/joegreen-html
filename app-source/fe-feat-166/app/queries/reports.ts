import { createQueryKeys } from "@lukemorales/query-key-factory";
import { apiClient } from "~/api/client";
import type {
  ReportsApiV1ReportsCustomerComplaintSummaryGetRequest,
  ReportsApiV1ReportsCustomerComplaintTrendGetRequest,
  ReportsApiV1ReportsCustomerComplaintTopProductsGetRequest,
  ReportsApiV1ReportsCustomerComplaintDetailsGetRequest,
  ReportsApiV1ReportsCustomerActivityListGetRequest,
  ReportsApiV1ReportsCustomerActivitySummaryGetRequest,
  ReportsApiV1ReportsCustomerActivityTopCustomersGetRequest,
  ReportsApiV1ReportsCustomerActivityTrendGetRequest,
  ReportsApiV1ReportsOrderVolumeTrendHistoryGetRequest,
  ReportsApiV1ReportsOrderVolumeTrendOrderTrendGetRequest,
  ReportsApiV1ReportsOrderVolumeTrendSummaryGetRequest,
  ReportsApiV1ReportsOrderVolumeTrendVolumeTrendGetRequest,
  ReportsApiV1ReportsProductContributionListGetRequest,
  ReportsApiV1ReportsProductContributionSummaryGetRequest,
  ReportsApiV1ReportsProductContributionTopProductsGetRequest,
} from "~/sdk";

export const reports = createQueryKeys("reports", {
  customerComplaintSummary: (
    filters: ReportsApiV1ReportsCustomerComplaintSummaryGetRequest,
  ) => ({
    queryKey: ["customer-complaint-summary", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsCustomerComplaintSummaryGet(filters);
      return response.data.data;
    },
  }),
  customerComplaintTrend: (
    filters: ReportsApiV1ReportsCustomerComplaintTrendGetRequest,
  ) => ({
    queryKey: ["customer-complaint-trend", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsCustomerComplaintTrendGet(filters);
      return response.data.data;
    },
  }),
  customerComplaintTopProducts: (
    filters: ReportsApiV1ReportsCustomerComplaintTopProductsGetRequest,
  ) => ({
    queryKey: ["customer-complaint-top-products", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsCustomerComplaintTopProductsGet(filters);
      return response.data.data;
    },
  }),
  customerComplaintDetails: (
    filters: ReportsApiV1ReportsCustomerComplaintDetailsGetRequest,
  ) => ({
    queryKey: ["customer-complaint-details", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsCustomerComplaintDetailsGet(filters);
      return response.data.data;
    },
  }),
  customerActivityList: (
    filters: ReportsApiV1ReportsCustomerActivityListGetRequest,
  ) => ({
    queryKey: ["customer-activity-list", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsCustomerActivityListGet(filters);
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  customerActivitySummary: (
    filters: ReportsApiV1ReportsCustomerActivitySummaryGetRequest,
  ) => ({
    queryKey: ["customer-activity-summary", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsCustomerActivitySummaryGet(filters);
      return response.data.data;
    },
  }),
  customerActivityTopCustomers: (
    filters: ReportsApiV1ReportsCustomerActivityTopCustomersGetRequest,
  ) => ({
    queryKey: ["customer-activity-top-customers", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsCustomerActivityTopCustomersGet(
          filters,
        );
      return response.data.data ?? [];
    },
  }),
  customerActivityTrend: (
    filters: ReportsApiV1ReportsCustomerActivityTrendGetRequest,
  ) => ({
    queryKey: ["customer-activity-trend", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsCustomerActivityTrendGet(filters);
      return response.data.data ?? [];
    },
  }),
  orderVolumeTrendSummary: (
    filters: ReportsApiV1ReportsOrderVolumeTrendSummaryGetRequest,
  ) => ({
    queryKey: ["order-volume-trend-summary", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsOrderVolumeTrendSummaryGet(filters);
      return response.data.data;
    },
  }),
  orderVolumeTrendOrderTrend: (
    filters: ReportsApiV1ReportsOrderVolumeTrendOrderTrendGetRequest,
  ) => ({
    queryKey: ["order-volume-trend-order-trend", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsOrderVolumeTrendOrderTrendGet(filters);
      return response.data.data?.records ?? [];
    },
  }),
  orderVolumeTrendVolumeTrend: (
    filters: ReportsApiV1ReportsOrderVolumeTrendVolumeTrendGetRequest,
  ) => ({
    queryKey: ["order-volume-trend-volume-trend", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsOrderVolumeTrendVolumeTrendGet(
          filters,
        );
      return response.data.data?.records ?? [];
    },
  }),
  orderVolumeTrendHistory: (
    filters: ReportsApiV1ReportsOrderVolumeTrendHistoryGetRequest,
  ) => ({
    queryKey: ["order-volume-trend-history", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsOrderVolumeTrendHistoryGet(filters);
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  productContributionSummary: (
    filters: ReportsApiV1ReportsProductContributionSummaryGetRequest,
  ) => ({
    queryKey: ["product-contribution-summary", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsProductContributionSummaryGet(filters);
      return response.data.data;
    },
  }),
  productContributionTopProducts: (
    filters: ReportsApiV1ReportsProductContributionTopProductsGetRequest,
  ) => ({
    queryKey: ["product-contribution-top-products", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsProductContributionTopProductsGet(
          filters,
        );
      return response.data.data;
    },
  }),
  productContributionList: (
    filters: ReportsApiV1ReportsProductContributionListGetRequest,
  ) => ({
    queryKey: ["product-contribution-list", filters],
    queryFn: async () => {
      const response =
        await apiClient.reports.v1ReportsProductContributionListGet(filters);
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
});
