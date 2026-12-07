# app/routes/_dashboard.inventories.production-plan-report._index/debug/report-fixtures.ts

- ReportScenario · type · L12-L12 — type ReportScenario = keyof typeof reportScenarios;
- isReportScenario · function · L13-L14 — isReportScenario = (value: unknown): value is ReportScenario
- debugUuid · function · L15-L15 — debugUuid = (index: number)
- isDebugReportId · function · L16-L16 — isDebugReportId = (id: string)
- closeDebugLane · function · L18-L23 — function closeDebugLane(lane: ProductionPlanReportLane, note: string): ProductionPlanReportLane
- summarizeDebugPlan · function · L25-L35 — function summarizeDebugPlan(plan: ProductionPlanReportDetailResponseData): ProductionPlanReportDetailResponseData
- sum · function · L26-L26 — sum = (field: "plannedBundles" | "plannedPcs" | "stockInBundles" | "stockInPcs")
- debugReport · function · L37-L62 — function debugReport(scenario: ReportScenario, id: string, dueDate: string): ProductionPlanReportDetailResponseData
