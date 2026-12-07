import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { apiClient } from "~/api/client";
import { requirePlanningData } from "~/lib/production-planning-api";
import type { RealPlanningErrorResponse } from "~/sdk";

export type PlanningPdfMode = "print" | "download";

export function usePlanningPdfAction() {
  return useMutation({
    retry: false,
    meta: { invalidates: [] },
    mutationFn: async ({ id, laneId, mode }: { id: string; laneId: string; mode: PlanningPdfMode }): Promise<Blob | string> => {
      try {
        if (mode === "print") {
          const response = await apiClient.productionPlanning.printProductionPlanningLanePdf({ id, laneId }, { responseType: "blob" });
          const blob = response.data;
          if (!(blob instanceof Blob) || blob.size === 0 || !blob.type.toLowerCase().startsWith("application/pdf")) {
            throw new Error("Unable to open the PDF for printing. Please try again.");
          }
          return blob;
        }
        const data = requirePlanningData((await apiClient.productionPlanning.getProductionPlanningLanePdfDownloadUrl({ id, laneId, download: "1" })).data.data);
        let url: URL;
        try { url = new URL(data.url); }
        catch { throw new Error("The download link is unavailable. Please try again."); }
        if (!["https:", "http:"].includes(url.protocol) || !Number.isFinite(Date.parse(data.expiresAt)) || Date.parse(data.expiresAt) <= Date.now()) {
          throw new Error("The download link is unavailable or has expired. Please try again.");
        }
        return url.href;
      } catch (error) {
        // Axios returns JSON error bodies as Blob when the Print request expects binary data.
        if (isAxiosError(error) && error.response?.data instanceof Blob) {
          let payload: RealPlanningErrorResponse | undefined;
          try { payload = JSON.parse(await error.response.data.text()); } catch { /* Fall back to the existing error presenter. */ }
          if (typeof payload?.message === "string" && payload.message.trim()) throw new Error(payload.message);
        }
        throw error;
      }
    },
  });
}
