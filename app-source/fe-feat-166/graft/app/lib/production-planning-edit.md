# app/lib/production-planning-edit.ts

- numberOrNull · function · L9-L9 — numberOrNull = (value: string | null | undefined)
- fields · function · L11-L26 — function fields(saved: RealPlanningSavedSource, current?: RealPlanningCurrentSource)
- salesLine · function · L28-L33 — function salesLine(saved: RealPlanningSavedSource, current?: RealPlanningCurrentSource, useCurrent = false): SalesOrderLine
- customLine · function · L35-L40 — function customLine(saved: RealPlanningSavedSource, current?: RealPlanningCurrentSource, useCurrent = false): WithoutSoSource
- planningEditSeed · function · L43-L131 — function planningEditSeed(data: RealPlanningEditData)
- planningEditCorrections · function · L134-L143 — function planningEditCorrections(state: PlanningState, data: RealPlanningEditData)
