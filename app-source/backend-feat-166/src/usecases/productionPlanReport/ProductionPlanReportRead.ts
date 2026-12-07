import { notFound } from "../../helpers/ErrorHelper";
import { PLAN_REPORT_ERROR_CODE } from "../../constants/InventoryMovementConstants";
import {
    integer,
    positive,
    inconsistentPlanning,
} from "../productionPlanning/PlanningSavedRead";
import type { ProductionPlanReportListRecord } from "../../types/PlanningInventoryContracts";

export type DbNumber = string | number;
export interface ReportHeaderRow {
    id: string;
    code: string;
    productionDueDate: string;
    yardCode: string;
    salesOrderCount: DbNumber;
    laneCount: DbNumber;
    completedLaneCount: DbNumber;
    notCompletedLaneCount: DbNumber;
    plannedBundles: DbNumber;
    plannedPcs: DbNumber;
    stockInBundles: DbNumber;
    stockInPcs: DbNumber;
    reportStatus: string | null;
}
export const headerColumns = `p.id, p.code, p.productionDueDate, p.yardCodeSnapshot AS yardCode,
    p.salesOrderCount, p.laneCount, p.completedLaneCount, p.notCompletedLaneCount,
    p.totalBundles AS plannedBundles, p.totalPcs AS plannedPcs, p.stockInBundles, p.stockInPcs, p.reportStatus`;
export const reportPredicate =
    "p.status = 'PROCESSED' AND p.productionDueDate >= :dueDateFrom AND p.productionDueDate <= :dueDateTo";
export const reportNotFound = () => ({
    ...notFound("PlanReportNotFound"),
    code: PLAN_REPORT_ERROR_CODE.NOT_FOUND,
});

export function reportProgress(plannedValue: DbNumber, stockedValue: DbNumber) {
    const plannedBundles = integer(plannedValue),
        stockInBundles = integer(stockedValue);
    if (stockInBundles > plannedBundles) throw inconsistentPlanning();
    return {
        plannedBundles,
        stockInBundles,
        gapBundles: plannedBundles - stockInBundles,
        percentageStockIn: plannedBundles
            ? Math.round((stockInBundles / plannedBundles) * 10000) / 100
            : null,
    };
}
export function mapReportHeader(
    row: ReportHeaderRow,
): ProductionPlanReportListRecord {
    const progress = reportProgress(row.plannedBundles, row.stockInBundles);
    const laneCount = positive(row.laneCount, 100),
        completedLaneCount = integer(row.completedLaneCount, laneCount),
        notCompletedLaneCount = integer(row.notCompletedLaneCount, laneCount);
    const closed = completedLaneCount + notCompletedLaneCount;
    const plannedPcs = positive(row.plannedPcs, 65535000),
        stockInPcs = integer(row.stockInPcs, plannedPcs);
    const expected =
        closed < laneCount
            ? "ON_CHECKING"
            : notCompletedLaneCount
              ? "PARTIAL_STOCK_IN"
              : "FULL_STOCK_IN";
    if (
        !row.id ||
        !row.code ||
        !row.yardCode ||
        !/^\d{4}-\d{2}-\d{2}$/.test(row.productionDueDate) ||
        !progress.plannedBundles ||
        progress.plannedBundles > 1000 ||
        closed > laneCount ||
        row.reportStatus !== expected ||
        (progress.stockInBundles === 0 && stockInPcs !== 0) ||
        (progress.stockInBundles > 0 && stockInPcs === 0) ||
        (progress.stockInBundles === progress.plannedBundles &&
            (stockInPcs !== plannedPcs || completedLaneCount !== laneCount)) ||
        (completedLaneCount === laneCount &&
            progress.stockInBundles !== progress.plannedBundles)
    )
        throw inconsistentPlanning();
    return {
        id: row.id,
        code: row.code,
        productionDueDate: row.productionDueDate,
        yardCode: row.yardCode,
        salesOrderCount: integer(row.salesOrderCount, 100),
        laneCount,
        completedLaneCount,
        notCompletedLaneCount,
        ...progress,
        reportStatus: expected,
    };
}
