// Resource counts follow the local snapshot. Every demo lane uses 100 m;
// this is a discussion-only capacity, not BC data or an automatic-yard rule.
export const demoYards = [
  { code: "M1", name: "Manual Yard 1", capacityMm: 100000, laneCount: 20 },
  { code: "M2", name: "Manual Yard 2", capacityMm: 100000, laneCount: 32 },
  { code: "A1", name: "Automatic Yard 1", capacityMm: 100000, laneCount: 1 },
];

export function laneCodes(yard: typeof demoYards[number]): string[] {
  return Array.from({ length: yard.laneCount }, (_, i) => `${yard.code}-${yard.code === "A1" ? "00" : String(i + 1).padStart(2, "0")}`);
}
