import { bestFitDecreasing } from "bin-packer";
import { demoYards, laneCodes } from "~/lib/production-plan-demo";
import {
  isPositiveInteger, planningLineError,
  type BundleGroup, type BundleResult, type PlanningLine,
} from "~/lib/production-plan-demo-bundles";

// Demo resource guard, not a business limit on real production plans.
export const MAX_DEMO_LANE_BUNDLES = 5000;

export type LaneSelections = Readonly<Partial<Record<string, readonly string[]>>>;
type LaneDimensions = { thicknessMm: number; diameterMm: number };
export type LaneProductGroup = LaneDimensions & {
  key: string;
  bundleCount: number;
  requiredMm: number;
};

function dimensionsOf(line: PlanningLine): LaneDimensions | null {
  const { thicknessMm, diameterMm } = line;
  return isPositiveInteger(thicknessMm) && typeof diameterMm === "number"
    && Number.isSafeInteger(diameterMm) && diameterMm >= 0
    ? { thicknessMm, diameterMm } : null;
}

function groupKey({ thicknessMm, diameterMm }: LaneDimensions) {
  return `${thicknessMm}:${diameterMm}`;
}

/** Count requirements from compact bundle groups without expanding instances. */
export function describeLaneGroups(result: BundleResult | null) {
  const groups = new Map<string, LaneProductGroup>();
  const unavailableSources = new Map<string, PlanningLine>();
  for (const { line, bundleCount, pcsPerBundle } of result?.groups ?? []) {
    const dimensions = dimensionsOf(line);
    if (!dimensions) {
      unavailableSources.set(line.id, line);
      continue;
    }
    const key = groupKey(dimensions);
    const group = groups.get(key) ?? { ...dimensions, key, bundleCount: 0, requiredMm: 0 };
    group.bundleCount += bundleCount;
    group.requiredMm += bundleCount * pcsPerBundle * (line.lengthMm ?? 0);
    groups.set(key, group);
  }
  return {
    groups: [...groups.values()].sort((a, b) => a.thicknessMm - b.thicknessMm || a.diameterMm - b.diameterMm),
    unavailableSources: [...unavailableSources.values()],
  };
}

export type LaneBundle = {
  id: string;
  laneGroupKey: string;
  line: PlanningLine;
  pcs: number;
  usageMm: number;
};

export type DemoLane = {
  code: string;
  /** Real allocations retain physical identity and configured capacity separately from packing capacity. */
  BcResourceId?: string;
  configuredCapacityMm?: number;
  capacityMm: number;
  group: LaneProductGroup;
  bundles: LaneBundle[];
  usedMm: number;
  pcs: number;
};

export type UnallocatedBundle = LaneBundle & { reason: "OVERSIZED" | "NO_LANE" };

export type LaneResult = {
  lanes: DemoLane[];
  unallocated: UnallocatedBundle[];
  allocatedBundles: number;
  allocatedPcs: number;
  usedMm: number;
  totalBundles: number;
  totalPcs: number;
};

/** Stable source order before the library's stable descending-size sort. */
function compareGroups(left: BundleGroup, right: BundleGroup): number {
  return (left.line.orderId ?? Infinity) - (right.line.orderId ?? Infinity)
    || (left.line.displayOrder ?? 0) - (right.line.displayOrder ?? 0)
    || left.line.id.localeCompare(right.line.id)
    || right.pcsPerBundle - left.pcsPerBundle
    || left.id.localeCompare(right.id);
}

/** Expand bounded, validated groups only after checking every count and source total. */
function expandBundles(result: BundleResult): LaneBundle[] {
  let count = 0;
  let pcs = 0;
  let usageMm = 0;
  const groupIds = new Set<string>();
  const sourceTotals = new Map<string, { expected: number; actual: number }>();
  for (const group of result.groups) {
    const error = planningLineError(group.line);
    if (error) throw new Error(error);
    if (groupIds.has(group.id) || !isPositiveInteger(group.bundleCount)
      || !isPositiveInteger(group.pcsPerBundle) || group.pcsPerBundle > group.line.maxPcsPerBundle!) {
      throw new Error("Bundle results are invalid. Please process auto bundle again.");
    }
    groupIds.add(group.id);
    count += group.bundleCount;
    pcs += group.bundleCount * group.pcsPerBundle;
    usageMm += group.bundleCount * group.pcsPerBundle * group.line.lengthMm!;
    if (!Number.isSafeInteger(count) || count > MAX_DEMO_LANE_BUNDLES) {
      throw new Error("This simulation supports up to 5,000 bundles. Reduce the planning quantity and process Auto Bundle again.");
    }
    if (!Number.isSafeInteger(pcs) || !Number.isSafeInteger(usageMm)) {
      throw new Error("The selection exceeds the supported calculation size.");
    }
    const source = sourceTotals.get(group.line.id) ?? { expected: group.line.quantity, actual: 0 };
    source.actual += group.bundleCount * group.pcsPerBundle;
    sourceTotals.set(group.line.id, source);
  }
  if (!count || count !== result.totalBundles || pcs !== result.totalPcs
    || [...sourceTotals.values()].some((source) => source.expected !== source.actual)) {
    throw new Error("Bundle quantities do not match the selected lines. Please process auto bundle again.");
  }

  return [...result.groups].sort(compareGroups).flatMap((group) =>
    Array.from({ length: group.bundleCount }, (_, ordinal) => ({
      id: `${group.id}:${ordinal + 1}`,
      laneGroupKey: groupKey(dimensionsOf(group.line)!),
      line: group.line,
      pcs: group.pcsPerBundle,
      usageMm: group.pcsPerBundle * group.line.lengthMm!,
    })),
  );
}

/** Pack each group independently; bins beyond its assigned lanes remain unallocated. */
export function processAutoLanes(result: BundleResult, yardCode: string | undefined, lanesByGroup: LaneSelections): LaneResult {
  const yard = demoYards.find((candidate) => candidate.code === yardCode);
  if (!yard) throw new Error("Select a yard.");
  const { groups, unavailableSources } = describeLaneGroups(result);
  if (unavailableSources.length) throw new Error("Thickness or diameter is unavailable for some planning sources.");
  const allowed = new Set(laneCodes(yard));
  const groupKeys = new Set(groups.map(({ key }) => key));
  if (Object.keys(lanesByGroup).some((key) => !groupKeys.has(key))) {
    throw new Error("Lane selections no longer match the bundle groups.");
  }
  const taken = new Set<string>();
  for (const { key } of groups) {
    const codes = lanesByGroup[key];
    if (!codes?.length) throw new Error("Select at least one lane for each product group.");
    for (const code of codes) {
      if (!allowed.has(code)) throw new Error("The selected lanes do not belong to this yard.");
      if (taken.has(code)) throw new Error("A lane can only be assigned once.");
      taken.add(code);
    }
  }
  const bundles = expandBundles(result);
  const lanes: DemoLane[] = [];
  const byGroup = new Map<string, LaneBundle[]>();
  for (const bundle of bundles) {
    const group = byGroup.get(bundle.laneGroupKey) ?? [];
    group.push(bundle);
    byGroup.set(bundle.laneGroupKey, group);
  }

  const unallocated: UnallocatedBundle[] = [];
  for (const group of groups) {
    // The library mutates/sorts its input; never pass stored bundle/group arrays.
    const packed = bestFitDecreasing([...(byGroup.get(group.key) ?? [])], (bundle) => bundle.usageMm, yard.capacityMm);
    unallocated.push(...packed.oversized.map((bundle) => ({ ...bundle, reason: "OVERSIZED" as const })));
    unallocated.push(...(packed.unpacked ?? []).map((bundle) => ({ ...bundle, reason: "NO_LANE" as const })));
    const codes = [...lanesByGroup[group.key]!].sort();
    for (const [index, code] of codes.entries()) {
      const bin = packed.bins[index] ?? [];
      lanes.push({ code, group, capacityMm: yard.capacityMm, bundles: bin,
        usedMm: bin.reduce((sum, bundle) => sum + bundle.usageMm, 0),
        pcs: bin.reduce((sum, bundle) => sum + bundle.pcs, 0) });
    }
    for (const bin of packed.bins.slice(codes.length)) {
      unallocated.push(...bin.map((bundle) => ({ ...bundle, reason: "NO_LANE" as const })));
    }
  }

  const allocated = lanes.flatMap((lane) => lane.bundles);
  const accounted = [...allocated, ...unallocated];
  const expected = new Set(bundles.map((bundle) => bundle.id));
  const actual = new Set(accounted.map((bundle) => bundle.id));
  const accountedPcs = accounted.reduce((sum, bundle) => sum + bundle.pcs, 0);
  const accountedMm = accounted.reduce((sum, bundle) => sum + bundle.usageMm, 0);
  const expectedMm = bundles.reduce((sum, bundle) => sum + bundle.usageMm, 0);
  if (accounted.length !== bundles.length || actual.size !== expected.size
    || accounted.some((bundle) => !expected.has(bundle.id))
    || accountedPcs !== result.totalPcs || accountedMm !== expectedMm
    || lanes.some((lane) => lane.usedMm > lane.capacityMm
      || lane.bundles.some((bundle) => bundle.laneGroupKey !== lane.group.key))) {
    throw new Error("Lane allocation could not be reconciled. No allocation was accepted.");
  }

  return {
    lanes, unallocated,
    allocatedBundles: allocated.length,
    allocatedPcs: allocated.reduce((sum, bundle) => sum + bundle.pcs, 0),
    usedMm: lanes.reduce((sum, lane) => sum + lane.usedMm, 0),
    totalBundles: result.totalBundles,
    totalPcs: result.totalPcs,
  };
}
