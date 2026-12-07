# app/lib/production-planning-real.ts

- compare · function · L7-L7 — compare = (a: string, b: string)
- planningLaneAvailability · function · L10-L22 — function planningLaneAvailability(option: RealPlanningLaneOption | undefined)
- planningLaneCapacity · function · L25-L33 — function planningLaneCapacity(option: RealPlanningLaneOption, groupKey: string): number
- realSourceError · function · L35-L40 — function realSourceError(line: PlanningLine): string | undefined
- realAutoBundles · function · L42-L48 — function realAutoBundles(lines: PlanningLine[])
- realAutoLanes · function · L51-L98 — function realAutoLanes(result: BundleResult, options: RealPlanningLaneOption[], selections: LaneSelections): LaneResult
- planningCreateInput · function · L101-L134 — function planningCreateInput(date: string, yardId: string, lines: PlanningLine[], extras: ExtraItem[], allocation: LaneResult, options: RealPlanningLaneOption[], status: RealPlanningCreateInput["status"]): RealPlanningCreateInput
