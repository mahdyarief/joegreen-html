import type { ProductionPlanReportDetailResponseData, ProductionPlanReportLane, ProductionPlanReportSource } from "~/sdk";

export const reportScenarios = {
  mixed: "Mixed progress / SO + non-SO", empty: "Empty List", loading: "Loading (3s)",
  "summary-error": "Summary error", "list-error": "List error", "detail-error": "Detail error",
  zero: "No Stock In", partial: "Partial Stock In", full: "Full Stock In",
  validated: "Validated Lane", "non-so": "Without SO / Extra", long: "Long text",
  pagination: "25 reports / 25 lanes", "validate-error": "Validate rejected (422)",
  "many-so-returns": "Many SO returns (30 rows in Validate)",
  conflict: "Validate conflict (409)", uncertain: "Validate response lost after simulated save",
} as const;
export type ReportScenario = keyof typeof reportScenarios;
export const isReportScenario = (value: unknown): value is ReportScenario =>
  typeof value === "string" && Object.hasOwn(reportScenarios, value);
export const debugUuid = (index: number) => `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
export const isDebugReportId = (id: string) => /^00000000-0000-4000-8000-\d{12}$/.test(id);

export function closeDebugLane(lane: ProductionPlanReportLane, note: string): ProductionPlanReportLane {
  const sources = lane.sources.map((source) => ({ ...source, returnedPcs: source.sourceType === "SO" ? source.gapPcs : null }));
  return { ...lane, reportStatus: "NOT_COMPLETED", canValidate: false, sources,
    returnedPcs: sources.reduce((total, source) => total + (source.returnedPcs ?? 0), 0),
    validation: { note, validatedAt: "2026-11-26T03:00:00.000Z", validatedBy: { id: debugUuid(9999), fullName: "Debug Warehouse Admin" } } };
}

export function summarizeDebugPlan(plan: ProductionPlanReportDetailResponseData): ProductionPlanReportDetailResponseData {
  const sum = (field: "plannedBundles" | "plannedPcs" | "stockInBundles" | "stockInPcs") => plan.lanes.reduce((total, lane) => total + lane[field], 0);
  const plannedBundles = sum("plannedBundles"), stockInBundles = sum("stockInBundles");
  const plannedPcs = sum("plannedPcs"), stockInPcs = sum("stockInPcs");
  const completedLaneCount = plan.lanes.filter((lane) => lane.reportStatus === "COMPLETED").length;
  const notCompletedLaneCount = plan.lanes.filter((lane) => lane.reportStatus === "NOT_COMPLETED").length;
  return { ...plan, laneCount: plan.lanes.length, completedLaneCount, notCompletedLaneCount,
    plannedBundles, stockInBundles, plannedPcs, stockInPcs, gapBundles: plannedBundles - stockInBundles, gapPcs: plannedPcs - stockInPcs,
    percentageStockIn: plannedBundles ? Math.round(stockInBundles / plannedBundles * 10000) / 100 : null,
    reportStatus: completedLaneCount + notCompletedLaneCount < plan.lanes.length ? "ON_CHECKING" : notCompletedLaneCount ? "PARTIAL_STOCK_IN" : "FULL_STOCK_IN" };
}

export function debugReport(scenario: ReportScenario, id: string, dueDate: string): ProductionPlanReportDetailResponseData {
  const manyReturns = scenario === "many-so-returns";
  const lanes = Array.from({ length: scenario === "pagination" ? 25 : scenario === "mixed" || scenario === "long" ? 3 : 1 }, (_, index): ProductionPlanReportLane => {
    const stocked = scenario === "zero" ? 0 : scenario === "full" || (scenario === "mixed" && index === 1) ? 4 : 2;
    const sources = Array.from({ length: manyReturns ? 30 : 3 }, (_, sourceIndex): ProductionPlanReportSource => {
      const sourceType = manyReturns || (sourceIndex === 0 && scenario !== "non-so") ? "SO" : sourceIndex === 2 ? "EXTRA" : "WITHOUT_SO";
      const plannedBundles = manyReturns || sourceIndex === 0 ? 2 : 1;
      const stockInBundles = manyReturns ? 1 : (stocked === 4 ? [2, 1, 1] : stocked === 0 ? [0, 0, 0] : [1, 1, 0])[sourceIndex];
      return { id: debugUuid(2000 + index * 3 + sourceIndex), ProductionPlanningSourceId: debugUuid(3000 + sourceIndex),
        sourceType, orderCode: sourceType === "SO" ? manyReturns ? `DEBUG-SO-${String(sourceIndex + 1).padStart(3, "0")}` : scenario === "long" ? "DEBUG-SO-LONG-CODE-".repeat(5) : "DEBUG-SO-001" : null,
        itemCode: manyReturns ? `DEBUG-PANEL-${String(sourceIndex + 1).padStart(3, "0")}-2250` : scenario === "long" ? "DEBUG-PANEL-CODE-".repeat(2) + "12345678" : "DEBUG-PANEL-100-2250", productName: scenario === "long" ? "LongPanelProductNameWithoutSpaces".repeat(12) : manyReturns && sourceIndex % 5 === 0 ? "JoeGreen Wall Panel with a longer product description for table wrapping" : "JoeGreen Wall Panel",
        lengthMm: 2250, plannedBundles, plannedPcs: plannedBundles * 5,
        stockInBundles, stockInPcs: stockInBundles * 5, gapBundles: plannedBundles - stockInBundles, gapPcs: (plannedBundles - stockInBundles) * 5, returnedPcs: null };
    });
    const plannedTotal = sources.reduce((total, source) => total + source.plannedBundles, 0);
    const stockedTotal = sources.reduce((total, source) => total + source.stockInBundles, 0);
    const lane: ProductionPlanReportLane = { id: debugUuid(1000 + index), laneCode: scenario === "long" ? "DEBUG-LONG-LANE-".repeat(4) + (index + 1) : `DEBUG-L${String(index + 1).padStart(2, "0")}`,
      plannedBundles: plannedTotal, plannedPcs: plannedTotal * 5, stockInBundles: stockedTotal, stockInPcs: stockedTotal * 5, gapBundles: plannedTotal - stockedTotal, gapPcs: (plannedTotal - stockedTotal) * 5,
      reportStatus: stockedTotal === plannedTotal ? "COMPLETED" : "ON_CHECKING", canValidate: stockedTotal > 0 && stockedTotal < plannedTotal, returnedPcs: null, validation: null, sources };
    return scenario === "validated" || ((scenario === "mixed" || scenario === "long") && index === 2)
      ? closeDebugLane(lane, scenario === "long" ? "Long note ".repeat(80) : "Debug: remaining production gap confirmed by warehouse.") : lane;
  });
  return summarizeDebugPlan({ id, code: `DEBUG-PP-${id.slice(-4)}`, productionDueDate: dueDate, yardCode: "DEBUG-YARD",
    salesOrderCount: manyReturns ? 30 : scenario === "non-so" ? 0 : 1, laneCount: 0, completedLaneCount: 0, notCompletedLaneCount: 0,
    plannedBundles: 0, plannedPcs: 0, stockInBundles: 0, stockInPcs: 0, gapBundles: 0, gapPcs: 0, percentageStockIn: null, reportStatus: "ON_CHECKING", lanes });
}
