# app/lib/production-plan-demo-lanes.ts

- LaneSelections · type · L11-L11 — type LaneSelections = Readonly<Partial<Record<string, readonly string[]>>>;
- LaneDimensions · type · L12-L12 — type LaneDimensions = { thicknessMm: number; diameterMm: number };
- LaneProductGroup · type · L13-L17 — type LaneProductGroup = LaneDimensions & { key: string; bundleCount: number; requiredMm: number; };
- dimensionsOf · function · L19-L24 — function dimensionsOf(line: PlanningLine): LaneDimensions | null
- groupKey · function · L26-L28 — function groupKey({ thicknessMm, diameterMm }: LaneDimensions)
- describeLaneGroups · function · L31-L50 — function describeLaneGroups(result: BundleResult | null)
- LaneBundle · type · L52-L58 — type LaneBundle = { id: string; laneGroupKey: string; line: PlanningLine; pcs: number; usageMm: number; };
- DemoLane · type · L60-L70 — type DemoLane = { code: string; /** Real allocations retain physical identity and configured capacity separately from packing capacity. */ BcResourceId?: string; configuredCapacityMm?: number; capacityMm: number; group: LaneProductGroup; bundles: LaneBundle[]; usedMm: number; pcs: number; };
- UnallocatedBundle · type · L72-L72 — type UnallocatedBundle = LaneBundle & { reason: "OVERSIZED" | "NO_LANE" };
- LaneResult · type · L74-L82 — type LaneResult = { lanes: DemoLane[]; unallocated: UnallocatedBundle[]; allocatedBundles: number; allocatedPcs: number; usedMm: number; totalBundles: number; totalPcs: number; };
- compareGroups · function · L85-L91 — function compareGroups(left: BundleGroup, right: BundleGroup): number
- expandBundles · function · L94-L135 — function expandBundles(result: BundleResult): LaneBundle[]
- processAutoLanes · function · L138-L208 — function processAutoLanes(result: BundleResult, yardCode: string | undefined, lanesByGroup: LaneSelections): LaneResult
