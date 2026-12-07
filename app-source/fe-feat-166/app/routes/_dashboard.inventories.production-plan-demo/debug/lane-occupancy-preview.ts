import type { RealPlanningLaneOption } from "~/sdk";

/** Local debug data only; not an SDK/API contract or persisted reservation. */
export type PreviewLaneOccupancy = { occupiedMm: number; availableMm: number; occupiedGroupKey: string | null };

/** Synthetic defaults belong only to fixture producers, never real API hydration. */
export function debugLaneOccupancy(capacityMm: number | null, usage?: PreviewLaneOccupancy): Pick<RealPlanningLaneOption, "occupiedMm" | "availableMm" | "occupancyStatus" | "occupiedGroupKey"> {
  const occupiedMm = usage?.occupiedMm ?? 0;
  const availableMm = capacityMm === null ? null : usage?.availableMm ?? capacityMm;
  return { occupiedMm, availableMm, occupiedGroupKey: usage?.occupiedGroupKey ?? null,
    occupancyStatus: availableMm === null ? null : availableMm === 0 ? "FULL" : occupiedMm === 0 ? "AVAILABLE" : "PARTIAL" };
}

/** Synthetic configured lanes are empty unless the scenario explicitly occupies them. */
export function completePreviewOccupancy(lanes: RealPlanningLaneOption[], occupancy: Record<string, PreviewLaneOccupancy> = {}): Record<string, PreviewLaneOccupancy> {
  const result: Record<string, PreviewLaneOccupancy> = {};
  for (const lane of lanes) {
    if (lane.laneStatus !== "CONFIGURED" || lane.capacityMm == null) continue;
    const usage = occupancy[lane.no];
    result[lane.no] = usage?.occupiedMm ? usage : { occupiedMm: 0, availableMm: lane.capacityMm, occupiedGroupKey: null };
  }
  return result;
}

/** Explicit debug-only adapter; real API options pass through without synthetic defaults. */
export function previewLaneOptions(
  lanes: RealPlanningLaneOption[],
  occupancy: Record<string, PreviewLaneOccupancy> | undefined,
): RealPlanningLaneOption[] {
  if (!occupancy) return lanes;
  return lanes.map(lane => {
    const usage = occupancy[lane.no];
    if (lane.laneStatus !== "CONFIGURED") return { ...lane, ...debugLaneOccupancy(null) };
    return !usage ? lane : { ...lane, ...debugLaneOccupancy(lane.capacityMm, usage) };
  });
}
