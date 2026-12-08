import { master } from "./staging-master-data.js";

// Source: staging tb_yard_configuration, tb_yard_candidate and tb_bc_resources.
// Mock only: A1 uses 1,000 m (user request 2026-12-07); the staging dump has 100 m.
const stagingYards = master.yards.map(yard => yard.code !== "A1" ? yard
  : { ...yard, lanes: yard.lanes.map(lane => ({ ...lane, capacityMeters: 1000 })) });
// Mock only: the staging dump has one saved configuration (A1) and leaves five candidates. Seed the rest so
// every candidate shows as a Yard. M1–M3 use the demo capacities in
// app-source/fe-feat-166/app/lib/yard-configuration-demo.ts (`initialYardConfigurations`: M1 100, M2 50, M3 120).
// A2/A3 use 1,000 m (user request 2026-12-07): one lane, same automatic-yard shape, and the dump has no separate value.
const demoCapacities = { A2: 1000, A3: 1000, M1: 100, M2: 50, M3: 120 };
const demoYards = Object.entries(demoCapacities).flatMap(([code, capacity], index) => {
  const candidate = master.candidates.find(row => row.code === code);
  if (!candidate || stagingYards.some(yard => yard.YardCandidateId === candidate.id)) return [];
  return [{
    id: `019c0000-0000-7000-8000-0000000000${String(index + 1).padStart(2, "0")}`,
    code, name: `${code.startsWith("A") ? "Automatic" : "Manual"} Yard ${code.slice(1)}`, status: "ACTIVE",
    YardCandidateId: candidate.id, version: 1, membershipVersion: candidate.membershipVersion,
    lanes: candidate.lanes.map(lane => ({ ...lane, laneStatus: "CONFIGURED", capacityMeters: capacity })),
  }];
});

export const yards = [...stagingYards, ...demoYards];
export const yardCandidates = master.candidates.filter(candidate => !yards.some(yard => yard.YardCandidateId === candidate.id));
export const bcResourceGroups = master.candidates;
