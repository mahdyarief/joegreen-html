# app/lib/production-planning-reduce.ts

- ReduceChange · type · L4-L4 — type ReduceChange = { id: string; label: string; itemCode: string; from: number; to: number };
- ReduceSuccess · type · L5-L8 — type ReduceSuccess = { ok: true; changes: ReduceChange[]; lines: PlanningLine[]; bundles: BundleResult; allocation: LaneResult; selections: LaneSelections; };
- ReduceResult · type · L9-L9 — type ReduceResult = ReduceSuccess | { ok: false; error: string };
- balancedSplit · function · L12-L24 — function balancedSplit(qtys: number[], reduction: number): number[]
- reducePlanToFit · function · L27-L76 — function reducePlanToFit(input: { lines: PlanningLine[]; selections: LaneSelections; bundle: (lines: PlanningLine[]) => BundleResult; allocate: (bundles: BundleResult, selections: LaneSelections) => LaneResult; }): ReduceResult
