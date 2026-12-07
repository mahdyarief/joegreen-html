import { useState } from "react";
import { Button, Select } from "antd";
import type { RealPlanningLaneOption } from "~/sdk";
import type { LaneResult } from "~/lib/production-plan-demo-lanes";
import { extraUsageMm, type ExtraItem } from "~/lib/production-plan-demo-extras";
import { completePreviewOccupancy, debugLaneOccupancy, previewLaneOptions } from "./lane-occupancy-preview";
import { PRODUCTION_PLANNING_DEBUG_ENABLED } from "./production-planning-debug";

const variations = {
  empty: "Empty: restore available capacity",
  fits: "Compatible: keep allocation within capacity",
  shortage: "Shortage: allocation exceeds available capacity",
  full: "Full: no available capacity",
  group: "Different panel size",
  unready: "Lane needs configuration",
  missing: "Lane missing from Yard",
  mixed: "Multiple Lane issues",
} as const;
type Variation = keyof typeof variations;

/** Local facts only. The caller feeds the normal reducer; this never performs network operations. */
export function debugAvailabilityFacts(base: RealPlanningLaneOption[], allocation: LaneResult, extras: ExtraItem[], variation: Variation) {
  const selected = new Map(allocation.lanes.map(lane => [lane.BcResourceId, lane]));
  let ordinal = 0;
  const lanes = base.flatMap(option => {
    const lane = selected.get(option.BcResourceId);
    if (!lane || option.capacityMm == null) return [{ ...option }];
    const kind = variation === "mixed" ? (["full", "group", "unready"] as const)[ordinal++ % 3] : variation;
    if (kind === "missing") return [];
    if (kind === "unready") return [{ ...option, laneStatus: "NEEDS_CONFIGURATION" as const, capacityMm: null,
      ...debugLaneOccupancy(null), disabledReason: "Configure this lane before use." }];
    const demand = lane.usedMm + extras.filter(extra => extra.laneCode === lane.code).reduce((sum, extra) => sum + extraUsageMm(extra), 0);
    const availableMm = kind === "full" ? 0 : kind === "shortage" ? Math.max(0, demand - 1000)
      : kind === "fits" ? Math.min(option.capacityMm, demand + 5000) : kind === "group" ? Math.max(0, option.capacityMm - 1000) : option.capacityMm;
    const occupiedMm = option.capacityMm - availableMm;
    const usage = { occupiedMm, availableMm, occupiedGroupKey: occupiedMm === 0 ? null : kind === "group" ? `${lane.group.thicknessMm + 1}:${lane.group.diameterMm}` : lane.group.key };
    return [{ ...option, ...debugLaneOccupancy(option.capacityMm, usage) }];
  });
  const occupancy = Object.fromEntries(lanes.flatMap(lane => lane.availableMm == null ? [] : [[lane.no, {
    occupiedMm: lane.occupiedMm, availableMm: lane.availableMm, occupiedGroupKey: lane.occupiedGroupKey,
  }]]));
  const previewOccupancy = completePreviewOccupancy(lanes, occupancy);
  return { lanes: previewLaneOptions(lanes, previewOccupancy), previewOccupancy };
}

/** Mount only with a local wizard fixture. Removing this component removes the debug controls. */
export default function LaneAvailabilityDebug({ disabled, onApply }: { disabled: boolean; onApply: (variation: Variation) => void }) {
  const [variation, setVariation] = useState<Variation>("fits");
  if (!PRODUCTION_PLANNING_DEBUG_ENABLED) return null;
  return <div className="mb-4 flex flex-wrap items-center gap-3 rounded border border-orange-200 bg-orange-50 p-3">
    <span>Debug: update selected Lane availability</span>
    <Select<Variation> aria-label="Lane availability debug variation" className="w-80 max-w-full" disabled={disabled}
      value={variation} options={Object.entries(variations).map(([value, label]) => ({ value, label }))} onChange={setVariation} />
    <Button disabled={disabled} onClick={() => onApply(variation)}>Apply local sample</Button>
    <span className="text-body-2">Local facts only; no API request or save.</span>
  </div>;
}
