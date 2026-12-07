import type { RealPlanningCreateInput, RealPlanningLaneOption, RealPlanningSourceInput } from "~/sdk";
import { processAutoBundles, type BundleResult, type PlanningLine } from "./production-plan-demo-bundles";
import { describeLaneGroups, type LaneResult, type LaneSelections, type DemoLane, type LaneBundle } from "./production-plan-demo-lanes";
import { laneExtraError, type ExtraItem } from "./production-plan-demo-extras";

export const PLANNING_LIMITS = { sources: 100, lanes: 100, bundles: 1000, pieces: 65535 } as const;
const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

/** Shared read-only projection for calculation and presentation; unreadable occupancy is not zero usage. */
export function planningLaneAvailability(option: RealPlanningLaneOption | undefined) {
  if (!option) return null;
  const { capacityMm, occupiedMm, availableMm, occupancyStatus, occupiedGroupKey } = option;
  if (option.laneStatus !== "CONFIGURED" || capacityMm == null || !Number.isSafeInteger(capacityMm)
    || capacityMm < 1 || capacityMm > 9999999) return null;
  if (!Number.isSafeInteger(occupiedMm) || occupiedMm < 0 || availableMm == null || !Number.isSafeInteger(availableMm)
    || availableMm !== Math.max(0, capacityMm - occupiedMm)
    || (occupiedMm === 0 ? occupiedGroupKey !== null : typeof occupiedGroupKey !== "string" || !/^\d+:\d+$/.test(occupiedGroupKey))
    || occupancyStatus !== (availableMm === 0 ? "FULL" : occupiedMm === 0 ? "AVAILABLE" : "PARTIAL")) {
    return null;
  }
  return { capacityMm, occupiedMm, availableMm, occupancyStatus, occupiedGroupKey };
}

/** Available capacity is BE-owned; absent or unreadable occupancy never means an empty Lane. */
export function planningLaneCapacity(option: RealPlanningLaneOption, groupKey: string): number {
  if (option.laneStatus !== "CONFIGURED") throw new Error("Select configured lanes from the current Yard.");
  const availability = planningLaneAvailability(option);
  if (!availability) throw new Error("Lane availability could not be loaded. Reload the Lane options before continuing.");
  const { availableMm, occupiedGroupKey } = availability;
  if (availableMm === 0) throw new Error("A selected Lane is full. Review the selected lanes.");
  if (occupiedGroupKey !== null && occupiedGroupKey !== groupKey) throw new Error("A selected Lane is used by another panel size. Review the selected lanes.");
  return availableMm;
}

export function realSourceError(line: PlanningLine): string | undefined {
  if (!line.ProductMasterId || !line.itemCode?.trim()) return "Product and item code are required.";
  if (!Number.isSafeInteger(line.lengthMm) || !line.lengthMm || line.lengthMm < 1 || line.lengthMm > 9999) return "Panel length must be a whole number from 1 to 9999 mm.";
  if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 4294967295) return "Enter a valid positive whole quantity.";
  if (!Number.isSafeInteger(line.diameterMm) || line.diameterMm == null || line.diameterMm < 0) return "Panel diameter is unavailable.";
}

export function realAutoBundles(lines: PlanningLine[]) {
  if (lines.length > PLANNING_LIMITS.sources) throw new Error("Select up to 100 sources, including Extra.");
  for (const line of lines) { const error = realSourceError(line); if (error) throw new Error(error); }
  const result = processAutoBundles(lines);
  if (result.totalBundles > PLANNING_LIMITS.bundles) throw new Error("This planning supports up to 1,000 bundles, including Extra. Reduce the quantity.");
  return result;
}

/** Bounded best-fit decreasing; no splitting, booking, solver or uniform-capacity assumption. */
export function realAutoLanes(result: BundleResult, options: RealPlanningLaneOption[], selections: LaneSelections): LaneResult {
  if (result.totalBundles > PLANNING_LIMITS.bundles) throw new Error("This planning supports up to 1,000 bundles.");
  const { groups, unavailableSources } = describeLaneGroups(result);
  if (unavailableSources.length) throw new Error("Panel grouping information is unavailable.");
  const byCode = new Map(options.map(lane => [lane.no, lane]));
  const lanes: DemoLane[] = [], taken = new Set<string>();
  if (Object.keys(selections).some(key => !groups.some(group => group.key === key))) throw new Error("Lane selections no longer match the sources.");
  for (const group of groups) {
    const codes = selections[group.key];
    if (!codes?.length) throw new Error("Select at least one lane for each group.");
    for (const code of codes) {
      const option = byCode.get(code);
      if (!option || option.laneStatus !== "CONFIGURED" || !Number.isSafeInteger(option.capacityMm) || option.capacityMm == null || option.capacityMm < 1 || option.capacityMm > 9999999 || taken.has(code)) throw new Error("Select distinct configured lanes from the current Yard.");
      taken.add(code);
      if (taken.size > PLANNING_LIMITS.lanes) throw new Error("Select up to 100 lanes.");
      lanes.push({ code, BcResourceId: option.BcResourceId, configuredCapacityMm: option.capacityMm,
        capacityMm: planningLaneCapacity(option, group.key), group, bundles: [], usedMm: 0, pcs: 0 });
    }
  }
  const bundles: LaneBundle[] = [];
  for (const group of result.groups) {
    if (!Number.isSafeInteger(group.bundleCount) || group.bundleCount < 1 || bundles.length + group.bundleCount > 1000) throw new Error("Bundle results exceed the planning limit.");
    for (let ordinal = 0; ordinal < group.bundleCount; ordinal++) bundles.push({
      id: `${group.id}:${ordinal + 1}`, line: group.line, pcs: group.pcsPerBundle,
      laneGroupKey: `${group.line.thicknessMm}:${group.line.diameterMm}`, usageMm: group.pcsPerBundle * group.line.lengthMm!,
    });
  }
  const ordinals = new Map(bundles.map((bundle, index) => [bundle.id, index]));
  bundles.sort((a, b) => b.usageMm - a.usageMm || compare(a.line.id, b.line.id) || ordinals.get(a.id)! - ordinals.get(b.id)!);
  const unallocated: LaneResult["unallocated"] = [];
  for (const bundle of bundles) {
    const compatible = lanes.filter(lane => lane.group.key === bundle.laneGroupKey);
    let best: DemoLane | undefined;
    for (const lane of compatible) {
      if (lane.capacityMm - lane.usedMm < bundle.usageMm) continue;
      if (!best || lane.capacityMm - lane.usedMm < best.capacityMm - best.usedMm
        || (lane.capacityMm - lane.usedMm === best.capacityMm - best.usedMm
          && (compare(lane.code, best.code) || compare(byCode.get(lane.code)!.BcResourceId, byCode.get(best.code)!.BcResourceId)) < 0)) best = lane;
    }
    if (!best) { unallocated.push({ ...bundle, reason: compatible.every(l => l.capacityMm < bundle.usageMm) ? "OVERSIZED" : "NO_LANE" }); continue; }
    best.bundles.push(bundle); best.usedMm += bundle.usageMm; best.pcs += bundle.pcs;
  }
  const allocatedBundles = lanes.reduce((n, lane) => n + lane.bundles.length, 0);
  const allocatedPcs = lanes.reduce((n, lane) => n + lane.pcs, 0);
  if (allocatedBundles + unallocated.length !== result.totalBundles
    || allocatedPcs + unallocated.reduce((n, b) => n + b.pcs, 0) !== result.totalPcs) throw new Error("Allocation quantities do not match. Process Auto Bundle again.");
  return { lanes, unallocated, allocatedBundles, allocatedPcs, usedMm: lanes.reduce((n, l) => n + l.usedMm, 0), totalBundles: result.totalBundles, totalPcs: result.totalPcs };
}

/** Payload contains identity and quantity only; all summaries/snapshots remain BE-owned. */
export function planningCreateInput(date: string, yardId: string, lines: PlanningLine[], extras: ExtraItem[], allocation: LaneResult, options: RealPlanningLaneOption[], status: RealPlanningCreateInput["status"]): RealPlanningCreateInput {
  const all = [...lines, ...extras];
  if (!all.length || all.length > 100 || allocation.unallocated.length) throw new Error("Review planning sources and allocate every bundle.");
  const keys = new Map(all.map((line, index) => [line.id, `source-${index + 1}`]));
  if (keys.size !== all.length) throw new Error("Duplicate planning source identity.");
  const sources: RealPlanningSourceInput[] = all.map(line => {
    const error = realSourceError(line); if (error) throw new Error(error);
    const base = { sourceKey: keys.get(line.id)!, plannedQty: line.quantity };
    if (line.kind === "SO") return { ...base, sourceType: "SO", OrderItemId: line.id.replace(/^so:/, "") };
    return { ...base, sourceType: line.kind, ProductMasterId: line.ProductMasterId!, lengthMm: line.lengthMm! };
  });
  const lanes = allocation.lanes.filter(lane => lane.bundles.length > 0).map(lane => {
    const option = options.find(o => o.no === lane.code);
    if (!option || option.BcResourceId !== lane.BcResourceId || option.capacityMm !== lane.configuredCapacityMm) throw new Error("Lane configuration changed. Process Auto Lane again.");
    // Availability-only changes do not invalidate an allocation that still fits, including Extra.
    const currentLane = { ...lane, capacityMm: planningLaneCapacity(option, lane.group.key) };
    if (currentLane.usedMm > currentLane.capacityMm) throw new Error("Selected Lane availability has changed. Review Auto Lane before saving.");
    const extraRows = extras.filter(e => e.laneCode === lane.code);
    for (const extra of extraRows) { const error = laneExtraError(extra, currentLane, extras.filter(e => e.id !== extra.id)); if (error) throw new Error(error); }
    return { BcResourceId: option.BcResourceId, bundles: [
      ...lane.bundles.map(bundle => ({ sourceKey: keys.get(bundle.line.id)!, piecesCount: bundle.pcs })),
      ...extraRows.map(extra => ({ sourceKey: keys.get(extra.id)!, piecesCount: extra.quantity })),
    ] };
  });
  const counts = new Map<string, number>(); let bundleCount = 0;
  if (new Set(lanes.map(lane => lane.BcResourceId)).size !== lanes.length) throw new Error("A lane can only be assigned once.");
  for (const lane of lanes) for (const bundle of lane.bundles) {
    bundleCount++;
    if (!bundle.sourceKey || !Number.isSafeInteger(bundle.piecesCount) || bundle.piecesCount < 1 || bundle.piecesCount > 65535) throw new Error("Each bundle must contain 1–65,535 PCS.");
    counts.set(bundle.sourceKey, (counts.get(bundle.sourceKey) ?? 0) + bundle.piecesCount);
  }
  if (!lanes.length || lanes.length > 100 || bundleCount > 1000 || sources.some(s => counts.get(s.sourceKey) !== s.plannedQty)) throw new Error("Planning quantities or limits do not match. Review the calculation.");
  return { status, productionDueDate: date, YardConfigurationId: yardId, sources, lanes };
}
