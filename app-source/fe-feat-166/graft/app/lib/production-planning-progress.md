# app/lib/production-planning-progress.ts

- PlanningOperationalProgress · type · L3-L7 — type PlanningOperationalProgress = { stockIn?: QrBatchProgress; stockOut?: QrBatchProgress; totalBundles: number; };
- milestone · function · L10-L14 — function milestone(bundles: number | undefined, total: number): QrBatchProgress | undefined
- planningOperationalProgress · function · L16-L25 — function planningOperationalProgress( record: Pick<RealPlanningDetail, "status" | "totalBundles" | "stockInBundles"> & Partial<Pick<RealPlanningDetail, "stockOutBundles">>, ): PlanningOperationalProgress | null
