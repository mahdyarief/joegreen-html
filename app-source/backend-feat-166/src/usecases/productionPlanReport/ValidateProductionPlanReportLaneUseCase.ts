import { toUtcSql } from "../../helpers/TimeHelper";
import { QueryTypes, Transaction } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { conflictErrorWithParams } from "../../helpers/ErrorHelper";
import { PLAN_REPORT_ERROR_CODE as C } from "../../constants/InventoryMovementConstants";
import {
    ProductionPlanReportLaneParamsSchema,
    ValidateProductionPlanReportLaneSchema,
} from "../../schemas/PlanningInventorySchema";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "../productionPlanning/PlanningReadAccess";
import {
    integer,
    positive,
    inconsistentPlanning,
} from "../productionPlanning/PlanningSavedRead";
import { reportNotFound } from "./ProductionPlanReportRead";
import type { OrderModel } from "../../models/OrderModel";
import type { OrderItemModel } from "../../models/OrderItemModel";
import type { ProductionPlanningPoLineModel } from "../../models/ProductionPlanningPoLineModel";

export function validateLaneConflict(
    validated: boolean,
    stocked: number,
    planned: number,
    expected: number,
) {
    if (validated)
        return {
            code: C.LANE_ALREADY_VALIDATED,
            message: "PlanReportLaneAlreadyValidated",
        };
    if (stocked === planned)
        return { code: C.LANE_COMPLETED, message: "PlanReportLaneCompleted" };
    if (!stocked)
        return { code: C.LANE_NO_STOCK_IN, message: "PlanReportLaneNoStockIn" };
    if (stocked !== expected)
        return {
            code: C.PROGRESS_CHANGED,
            message: "PlanReportProgressChanged",
        };
    return null;
}
interface Allocation {
    id: string;
    sourceId: string | null;
    sourceType: string | null;
    sourcePlanningId: string | null;
    OrderId: number | null;
    OrderItemId: string | null;
    ProductMasterId: string | null;
    itemCode: string | null;
    lengthMm: number | null;
    poType: string;
    poLaneId: string | null;
    allocatedQty: number;
    plannedBundles: number;
    stockInBundles: number;
    stockInPcs: number;
}
export class ValidateProductionPlanReportLaneUseCase {
    async execute(input: {
        params: unknown;
        body: unknown;
        actor?: PlanningReadActor;
    }): Promise<void> {
        const { id, laneId } = validateAllOrThrow(
            ProductionPlanReportLaneParamsSchema,
            input.params,
        );
        const dto = validateAllOrThrow(
            ValidateProductionPlanReportLaneSchema,
            input.body,
        );
        requirePlanningInternalActor(input.actor);
        const actorId = input.actor.id;
        await DB_PRIMARY.sequelize.transaction(
            async (transaction: Transaction) => {
                const lock = transaction.LOCK.UPDATE;
                const header = await DB_PRIMARY.ProductionPlanning.findByPk(
                    id,
                    { transaction, lock },
                );
                if (!header || header.status !== "PROCESSED")
                    throw reportNotFound();
                // Header serializes all operational writers; these reads only discover subsequent lock targets.
                const options = {
                    replacements: { id, laneId },
                    transaction,
                    type: QueryTypes.SELECT as const,
                    useMaster: true,
                };
                const [target] = await DB_PRIMARY.sequelize.query<{
                    id: string;
                }>(
                    "SELECT id FROM tb_production_planning_lane WHERE id = :laneId AND ProductionPlanningId = :id LIMIT 1",
                    options,
                );
                if (!target) throw reportNotFound();
                const allocations: Allocation[] =
                    await DB_PRIMARY.sequelize.query<Allocation>(
                        `SELECT pl.id, s.id AS sourceId, s.sourceType, s.ProductionPlanningId AS sourcePlanningId,
                    s.OrderId, s.OrderItemId, s.ProductMasterId, s.itemCodeSnapshot AS itemCode, s.lengthMm,
                    po.poType, po.ProductionPlanningLaneId AS poLaneId,
                    pl.allocatedQty, pl.plannedBundles, pl.stockInBundles, pl.stockInPcs
                 FROM tb_production_planning_po_line pl
                 JOIN tb_production_planning_po po ON po.id = pl.ProductionPlanningPoId
                 LEFT JOIN tb_production_planning_source s ON s.id = pl.ProductionPlanningSourceId
                 WHERE po.ProductionPlanningId = :id AND pl.ProductionPlanningLaneId = :laneId
                 ORDER BY pl.id ASC LIMIT 1001`,
                        options,
                    );
                if (!allocations.length || allocations.length > 1000)
                    throw inconsistentPlanning();
                const so = allocations.filter((row) => row.sourceType === "SO");
                const orderIds = [
                    ...new Set(so.map((row) => positive(Number(row.OrderId)))),
                ].sort((a, b) => a - b);
                const itemIds = [
                    ...new Set(
                        so.map((row) => {
                            if (!row.OrderItemId) throw inconsistentPlanning();
                            return row.OrderItemId.toLowerCase();
                        }),
                    ),
                ].sort();
                const orders: OrderModel[] = orderIds.length
                    ? await DB_PRIMARY.Order.findAll({
                          where: { id: orderIds },
                          order: [["id", "ASC"]],
                          transaction,
                          lock,
                      })
                    : [];
                const orderItems: OrderItemModel[] = itemIds.length
                    ? await DB_PRIMARY.OrderItem.findAll({
                          where: { id: itemIds },
                          order: [["id", "ASC"]],
                          transaction,
                          lock,
                      })
                    : [];
                const lane = await DB_PRIMARY.ProductionPlanningLane.findByPk(
                    laneId,
                    { transaction, lock },
                );
                if (
                    !lane ||
                    lane.ProductionPlanningId.toLowerCase() !== id.toLowerCase()
                )
                    throw reportNotFound();
                const lines: ProductionPlanningPoLineModel[] =
                    await DB_PRIMARY.ProductionPlanningPoLine.findAll({
                        where: { id: allocations.map((row) => row.id) },
                        order: [["id", "ASC"]],
                        transaction,
                        lock,
                    });
                const bundles =
                    await DB_PRIMARY.ProductionPlanningBundle.findAll({
                        where: {
                            ProductionPlanningPoLineId: allocations.map(
                                (row) => row.id,
                            ),
                        },
                        order: [["id", "ASC"]],
                        limit: 1001,
                        transaction,
                        lock,
                    });
                if (
                    orders.length !== orderIds.length ||
                    orderItems.length !== itemIds.length ||
                    lines.length !== allocations.length ||
                    bundles.length > 1000
                )
                    throw inconsistentPlanning();
                const planned = positive(lane.plannedBundles, 1000),
                    stocked = integer(lane.stockInBundles, planned);
                const conflict = validateLaneConflict(
                    lane.stockInValidatedAt !== null,
                    stocked,
                    planned,
                    dto.expectedStockInBundles,
                );
                if (conflict)
                    throw {
                        ...conflictErrorWithParams(conflict.message, {}),
                        code: conflict.code,
                    };
                if (
                    lane.reportStatus !== "ON_CHECKING" ||
                    bundles.length !== planned
                )
                    throw inconsistentPlanning();
                const byLine = new Map(allocations.map((row) => [row.id, row]));
                const lockedLines = new Map(lines.map((row) => [row.id, row]));
                const totals = new Map<
                    string,
                    {
                        planned: number;
                        pcs: number;
                        stocked: number;
                        stockPcs: number;
                        gap: number;
                    }
                >();
                const gapIds: string[] = [];
                for (const bundle of bundles) {
                    const allocation = byLine.get(
                        bundle.ProductionPlanningPoLineId,
                    );
                    if (!allocation) throw inconsistentPlanning();
                    const pcs = positive(bundle.piecesCount, 65535);
                    const total = totals.get(allocation.id) ?? {
                        planned: 0,
                        pcs: 0,
                        stocked: 0,
                        stockPcs: 0,
                        gap: 0,
                    };
                    total.planned++;
                    total.pcs += pcs;
                    if (bundle.stockInGapAt !== null)
                        throw inconsistentPlanning();
                    if (bundle.status === "QR_GENERATED") {
                        total.gap += pcs;
                        gapIds.push(bundle.id);
                    } else if (
                        bundle.status === "IN_STOCK" ||
                        bundle.status === "STOCK_OUT"
                    ) {
                        total.stocked++;
                        total.stockPcs += pcs;
                    } else throw inconsistentPlanning();
                    totals.set(allocation.id, total);
                }
                const releases = new Map<string, number>();
                let totalPcs = 0,
                    stockPcs = 0,
                    totalStocked = 0;
                for (const allocation of allocations) {
                    const total = totals.get(allocation.id),
                        line = lockedLines.get(allocation.id);
                    if (
                        !total ||
                        !line ||
                        !allocation.sourceId ||
                        allocation.sourcePlanningId?.toLowerCase() !==
                            id.toLowerCase() ||
                        line.ProductionPlanningLaneId.toLowerCase() !==
                            laneId.toLowerCase() ||
                        line.ProductionPlanningSourceId !==
                            allocation.sourceId ||
                        !["SO", "WITHOUT_SO", "EXTRA"].includes(
                            allocation.sourceType ?? "",
                        ) ||
                        (allocation.sourceType === "EXTRA"
                            ? allocation.poType !== "EXTRA" ||
                              allocation.poLaneId !== null
                            : allocation.poType !== "REGULAR" ||
                              allocation.poLaneId?.toLowerCase() !==
                                  laneId.toLowerCase()) ||
                        total.planned !== integer(line.plannedBundles) ||
                        total.pcs !== positive(line.allocatedQty) ||
                        total.stocked !== integer(line.stockInBundles) ||
                        total.stockPcs !== integer(line.stockInPcs)
                    )
                        throw inconsistentPlanning();
                    totalPcs += total.pcs;
                    stockPcs += total.stockPcs;
                    totalStocked += total.stocked;
                    if (allocation.sourceType === "SO") {
                        const orderItem = orderItems.find(
                            (row) =>
                                row.id.toLowerCase() ===
                                allocation.OrderItemId!.toLowerCase(),
                        );
                        if (
                            !orderItem ||
                            Number(orderItem.OrderId) !==
                                Number(allocation.OrderId) ||
                            orderItem.category !== "PANEL" ||
                            orderItem.ProductMasterId.toLowerCase() !==
                                allocation.ProductMasterId?.toLowerCase() ||
                            orderItem.itemCode?.toUpperCase() !==
                                allocation.itemCode?.toUpperCase() ||
                            orderItem.lengthMm !== allocation.lengthMm
                        )
                            throw inconsistentPlanning();
                        const quantity = positive(
                                orderItem.quantity,
                                4294967295,
                            ),
                            commitment = integer(
                                orderItem.qtyProductionPlanned,
                                quantity,
                            );
                        if (commitment < total.gap)
                            throw inconsistentPlanning();
                        releases.set(
                            orderItem.id,
                            (releases.get(orderItem.id) ?? 0) + total.gap,
                        );
                    } else if (
                        allocation.OrderId !== null ||
                        allocation.OrderItemId !== null
                    )
                        throw inconsistentPlanning();
                }
                if (
                    totalPcs !== positive(lane.plannedPcs, 65535000) ||
                    totalStocked !== stocked ||
                    stockPcs !== integer(lane.stockInPcs, totalPcs) ||
                    gapIds.length !== planned - stocked ||
                    integer(header.stockInBundles) < stocked ||
                    integer(header.stockInPcs) < stockPcs
                )
                    throw inconsistentPlanning();
                const now = new Date();
                const returned = [...releases].filter(([, qty]) => qty > 0);
                if (returned.length) {
                    const replacements: Record<
                        string,
                        number | string | string[]
                    > = { ids: returned.map(([item]) => item), now: toUtcSql(now) };
                    const cases = returned.map(([item, qty], i) => {
                        replacements["id" + i] = item;
                        replacements["qty" + i] = qty;
                        return `WHEN :id${i} THEN :qty${i}`;
                    });
                    const delta = "CASE id " + cases.join(" ") + " ELSE 0 END";
                    const [, affected] = await DB_PRIMARY.sequelize.query(
                        `UPDATE tb_order_item SET qtyProductionPlanned = qtyProductionPlanned - ${delta}, updatedAt = :now
                     WHERE id IN (:ids) AND qtyProductionPlanned >= ${delta} AND qtyProductionPlanned <= quantity`,
                        { transaction, type: QueryTypes.UPDATE, replacements },
                    );
                    if (affected !== returned.length)
                        throw inconsistentPlanning();
                }
                const [changed] =
                    await DB_PRIMARY.ProductionPlanningBundle.update(
                        { status: "INVALID", stockInGapAt: now },
                        {
                            where: {
                                id: gapIds,
                                status: "QR_GENERATED",
                                stockInGapAt: null,
                            },
                            transaction,
                        },
                    );
                if (changed !== gapIds.length) throw inconsistentPlanning();
                await lane.update(
                    {
                        reportStatus: "NOT_COMPLETED",
                        stockInValidatedAt: now,
                        StockInValidatedByAccountId: actorId,
                        stockInValidationNote: dto.note,
                        validatedGapBundles: gapIds.length,
                        validatedGapPcs: totalPcs - stockPcs,
                    },
                    { transaction },
                );
                const completed = integer(header.completedLaneCount),
                    notCompleted = integer(header.notCompletedLaneCount) + 1;
                const closed = completed + notCompleted;
                const totalLanes = positive(header.laneCount, 100);
                if (
                    closed > totalLanes ||
                    completed > totalLanes ||
                    header.reportStatus !== "ON_CHECKING"
                )
                    throw inconsistentPlanning();
                await header.update(
                    {
                        notCompletedLaneCount: notCompleted,
                        reportStatus:
                            closed < header.laneCount
                                ? "ON_CHECKING"
                                : "PARTIAL_STOCK_IN",
                    },
                    { transaction },
                );
                // No stock Item lock/update or movement: only the committed SO-owned gap is released.
            },
        );
    }
}
export const validateProductionPlanReportLaneUseCase =
    new ValidateProductionPlanReportLaneUseCase();
