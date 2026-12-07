export type YardLane = { no: string; name: string; name2: string | null };
export type ConfiguredYardLane = YardLane & { capacity: number | null; missing?: boolean };
export type YardLaneStatus = "Configured" | "New" | "Needs Configuration" | "Missing from BC";
export type YardLaneView = YardLane & { capacity: number | null; laneStatus: YardLaneStatus };
export type YardConfiguration = {
  code: string;
  name: string;
  lanes: ConfiguredYardLane[];
  status: "ACTIVE" | "INACTIVE";
};

/** Codes/counts follow documented BC observations; names are illustrative, not live BC labels. */
const resourceSamples: YardLane[] = [
  ...([ ["M1", 20], ["M2", 32], ["M3", 13], ["A1", 1], ["A2", 1], ["A3", 1] ] as const).flatMap(([code, count]) =>
    Array.from({ length: count }, (_, i) => ({
      no: `${code}-${code.startsWith("A") ? "00" : String(i + 1).padStart(2, "0")}`,
      name: `${code.startsWith("A") ? "Automatic" : "Manual"} Yard ${code.slice(1)} - Lane ${i + 1}`,
      name2: null,
    }))),
  { no: "BT-01", name: "Obsolete sample resource", name2: null },
  { no: "G-01", name: "Grouting sample resource", name2: null },
];

/** Count real records in eligible prefix groups, never infer lanes from a suffix. */
function groupResourceSamples(resources: YardLane[]): Record<string, YardLane[]> {
  const groups: Record<string, YardLane[]> = {};
  const seen = new Set<string>();
  for (const resource of [...resources].sort((a, b) => a.no.localeCompare(b.no))) {
    const prefix = resource.no.split("-")[0];
    if (!/^(M[123]|A[123])-\d+$/.test(resource.no) || seen.has(resource.no)) continue;
    seen.add(resource.no);
    (groups[prefix] ??= []).push(resource);
  }
  return groups;
}

export const yardResourceGroups = groupResourceSamples(resourceSamples);

/** Return independent snapshots so edits never mutate the resource candidates. */
export function initialYardConfigurations(): YardConfiguration[] {
  // Workbook-derived initial values; each lane can subsequently be customized.
  const capacities: Record<string, number> = { M1: 100, M2: 50, M3: 120 };
  return ["M1", "M2", "M3"].map((code) => ({
    code,
    name: code === "M2" ? "Production Area M2" : `Manual Yard ${code.slice(1)}`,
    // Isolated reconciliation examples; not claims about current BC availability.
    lanes: yardResourceGroups[code].filter((lane) => code !== "M2" || lane.no !== "M2-32")
      .map((lane) => ({ ...lane, capacity: code === "M2" && lane.no === "M2-31" ? null : capacities[code],
        missing: code === "M2" && lane.no === "M2-31" }))
      .concat(code === "M3" ? [{ no: "M3-14", name: "Historical lane sample", name2: null, capacity: null, missing: true }] : []),
    status: code === "M3" ? "INACTIVE" : "ACTIVE",
  }));
}

/** Sum integer millimeters rather than rounded meter display values. */
export function yardCapacity(lanes: ConfiguredYardLane[]): number {
  return lanes.reduce((sum, lane) => sum + (lane.missing ? 0 : Math.round((lane.capacity ?? 0) * 1000)), 0) / 1000;
}

/** Compare saved configuration to the latest successful sample resource snapshot. */
export function reconcileYardLanes(code: string, saved: ConfiguredYardLane[] = []): YardLaneView[] {
  const previous = new Map(saved.map((lane) => [lane.no, lane]));
  const current = yardResourceGroups[code] ?? [];
  const available = new Set(current.map((lane) => lane.no));
  return [...current.map((lane): YardLaneView => {
    const old = previous.get(lane.no);
    return { ...lane, capacity: old?.missing ? null : old?.capacity ?? null,
      laneStatus: !old ? "New" : old.missing ? "Needs Configuration" : "Configured" };
  }), ...saved.filter((lane) => !available.has(lane.no)).map((lane): YardLaneView => ({
    ...lane, capacity: null, laneStatus: "Missing from BC",
  }))].sort((a, b) => a.no.localeCompare(b.no));
}

// Browser-memory simulation only. No storage, query invalidation or network writes.
const initialRecords = initialYardConfigurations();
let demoRecords = initialRecords;
const listeners = new Set<() => void>();

export function readYardDemo(): YardConfiguration[] { return demoRecords; }
export function readInitialYardDemo(): YardConfiguration[] { return initialRecords; }
export function subscribeYardDemo(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Persist snapshots for this page session, including navigation outside the module. */
export function saveYardDemo(record: YardConfiguration): void {
  const snapshot = { ...record, lanes: record.lanes.map((lane) => ({ ...lane })) };
  demoRecords = demoRecords.some((row) => row.code === record.code)
    ? demoRecords.map((row) => row.code === record.code ? snapshot : row)
    : [...demoRecords, snapshot];
  for (const listener of listeners) listener();
}
