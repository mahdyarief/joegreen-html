import { QueryTypes } from "sequelize";
import type {
    ListPlanningMonitorQueryDto,
    PlanningMonitorLinesQueryDto,
} from "../../schemas/ProductionPlanningSchema";
import type {
    PlanningMonitorRecord,
    PlanningMonitorStatus,
    PlanningMonitorOverview,
} from "../../types/ProductionPlanningContracts";
import { checkedInteger } from "./PlanningArithmetic";
import { inconsistentPlanning } from "./PlanningSavedRead";

export const monitorReadOptions = {
    type: QueryTypes.SELECT as const,
    useMaster: true,
};
export const monitorLabelJoins = `LEFT JOIN tb_project pr ON pr.id = o.ProjectId AND pr.deletedAt IS NULL
    LEFT JOIN tb_customer c ON c.id = pr.CustomerId AND c.deletedAt IS NULL`;
export const monitorHeaderColumns = `o.id, o.orderCode, o.customerPoNumber,
    pr.id AS projectId, pr.code AS projectCode, pr.name AS projectName,
    c.id AS customerId, c.company AS company`;
const panelScope = "oi.OrderId = o.id AND oi.category = 'PANEL'";
export const monitorEligibility = `o.firstConfirmedAt IS NOT NULL AND EXISTS (SELECT 1 FROM tb_order_item oi WHERE ${panelScope})`;
export const monitorAggregateColumns = `COUNT(*) AS panelLineCount,
    COALESCE(SUM(oi.qtyProductionPlanned = oi.quantity), 0) AS fullLineCount,
    COALESCE(SUM(oi.qtyProductionPlanned > 0 AND oi.qtyProductionPlanned < oi.quantity), 0) AS partialLineCount,
    COALESCE(SUM(oi.qtyProductionPlanned = 0), 0) AS notPlannedLineCount,
    COALESCE(SUM(oi.quantity <= 0 OR oi.qtyProductionPlanned < 0 OR oi.qtyProductionPlanned > oi.quantity
        OR oi.quantity IS NULL OR oi.qtyProductionPlanned IS NULL), 0) AS invalidLineCount`;

export interface MonitorHeaderRow {
    id: string | number;
    orderCode: string;
    customerPoNumber: string | null;
    projectId: string | null;
    projectCode: string | null;
    projectName: string | null;
    customerId: string | null;
    company: string | null;
    status?: PlanningMonitorOverview["status"];
}
export interface MonitorSummaryRow {
    OrderId?: string | number;
    panelLineCount: string | number;
    fullLineCount: string | number;
    partialLineCount: string | number;
    notPlannedLineCount: string | number;
    invalidLineCount: string | number;
}
/** Derive whole-SO planning status from PANEL counts, rejecting inconsistent counters. */
export function monitorSummary(row: MonitorSummaryRow) {
    const panelLineCount = checkedInteger(Number(row.panelLineCount));
    const fullLineCount = checkedInteger(Number(row.fullLineCount));
    const partialLineCount = checkedInteger(Number(row.partialLineCount));
    const notPlannedLineCount = checkedInteger(Number(row.notPlannedLineCount));
    if (
        !panelLineCount ||
        checkedInteger(Number(row.invalidLineCount)) ||
        fullLineCount + partialLineCount + notPlannedLineCount !==
            panelLineCount
    )
        throw inconsistentPlanning();
    const planningStatus: PlanningMonitorStatus =
        fullLineCount === panelLineCount
            ? "FULL"
            : notPlannedLineCount === panelLineCount
              ? "NOT_PLANNED"
              : "PARTIAL";
    return {
        panelLineCount,
        fullLineCount,
        partialLineCount,
        notPlannedLineCount,
        planningStatus,
    };
}
/** Combine one SO's labels and aggregate without querying individual lines or allocations. */
export function monitorRecord(
    row: MonitorHeaderRow,
    summary: MonitorSummaryRow,
): PlanningMonitorRecord {
    const id = checkedInteger(Number(row.id));
    if (!id) throw inconsistentPlanning();
    return {
        id,
        orderCode: row.orderCode,
        customerPoNumber: row.customerPoNumber,
        Project:
            row.projectId !== null &&
            row.projectCode !== null &&
            row.projectName !== null
                ? {
                      id: row.projectId,
                      code: row.projectCode,
                      name: row.projectName,
                      Customer:
                          row.customerId !== null && row.company !== null
                              ? { id: row.customerId, company: row.company }
                              : null,
                  }
                : null,
        ...monitorSummary(summary),
    };
}

/** One predicate builder keeps count/page filters identical without joining child collections. */
export function monitorListPredicate(dto: ListPlanningMonitorQueryDto) {
    const predicates = ["o.firstConfirmedAt IS NOT NULL"];
    const exists = (extra = "") =>
        `EXISTS (SELECT 1 FROM tb_order_item oi WHERE ${panelScope}${extra})`;
    if (dto.planningStatus === "PARTIAL") {
        predicates.push(
            exists(" AND oi.qtyProductionPlanned > 0"),
            exists(" AND oi.qtyProductionPlanned < oi.quantity"),
        );
    } else {
        predicates.push(exists());
        if (dto.planningStatus === "FULL")
            predicates.push(
                "NOT " + exists(" AND oi.qtyProductionPlanned <> oi.quantity"),
            );
        if (dto.planningStatus === "NOT_PLANNED")
            predicates.push(
                "NOT " + exists(" AND oi.qtyProductionPlanned > 0"),
            );
    }
    const replacements: Record<string, string | number> = {
        limit: dto.pageSize,
        offset: (dto.page - 1) * dto.pageSize,
    };
    if (dto.search) {
        predicates.push(
            "(o.orderCode LIKE :search OR o.customerPoNumber LIKE :search)",
        );
        replacements.search = "%" + dto.search + "%";
    }
    if (dto.companyName) {
        predicates.push("c.company LIKE :companyName");
        replacements.companyName = "%" + dto.companyName + "%";
    }
    if (dto.projectName) {
        predicates.push("pr.name LIKE :projectName");
        replacements.projectName = "%" + dto.projectName + "%";
    }
    const countJoins = dto.companyName
        ? monitorLabelJoins
        : dto.projectName
          ? "LEFT JOIN tb_project pr ON pr.id = o.ProjectId AND pr.deletedAt IS NULL"
          : "";
    return {
        sql: "WHERE " + predicates.join(" AND "),
        replacements,
        countJoins,
    };
}

/** Apply identical line filters to snapshot count/page reads before pagination. */
export function monitorLinePredicate(dto: PlanningMonitorLinesQueryDto) {
    const predicates: string[] = [];
    const replacements: Record<string, string | number> = {
        limit: dto.pageSize,
        offset: (dto.page - 1) * dto.pageSize,
    };
    if (dto.itemCode) {
        predicates.push("oi.itemCode LIKE :itemCode");
        replacements.itemCode = "%" + dto.itemCode + "%";
    }
    if (dto.planningStatus === "FULL")
        predicates.push("oi.qtyProductionPlanned = oi.quantity");
    if (dto.planningStatus === "NOT_PLANNED")
        predicates.push("oi.qtyProductionPlanned = 0");
    if (dto.planningStatus === "PARTIAL")
        predicates.push(
            "oi.qtyProductionPlanned > 0 AND oi.qtyProductionPlanned < oi.quantity",
        );
    return {
        sql: predicates.length
            ? predicates.map((p) => "(" + p + ")").join(" AND ")
            : "1 = 1",
        replacements,
    };
}
