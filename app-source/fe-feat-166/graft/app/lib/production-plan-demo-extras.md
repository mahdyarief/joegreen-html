# app/lib/production-plan-demo-extras.ts

- ExtraItem · type · L5-L5 — type ExtraItem = Extract<PlanningLine, { kind: "EXTRA" }> & PanelLengthConfiguration;
- canAddLaneExtra · function · L8-L11 — function canAddLaneExtra(lane: DemoLane): boolean
- extraUsageMm · function · L14-L16 — function extraUsageMm(extra: ExtraItem): number
- laneExtraError · function · L19-L30 — function laneExtraError(extra: ExtraItem, lane: DemoLane, extras: ExtraItem[]): string | undefined
- lanesWithExtras · function · L33-L48 — function lanesWithExtras(result: LaneResult | null, extras: ExtraItem[]): DemoLane[]
