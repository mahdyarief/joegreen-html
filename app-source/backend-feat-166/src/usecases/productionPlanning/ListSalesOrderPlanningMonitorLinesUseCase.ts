import { Transaction } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { badRequest, notFound } from "../../helpers/ErrorHelper";
import {
    MonitorParamsSchema,
    PlanningMonitorLinesQuerySchema,
} from "../../schemas/ProductionPlanningSchema";
import { SALES_ORDER_PLANNING_MONITOR as M } from "../../constants/ProductionPlanningConstants";
import { PLANNING_ERROR_CODE } from "../../constants/ProductionPlanningErrorConstants";
import type {
    PlanningMonitorLine,
    PlanningMonitorAllocation,
    PlanningPage,
} from "../../types/ProductionPlanningContracts";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "./PlanningReadAccess";
import { checkedInteger } from "./PlanningArithmetic";
import { inconsistentPlanning } from "./PlanningSavedRead";
import {
    monitorReadOptions,
    monitorLinePredicate,
} from "./PlanningMonitorRead";

type LineRow = Omit<
    PlanningMonitorLine,
    | "quantity"
    | "qtyProductionPlanned"
    | "qtyRemainingToPlan"
    | "planningStatus"
    | "allocations"
    | "displayOrder"
    | "lengthMm"
> & {
    quantity: string | number;
    qtyProductionPlanned: string | number;
    displayOrder: string | number;
    lengthMm: string | number | null;
};
type AllocationRow = Omit<
    PlanningMonitorAllocation,
    "allocatedQty" | "returnedPcs" | "currentPlannedPcs"
> & {
    OrderItemId: string;
    allocatedQty: string | number;
    stockInPcs: string | number;
    stockInValidatedAt: Date | string | null;
};

export class ListSalesOrderPlanningMonitorLinesUseCase {
    /**
     * Read filtered PANEL lines and their committed allocations from one short RR snapshot.
     * Batch allocations for visible line IDs only; reject overflow rather than truncate,
     * then reconcile counter ownership after releasing the transaction connection.
     */
    async execute(
        params: unknown,
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<PlanningPage<PlanningMonitorLine>> {
        const { id } = validateAllOrThrow(MonitorParamsSchema, params);
        const dto = validateAllOrThrow(PlanningMonitorLinesQuerySchema, query);
        requirePlanningInternalActor(actor);
        const filter = monitorLinePredicate(dto);
        const replacements: Record<string, string | number> = {
            ...filter.replacements,
            id,
        };
        const loaded: {
            count: number;
            rows: LineRow[];
            allocations: AllocationRow[];
        } = await DB_PRIMARY.sequelize.transaction(
            { isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ },
            async (transaction: Transaction) => {
                const options = {
                    ...monitorReadOptions,
                    transaction,
                    replacements,
                };
                const counts = await DB_PRIMARY.sequelize.query<{
                    count: string | number;
                }>(
                    `SELECT ${filter.sql === "1 = 1" ? "COUNT(*)" : "SUM(CASE WHEN " + filter.sql + " THEN 1 ELSE 0 END)"} AS count
                     FROM tb_order o JOIN tb_order_item oi ON oi.OrderId = o.id AND oi.category = 'PANEL'
                     WHERE o.id = :id AND o.firstConfirmedAt IS NOT NULL GROUP BY o.id`,
                    options,
                );
                if (!counts[0]) throw notFound();
                const count = checkedInteger(Number(counts[0].count));
                if (!count || Number(replacements.offset) >= count)
                    return {
                        count,
                        rows: [] as LineRow[],
                        allocations: [] as AllocationRow[],
                    };
                const rows: LineRow[] =
                    await DB_PRIMARY.sequelize.query<LineRow>(
                        `SELECT oi.id, oi.displayOrder, oi.snapProductCode, oi.snapProductName, oi.itemCode,
                        oi.lengthMm, oi.quantity, oi.qtyProductionPlanned
                     FROM tb_order_item oi WHERE oi.OrderId = :id AND oi.category = 'PANEL' AND ${filter.sql}
                     ORDER BY oi.displayOrder ASC, oi.id ASC LIMIT :limit OFFSET :offset`,
                        options,
                    );
                const allocations: AllocationRow[] = rows.length
                    ? await DB_PRIMARY.sequelize.query<AllocationRow>(
                          `SELECT s.OrderItemId, pl.id, p.id AS planningId, p.code AS planningCode, po.bcProdOrderNo,
                        p.yardCodeSnapshot AS yardCode, l.laneCodeSnapshot AS laneCode, pl.allocatedQty,
                        pl.stockInPcs, l.stockInValidatedAt
                     FROM tb_production_planning_source s
                     JOIN tb_production_planning p ON p.id = s.ProductionPlanningId AND p.status = 'PROCESSED'
                     JOIN tb_production_planning_po_line pl ON pl.ProductionPlanningSourceId = s.id
                     JOIN tb_production_planning_po po ON po.id = pl.ProductionPlanningPoId
                        AND po.ProductionPlanningId = p.id AND po.poType = 'REGULAR'
                     JOIN tb_production_planning_lane l ON l.id = pl.ProductionPlanningLaneId
                        AND l.ProductionPlanningId = p.id AND po.ProductionPlanningLaneId = l.id
                     WHERE s.OrderId = :id AND s.sourceType = 'SO' AND s.OrderItemId IN (:lineIds)
                     ORDER BY s.OrderItemId ASC, p.createdAt DESC, p.id DESC, pl.id ASC LIMIT :allocationLimit`,
                          {
                              ...monitorReadOptions,
                              transaction,
                              replacements: {
                                  id,
                                  lineIds: rows.map((r) => r.id),
                                  allocationLimit:
                                      M.MAX_RESPONSE_ALLOCATIONS + 1,
                              },
                          },
                      )
                    : [];
                return { count, rows, allocations };
            },
        );
        // Release the snapshot connection before mapping and reconciling the bounded result.
        if (loaded.allocations.length > M.MAX_RESPONSE_ALLOCATIONS)
            throw {
                ...badRequest("PlanningMonitorAllocationLimitExceeded"),
                code: PLANNING_ERROR_CODE.MONITOR_ALLOCATION_LIMIT,
            };
        if (loaded.rows.length > dto.pageSize) throw inconsistentPlanning();
        const ids = new Set(loaded.rows.map((r) => r.id.toLowerCase())),
            allocationIds = new Set<string>();
        const byLine = new Map<string, PlanningMonitorAllocation[]>();
        for (const row of loaded.allocations) {
            const lineId = row.OrderItemId.toLowerCase(),
                allocatedQty = checkedInteger(
                    Number(row.allocatedQty),
                    4294967295,
                );
            if (
                !allocatedQty ||
                !ids.has(lineId) ||
                allocationIds.has(row.id.toLowerCase())
            )
                throw inconsistentPlanning();
            allocationIds.add(row.id.toLowerCase());
            const stockInPcs = checkedInteger(
                Number(row.stockInPcs),
                allocatedQty,
            );
            const returnedPcs =
                row.stockInValidatedAt === null ? 0 : allocatedQty - stockInPcs;
            const list = byLine.get(lineId) ?? [];
            list.push({
                id: row.id,
                planningId: row.planningId,
                planningCode: row.planningCode,
                bcProdOrderNo: row.bcProdOrderNo,
                yardCode: row.yardCode,
                laneCode: row.laneCode,
                allocatedQty,
                returnedPcs,
                currentPlannedPcs: allocatedQty - returnedPcs,
            });
            byLine.set(lineId, list);
        }
        const records = loaded.rows.map((row): PlanningMonitorLine => {
            const quantity = checkedInteger(Number(row.quantity), 4294967295);
            const planned = checkedInteger(
                Number(row.qtyProductionPlanned),
                4294967295,
            );
            const displayOrder = checkedInteger(Number(row.displayOrder));
            const lengthMm =
                row.lengthMm === null
                    ? null
                    : checkedInteger(Number(row.lengthMm), 65535);
            const allocations = byLine.get(row.id.toLowerCase()) ?? [];
            const allocated = checkedInteger(
                allocations.reduce((sum, a) => sum + a.currentPlannedPcs, 0),
            );
            if (
                !quantity ||
                planned > quantity ||
                allocated !== planned ||
                !displayOrder
            )
                throw inconsistentPlanning();
            return {
                id: row.id,
                displayOrder,
                snapProductCode: row.snapProductCode,
                snapProductName: row.snapProductName,
                itemCode: row.itemCode,
                lengthMm,
                quantity,
                qtyProductionPlanned: planned,
                qtyRemainingToPlan: quantity - planned,
                planningStatus:
                    planned === 0
                        ? "NOT_PLANNED"
                        : planned === quantity
                          ? "FULL"
                          : "PARTIAL",
                allocations,
            };
        });
        return {
            count: loaded.count,
            records,
            page: dto.page,
            pageSize: dto.pageSize,
            pageNum: Math.ceil(loaded.count / dto.pageSize),
        };
    }
}
export const listSalesOrderPlanningMonitorLinesUseCase =
    new ListSalesOrderPlanningMonitorLinesUseCase();
