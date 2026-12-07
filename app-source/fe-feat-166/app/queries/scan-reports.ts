import { createQueryKeys } from "@lukemorales/query-key-factory";
import type { QueryFunctionContext } from "@tanstack/react-query";
import { apiClient } from "~/api/client";
import type {
  DropdownApiV1DropdownScanReportUsersGetRequest,
  ScanReportApiV1ScanReportsHistoryGetRequest,
} from "~/sdk";

export type ScanReportAccess = {
  accountId: string;
  scope: "all" | "own";
};

export const scanReports = createQueryKeys("scanReports", {
  history: (access: ScanReportAccess, filters: ScanReportApiV1ScanReportsHistoryGetRequest) => ({
    queryKey: [{ ...access, ...filters }],
    queryFn: async ({ signal }: QueryFunctionContext) => {
      const response = await apiClient.scanReport.v1ScanReportsHistoryGet(filters, { signal });
      return response.data.data;
    },
  }),
  users: (access: ScanReportAccess, filters: DropdownApiV1DropdownScanReportUsersGetRequest) => ({
    queryKey: [{ ...access, ...filters }],
    queryFn: async ({ signal }: QueryFunctionContext) => {
      const response = await apiClient.dropdown.v1DropdownScanReportUsersGet(filters, { signal });
      return response.data.data;
    },
  }),
});
