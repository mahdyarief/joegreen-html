# app/routes/_dashboard.inventories.production-plan-demo/debug/production-planning-debug.tsx

- ProductionPlanningDebugScenario · type · L21-L21 — type ProductionPlanningDebugScenario = typeof productionPlanningDebugScenarioDefinitions[number]["value"];
- ProductionPlanningDebugBoundary · type · L22-L22 — type ProductionPlanningDebugBoundary = "sources" | "lanes" | "bundles";
- ProductionPlanningDebugNotice · function · L29-L34 — function ProductionPlanningDebugNotice({ scenario, boundary }: { scenario: ProductionPlanningDebugScenario; boundary?: ProductionPlanningDebugBoundary })
- ProductionPlanningDebug · function · L39-L83 — function ProductionPlanningDebug({ value, onChange, disabled = false, boundary, onBoundaryChange, }: { value?: ProductionPlanningDebugScenario; disabled?: boolean; boundary?: ProductionPlanningDebugBoundary; onBoundaryChange?: (value: ProductionPlanningDebugBoundary | undefined) => void; onChange: (scenario: ProductionPlanningDebugScenario | undefined) => void; })
