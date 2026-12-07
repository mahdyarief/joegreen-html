# app/routes/_dashboard.inventories.production-planning.add/so-selection-debug.ts

- SelectionDebugFixture · type · L6-L8 — type SelectionDebugFixture = ProductionPlanningDebugFixture & { salesOrderCandidates: PlanningSalesOrderCandidate[]; };
- withSoSelectionDebug · function · L11-L48 — function withSoSelectionDebug(fixture: ProductionPlanningDebugFixture, productionDueDate: string, savedHeaders?: readonly RealPlanningCurrentSalesOrder[]): SelectionDebugFixture
- period · function · L13-L13 — period = (offset: number)
