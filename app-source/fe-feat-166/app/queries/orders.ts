import { createQueryKeys } from "@lukemorales/query-key-factory";
import type { QueryFunctionContext } from "@tanstack/react-query";
import { apiClient } from "~/api/client";
import { V1DropdownOrdersGetContextEnum, V1DropdownOrdersOrderIdItemsGetContextEnum } from "~/sdk";
import type {
  DropdownApiV1DropdownOrdersGetRequest,
  DropdownApiV1DropdownOrdersOrderIdItemsGetRequest,
  OrderApiV1OrdersAvailableProductsGetRequest,
  OrderApiV1OrdersGetRequest,
  OrderApiV1OrdersOrderIdBcSoStagingStatusGetRequest,
  OrderApiV1OrdersOrderIdReplacementClaimsGetRequest,
  OrderApiV1OrdersOrderIdStatusLogsGetRequest,
} from "~/sdk";

export const orders = createQueryKeys("orders", {
  planningDropdown: (search: string) => ({
    queryKey: [V1DropdownOrdersGetContextEnum.ProductionPlanningPrototype, search, 100],
    queryFn: async ({ signal }: QueryFunctionContext) => {
      const response = await apiClient.dropdown.v1DropdownOrdersGet(
        { context: V1DropdownOrdersGetContextEnum.ProductionPlanningPrototype, search, pageSize: 100 },
        { signal },
      );
      if (!Array.isArray(response.data.data)) {
        throw new Error("Sales orders are unavailable.");
      }
      return response.data.data;
    },
  }),
  planningItems: (orderId: number) => ({
    queryKey: [orderId, V1DropdownOrdersOrderIdItemsGetContextEnum.ProductionPlanningPrototype, 50],
    queryFn: async ({ signal }: QueryFunctionContext) => {
      const response = await apiClient.dropdown.v1DropdownOrdersOrderIdItemsGet(
        { orderId, context: V1DropdownOrdersOrderIdItemsGetContextEnum.ProductionPlanningPrototype, pageSize: 50 },
        { signal },
      );
      if (!Array.isArray(response.data.data)) {
        throw new Error("Sales order lines are unavailable.");
      }
      return response.data.data;
    },
  }),
  list: (filters?: OrderApiV1OrdersGetRequest) => ({
    queryKey: ["list", filters],
    queryFn: async () => {
      const response = await apiClient.order.v1OrdersGet(filters);
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  availableProducts: (
    filters: OrderApiV1OrdersAvailableProductsGetRequest,
  ) => ({
    queryKey: ["available-products", filters],
    queryFn: async () => {
      const response =
        await apiClient.order.v1OrdersAvailableProductsGet(filters);
      return {
        data: response.data.data?.records ?? [],
        total: response.data.data?.count ?? 0,
      };
    },
  }),
  detail: (orderId: string) => ({
    queryKey: [orderId],
    queryFn: async () => {
      const response = await apiClient.order.v1OrdersIdGet({
        id: orderId,
      });
      return response.data.data;
    },
    contextQueries: {
      logs: (
        filters: Omit<OrderApiV1OrdersOrderIdStatusLogsGetRequest, "orderId">,
      ) => ({
        queryKey: [filters],
        queryFn: async () => {
          const response = await apiClient.order.v1OrdersOrderIdStatusLogsGet({
            ...filters,
            orderId,
          });
          return {
            data: response.data.data?.records ?? [],
            total: response.data.data?.count ?? 0,
          };
        },
      }),
      replacementClaims: (
        filters: Omit<
          OrderApiV1OrdersOrderIdReplacementClaimsGetRequest,
          "orderId"
        >,
      ) => ({
        queryKey: [filters],
        queryFn: async () => {
          const response =
            await apiClient.order.v1OrdersOrderIdReplacementClaimsGet({
              ...filters,
              orderId,
            });
          return {
            data: response.data.data?.records ?? [],
            total: response.data.data?.count ?? 0,
          };
        },
      }),
    },
  }),
  bcSoStagingStatus: (
    filters: OrderApiV1OrdersOrderIdBcSoStagingStatusGetRequest,
  ) => ({
    queryKey: ["bc-so-staging-status", filters.orderId],
    queryFn: async () => {
      const response =
        await apiClient.order.v1OrdersOrderIdBcSoStagingStatusGet(filters);
      return response.data.data ?? null;
    },
  }),
  dropdown: (filters: DropdownApiV1DropdownOrdersGetRequest) => ({
    queryKey: [filters],
    queryFn: async () => {
      const response = await apiClient.dropdown.v1DropdownOrdersGet(filters);
      return response.data.data ?? [];
    },
  }),
  dropdownItems: (filters: DropdownApiV1DropdownOrdersOrderIdItemsGetRequest) => ({
    queryKey: [filters],
    queryFn: async () => {
      const response = await apiClient.dropdown.v1DropdownOrdersOrderIdItemsGet(
        filters,
      );
      return response.data.data ?? [];
    },
  }),
  config: {
    queryKey: null,
    queryFn: async () => {
      const response = await apiClient.order.v1OrdersConfigGet();
      return response.data.data ?? null;
    },
  },
});
