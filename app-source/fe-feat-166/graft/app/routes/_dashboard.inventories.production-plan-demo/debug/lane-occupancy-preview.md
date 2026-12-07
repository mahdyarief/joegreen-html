# app/routes/_dashboard.inventories.production-plan-demo/debug/lane-occupancy-preview.ts

- PreviewLaneOccupancy · type · L4-L4 — type PreviewLaneOccupancy = { occupiedMm: number; availableMm: number; occupiedGroupKey: string | null };
- debugLaneOccupancy · function · L7-L12 — function debugLaneOccupancy(capacityMm: number | null, usage?: PreviewLaneOccupancy): Pick<RealPlanningLaneOption, "occupiedMm" | "availableMm" | "occupancyStatus" | "occupiedGroupKey">
- completePreviewOccupancy · function · L15-L23 — function completePreviewOccupancy(lanes: RealPlanningLaneOption[], occupancy: Record<string, PreviewLaneOccupancy> = {}): Record<string, PreviewLaneOccupancy>
- previewLaneOptions · function · L26-L36 — function previewLaneOptions( lanes: RealPlanningLaneOption[], occupancy: Record<string, PreviewLaneOccupancy> | undefined, ): RealPlanningLaneOption[]
