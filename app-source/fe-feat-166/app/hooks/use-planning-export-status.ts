import { useQuery } from "@tanstack/react-query";
import { queries } from "~/queries";
import type { PlanningExportStatusResponseData, RealPlanningDetail } from "~/sdk";

/** Shared by the Detail summary and Lane actions; no polling or focus refresh. */
export function usePlanningExportStatus(detail: RealPlanningDetail | undefined) {
  return useQuery({
    ...queries.productionPlannings.exportStatus(detail?.id ?? ""),
    enabled: detail?.status === "PROCESSED",
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
    select: (data: PlanningExportStatusResponseData) => {
      const expected = new Set(detail?.lanes.map(lane => lane.id));
      const seen = new Set<string>();
      if (!Array.isArray(data.lanes) || expected.size !== detail?.laneCount || data.lanes.length !== expected.size || data.lanes.length === 0) {
        throw new Error("Unable to check PDF availability. Reload the page to try again.");
      }
      for (const lane of data.lanes) {
        if (!lane || !expected.has(lane.id) || seen.has(lane.id) ||
          !["PENDING", "PROCESSING", "READY", "FAILED"].includes(lane.exportStatus ?? "") ||
          (lane.exportStatus === "READY" && (typeof lane.ExportUploadId !== "string" || !lane.ExportUploadId.trim()))) {
          throw new Error("Unable to check PDF availability. Reload the page to try again.");
        }
        seen.add(lane.id);
      }
      return data;
    },
  });
}
