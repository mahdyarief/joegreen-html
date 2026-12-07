import type { QrBatchProgress, RealPlanningDetail } from "~/sdk";

export type PlanningOperationalProgress = {
  stockIn?: QrBatchProgress;
  stockOut?: QrBatchProgress;
  totalBundles: number;
};

/** Original totals include validated gaps; milestone counters are distinct from current stock. */
function milestone(bundles: number | undefined, total: number): QrBatchProgress | undefined {
  if (!Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(bundles) || bundles == null || bundles < 0 || bundles > total) return undefined;
  return { bundles, status: bundles === 0 ? "NOT_STARTED" : bundles === total ? "FULL" : "PARTIAL",
    statusLabel: bundles === 0 ? "Not Started" : bundles === total ? "Full" : "Partial" };
}

export function planningOperationalProgress(
  record: Pick<RealPlanningDetail, "status" | "totalBundles" | "stockInBundles"> & Partial<Pick<RealPlanningDetail, "stockOutBundles">>,
): PlanningOperationalProgress | null {
  if (record.status === "DRAFT") return null;
  return {
    stockIn: milestone(record.stockInBundles, record.totalBundles),
    stockOut: milestone(record.stockOutBundles, record.totalBundles),
    totalBundles: record.totalBundles,
  };
}
