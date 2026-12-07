import { getPanelLengthError, type PanelLengthConfiguration } from "./order-panel-length";
import { isPositiveInteger, type PlanningLine } from "./production-plan-demo-bundles";
import type { DemoLane, LaneResult } from "./production-plan-demo-lanes";

export type ExtraItem = Extract<PlanningLine, { kind: "EXTRA" }> & PanelLengthConfiguration;

/** Eligibility always uses the regular allocation, never balance after extras. */
export function canAddLaneExtra(lane: DemoLane): boolean {
  const remaining = lane.capacityMm - lane.usedMm;
  return lane.usedMm > 0 && lane.bundles.length > 0 && remaining > 0;
}

/** Keep all capacity arithmetic in integer millimeters. */
export function extraUsageMm(extra: ExtraItem): number {
  return extra.quantity * (extra.lengthMm ?? 0);
}

/** Validate one additional quantity; existing matching bundles consume capacity too. */
export function laneExtraError(extra: ExtraItem, lane: DemoLane, extras: ExtraItem[]): string | undefined {
  if (!canAddLaneExtra(lane)) return "This lane is not eligible for extra items.";
  if (extra.category !== "PANEL" || !extra.ProductMasterId || !extra.itemCode) return "Select a valid panel product.";
  if (extra.thicknessMm !== lane.group.thicknessMm || extra.diameterMm !== lane.group.diameterMm) return "Product dimensions must match the lane group.";
  const lengthError = getPanelLengthError(extra.lengthMm, extra);
  if (lengthError) return lengthError;
  if (!isPositiveInteger(extra.quantity)) return "Enter a positive whole quantity.";
  const used = extras.filter((row) => row.laneCode === lane.code).reduce((sum, row) => sum + extraUsageMm(row), 0);
  const additional = extraUsageMm(extra);
  if (!Number.isSafeInteger(additional) || !Number.isSafeInteger(used + additional)
    || additional > lane.capacityMm - lane.usedMm - used) return "Extra quantity exceeds the remaining lane capacity.";
}

/** Project extras for display without changing regular packing or conservation checks. */
export function lanesWithExtras(result: LaneResult | null, extras: ExtraItem[]): DemoLane[] {
  if (!result) return [];
  const byLane = new Map<string, ExtraItem[]>();
  for (const extra of extras) {
    const rows = byLane.get(extra.laneCode) ?? [];
    rows.push(extra);
    byLane.set(extra.laneCode, rows);
  }
  return result.lanes.map((lane) => {
    const rows = byLane.get(lane.code) ?? [];
    return { ...lane, usedMm: lane.usedMm + rows.reduce((sum, row) => sum + extraUsageMm(row), 0),
      pcs: lane.pcs + rows.reduce((sum, row) => sum + row.quantity, 0),
      bundles: [...lane.bundles, ...rows.map((line) => ({ id: line.id, line, pcs: line.quantity,
        usageMm: extraUsageMm(line), laneGroupKey: lane.group.key }))] };
  });
}
