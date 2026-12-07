import { toUtcSql } from "../../helpers/TimeHelper";
import { QueryTypes, Transaction } from "sequelize";
import {
    INVENTORY_MOVEMENT as M,
    INVENTORY_MOVEMENT_REASON_MESSAGE,
} from "../../constants/InventoryMovementConstants";
import type {
    InventoryMovementReason,
    InventoryMovementType,
} from "../../constants/InventoryMovementConstants";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { unauthorized } from "../../helpers/ErrorHelper";
import { langHelper } from "../../helpers/LangHelper";
import { InventoryMovementSubmitSchema } from "../../schemas/PlanningInventorySchema";
import type {
    InventoryMovementResult,
    InventoryMovementSubmitResult,
} from "../../types/PlanningInventoryContracts";
import {
    integer,
    positive,
    inconsistentPlanning,
} from "../productionPlanning/PlanningSavedRead";
import {
    captureInventoryNumbering,
    reserveInventoryMovementCodes,
} from "../productionPlanning/PlanningInventoryNumbering";
import {
    movementBalanceBlocker,
    movementBlocker,
} from "./PlanningInventoryMovementRules";
import logger from "../../telemetry/logger";
import type { ProductionPlanningModel } from "../../models/ProductionPlanningModel";
import type { ProductionPlanningLaneModel } from "../../models/ProductionPlanningLaneModel";
import type { ProductionPlanningPoLineModel } from "../../models/ProductionPlanningPoLineModel";

interface BundleFact {
    id: string;
    status: string | null;
    piecesCount: number;
    planningId: string | null;
    planningCode: string | null;
    planningStatus: string | null;
    ItemId: string | null;
    lineId: string | null;
    laneId: string | null;
    laneCode: string | null;
    validated: Date | null;
    productId: string | null;
    itemCode: string | null;
    lengthMm: number | null;
}
const sorted = (ids: string[]) =>
    [...new Set(ids.map((id) => id.toLowerCase()))].sort();
const key = (id: string) => id.toLowerCase();
const fail = (
    bundleId: string,
    reason: InventoryMovementReason,
): InventoryMovementResult => ({
    bundleId,
    status: "FAILED",
    reason,
    reasonMessage: langHelper.t(INVENTORY_MOVEMENT_REASON_MESSAGE[reason]),
});

/** Same single-parent read shape as lookup, scoped to at most 100 submitted IDs. */
async function facts(
    ids: string[],
    transaction?: Transaction,
): Promise<BundleFact[]> {
    return DB_PRIMARY.sequelize.query<BundleFact>(
        `SELECT b.id, b.status, b.piecesCount, p.id AS planningId, p.code AS planningCode, p.status AS planningStatus,
            s.ItemId, s.ProductMasterId AS productId, s.itemCodeSnapshot AS itemCode, s.lengthMm,
            pl.id AS lineId, l.id AS laneId, l.laneCodeSnapshot AS laneCode, l.stockInValidatedAt AS validated
         FROM tb_production_planning_bundle b
         LEFT JOIN tb_production_planning_po_line pl ON pl.id = b.ProductionPlanningPoLineId
         LEFT JOIN tb_production_planning_po po ON po.id = pl.ProductionPlanningPoId
         LEFT JOIN tb_production_planning p ON p.id = po.ProductionPlanningId
         LEFT JOIN tb_production_planning_source s ON s.id = pl.ProductionPlanningSourceId AND s.ProductionPlanningId = p.id
         LEFT JOIN tb_production_planning_lane l ON l.id = pl.ProductionPlanningLaneId AND l.ProductionPlanningId = p.id
            AND ((s.sourceType IN ('SO','WITHOUT_SO') AND po.poType = 'REGULAR' AND po.ProductionPlanningLaneId = l.id)
                OR (s.sourceType = 'EXTRA' AND po.poType = 'EXTRA' AND po.ProductionPlanningLaneId IS NULL))
         WHERE b.id IN (:ids)`,
        {
            replacements: { ids },
            transaction,
            type: QueryTypes.SELECT,
            useMaster: true,
        },
    );
}
function complete(row: BundleFact): boolean {
    return !!(
        row.planningId &&
        row.planningCode &&
        row.ItemId &&
        row.lineId &&
        row.laneId &&
        row.laneCode
    );
}

/** Fixed internal table/column names only; one bounded CASE update per affected table. */
async function updateRows(
    table: string,
    rows: Array<{ id: string } & Record<string, string | number | null>>,
    transaction: Transaction,
    now: Date,
) {
    if (!rows.length) return;
    const replacements: Record<
        string,
        string | number | null | string[]
    > = { ids: rows.map((row) => row.id), now: toUtcSql(now) };
    rows.forEach((row, i) => {
        replacements["id" + i] = row.id;
    });
    const fields = Object.keys(rows[0]).filter((field) => field !== "id");
    const set = fields.map((field, f) => {
        const cases = rows.map((row, i) => {
            const binding = `v${f}_${i}`;
            replacements[binding] = row[field];
            return `WHEN :id${i} THEN :${binding}`;
        });
        return `\`${field}\` = CASE id ${cases.join(" ")} END`;
    });
    const [, affected] = await DB_PRIMARY.sequelize.query(
        `UPDATE ${table} SET ${set.join(", ")}, updatedAt = :now WHERE id IN (:ids)`,
        { replacements, transaction, type: QueryTypes.UPDATE },
    );
    if (affected !== rows.length) throw inconsistentPlanning();
}

export class SubmitPlanningInventoryMovementUseCase {
    async execute(
        input: { body: unknown; actorId: string },
        type: InventoryMovementType,
    ): Promise<InventoryMovementSubmitResult> {
        const dto = validateAllOrThrow(
            InventoryMovementSubmitSchema,
            input.body,
        );
        if (!input.actorId) throw unauthorized();
        const ids = dto.bundleIds.map(key),
            preload = await facts(ids);
        if (preload.length > ids.length) throw inconsistentPlanning();
        const preById = new Map(preload.map((row) => [key(row.id), row]));
        const results = new Map<string, InventoryMovementResult>();
        const groups = new Map<string, BundleFact[]>();
        for (const id of ids) {
            const row = preById.get(id);
            if (!row) {
                results.set(id, fail(id, M.REASON.NOT_FOUND));
                continue;
            }
            if (row.planningStatus === "DRAFT") {
                results.set(id, fail(id, M.REASON.INVALID_STATUS));
                continue;
            }
            if (!complete(row)) {
                results.set(id, fail(id, M.REASON.SYSTEM_ERROR));
                continue;
            }
            const item = key(row.ItemId!);
            groups.set(item, [...(groups.get(item) ?? []), row]);
        }
        for (const itemId of [...groups.keys()].sort()) {
            const selected = groups.get(itemId)!;
            const selectedIds = selected.map((row) => row.id);
            const planningIds = sorted(selected.map((row) => row.planningId!));
            const laneIds = sorted(selected.map((row) => row.laneId!));
            const lineIds = sorted(selected.map((row) => row.lineId!));
            const pending = new Map<string, InventoryMovementResult>();
            const context = captureInventoryNumbering();
            let rollbackTransaction: Transaction | undefined;
            let commitAttempted = false;
            try {
                const transaction: Transaction =
                    await DB_PRIMARY.sequelize.transaction();
                rollbackTransaction = transaction;
                const lock = transaction.LOCK.UPDATE;
                const headers: ProductionPlanningModel[] =
                    await DB_PRIMARY.ProductionPlanning.findAll({
                        where: { id: planningIds },
                        order: [["id", "ASC"]],
                        transaction,
                        lock,
                    });
                const item = await DB_PRIMARY.Item.findByPk(itemId, {
                    transaction,
                    lock,
                });
                const lanes: ProductionPlanningLaneModel[] =
                    type === "IN"
                        ? await DB_PRIMARY.ProductionPlanningLane.findAll({
                              where: { id: laneIds },
                              order: [["id", "ASC"]],
                              transaction,
                              lock,
                          })
                        : [];
                const lines: ProductionPlanningPoLineModel[] =
                    type === "IN"
                        ? await DB_PRIMARY.ProductionPlanningPoLine.findAll({
                              where: { id: lineIds },
                              order: [["id", "ASC"]],
                              transaction,
                              lock,
                          })
                        : [];
                const lockedBundles =
                    await DB_PRIMARY.ProductionPlanningBundle.findAll({
                        where: { id: sorted(selectedIds) },
                        order: [["id", "ASC"]],
                        transaction,
                        lock,
                    });
                if (
                    !item ||
                    headers.length !== planningIds.length ||
                    lockedBundles.length !== selectedIds.length ||
                    (type === "IN" &&
                        (lanes.length !== laneIds.length ||
                            lines.length !== lineIds.length))
                )
                    throw inconsistentPlanning();
                for (const header of headers) {
                    if (
                        header.status !== "PROCESSED" ||
                        !header.reportStatus ||
                        integer(header.stockInBundles) > header.totalBundles ||
                        integer(header.stockOutBundles) >
                            integer(header.stockInBundles) ||
                        integer(header.stockInPcs) > Number(header.totalPcs)
                    )
                        throw inconsistentPlanning();
                }
                // First consistent read is after acquired locks, so earlier commits are visible.
                const current = await facts(selectedIds, transaction);
                if (current.length !== selectedIds.length)
                    throw inconsistentPlanning();
                const eligible: BundleFact[] = [];
                for (const row of current) {
                    const prior = preById.get(key(row.id));
                    if (
                        !prior ||
                        !complete(row) ||
                        key(row.ItemId!) !== itemId ||
                        row.planningId !== prior.planningId ||
                        row.laneId !== prior.laneId ||
                        row.lineId !== prior.lineId
                    )
                        throw inconsistentPlanning();
                    if (
                        !row.productId ||
                        !row.itemCode ||
                        key(row.productId) !== key(item.ProductMasterId) ||
                        row.itemCode.toUpperCase() !==
                            item.itemCode.toUpperCase() ||
                        row.lengthMm !== item.lengthMm
                    )
                        throw inconsistentPlanning();
                    positive(row.piecesCount, 65535);
                    const reason =
                        row.planningStatus !== "PROCESSED"
                            ? M.REASON.INVALID_STATUS
                            : movementBlocker(
                                  type,
                                  row.status,
                                  !!row.validated,
                              );
                    if (reason) pending.set(key(row.id), fail(row.id, reason));
                    else eligible.push(row);
                }
                const balance = integer(item.stockPcs, M.MAX_STOCK_PCS);
                const qty = eligible.reduce(
                    (sum, row) => sum + Number(row.piecesCount),
                    0,
                );
                const balanceReason = movementBalanceBlocker(
                    type,
                    balance,
                    qty,
                );
                if (balanceReason) {
                    for (const row of eligible)
                        pending.set(key(row.id), fail(row.id, balanceReason));
                } else if (eligible.length) {
                    const priorOut: Array<{ id: string }> =
                        type === "OUT"
                            ? await DB_PRIMARY.sequelize.query<{ id: string }>(
                                  `SELECT b.id FROM tb_production_planning_bundle b
                         JOIN tb_production_planning_po_line pl ON pl.id = b.ProductionPlanningPoLineId
                         JOIN tb_production_planning_po po ON po.id = pl.ProductionPlanningPoId
                         WHERE b.id IN (:ids) AND EXISTS (
                            SELECT 1 FROM tb_inventory_movement_bundle d
                            JOIN tb_inventory_movement m ON m.id = d.InventoryMovementId
                            WHERE d.ProductionPlanningBundleId = b.id AND m.movementType = 'OUT'
                                AND m.refType = 'PRODUCTION_PLANNING' AND m.refId = po.ProductionPlanningId AND m.ItemId = :itemId
                            FOR UPDATE)
                         FOR UPDATE`,
                                  {
                                      replacements: {
                                          ids: eligible.map((row) => row.id),
                                          itemId,
                                      },
                                      transaction,
                                      type: QueryTypes.SELECT,
                                  },
                              )
                            : [];
                    const outIds = new Set(priorOut.map((row) => key(row.id)));
                    const byPlanning = new Map<string, BundleFact[]>();
                    for (const row of eligible)
                        byPlanning.set(row.planningId!, [
                            ...(byPlanning.get(row.planningId!) ?? []),
                            row,
                        ]);
                    const plans = [...byPlanning.keys()].sort();
                    const codes = await reserveInventoryMovementCodes(
                        plans.length,
                        context,
                        transaction,
                    );
                    const details: Array<{
                        InventoryMovementId: string | number;
                        ProductionPlanningBundleId: string;
                        piecesCount: number;
                        laneCodeSnapshot: string;
                        createdAt: Date;
                        updatedAt: null;
                    }> = [];
                    let nextBalance = balance;
                    // One insert per actual Item+Planning header; never per bundle.
                    for (let i = 0; i < plans.length; i++) {
                        const bundles = byPlanning.get(plans[i])!,
                            quantity = bundles.reduce(
                                (sum, row) => sum + Number(row.piecesCount),
                                0,
                            );
                        const after =
                            nextBalance +
                            (type === "IN" ? quantity : -quantity);
                        const movement =
                            await DB_PRIMARY.InventoryMovement.create(
                                {
                                    movementCode: codes[i],
                                    ItemId: itemId,
                                    CreatedByAccountId: input.actorId,
                                    movementType: type,
                                    qty: quantity,
                                    qtyBefore: nextBalance,
                                    qtyAfter: after,
                                    refType: "PRODUCTION_PLANNING",
                                    refId: plans[i],
                                    refCode: bundles[0].planningCode!,
                                    createdAt: context.instant,
                                    updatedAt: null,
                                },
                                { transaction },
                            );
                        nextBalance = after;
                        for (const row of bundles)
                            details.push({
                                InventoryMovementId: movement.id,
                                ProductionPlanningBundleId: row.id,
                                piecesCount: Number(row.piecesCount),
                                laneCodeSnapshot: row.laneCode!,
                                createdAt: context.instant,
                                updatedAt: null,
                            });
                    }
                    await DB_PRIMARY.InventoryMovementBundle.bulkCreate(
                        details,
                        { transaction },
                    );
                    await updateRows(
                        "tb_production_planning_bundle",
                        eligible.map((row) => ({
                            id: row.id,
                            status: type === "IN" ? "IN_STOCK" : "STOCK_OUT",
                        })),
                        transaction,
                        context.instant,
                    );
                    const first = eligible.filter(
                        (row) => row.status === "QR_GENERATED",
                    );
                    const delta = (
                        rows: BundleFact[],
                        field: "planningId" | "laneId" | "lineId",
                        id: string,
                    ) => rows.filter((row) => key(row[field]!) === key(id));
                    const laneUpdates = lanes.flatMap((lane) => {
                        const rows = delta(first, "laneId", lane.id);
                        if (!rows.length) return [];
                        const bundles =
                            integer(lane.stockInBundles) + rows.length;
                        const pcs =
                            integer(lane.stockInPcs) +
                            rows.reduce(
                                (sum, row) => sum + Number(row.piecesCount),
                                0,
                            );
                        if (
                            lane.reportStatus !== "ON_CHECKING" ||
                            bundles > lane.plannedBundles ||
                            pcs > Number(lane.plannedPcs) ||
                            (bundles === lane.plannedBundles &&
                                pcs !== Number(lane.plannedPcs))
                        )
                            throw inconsistentPlanning();
                        return [
                            {
                                id: lane.id,
                                stockInBundles: bundles,
                                stockInPcs: pcs,
                                reportStatus:
                                    bundles === lane.plannedBundles
                                        ? "COMPLETED"
                                        : "ON_CHECKING",
                            },
                        ];
                    });
                    await updateRows(
                        "tb_production_planning_lane",
                        laneUpdates,
                        transaction,
                        context.instant,
                    );
                    await updateRows(
                        "tb_production_planning_po_line",
                        lines.flatMap((line) => {
                            const rows = delta(first, "lineId", line.id);
                            if (!rows.length) return [];
                            const bundles =
                                    integer(line.stockInBundles) + rows.length,
                                pcs =
                                    integer(line.stockInPcs) +
                                    rows.reduce(
                                        (sum, row) =>
                                            sum + Number(row.piecesCount),
                                        0,
                                    );
                            if (
                                bundles > line.plannedBundles ||
                                pcs > line.allocatedQty
                            )
                                throw inconsistentPlanning();
                            return [
                                {
                                    id: line.id,
                                    stockInBundles: bundles,
                                    stockInPcs: pcs,
                                },
                            ];
                        }),
                        transaction,
                        context.instant,
                    );
                    await updateRows(
                        "tb_production_planning",
                        headers.flatMap(
                            (
                                header,
                            ): Array<
                                { id: string } & Record<
                                    string,
                                    string | number | null
                                >
                            > => {
                                const rows = delta(
                                    type === "IN"
                                        ? first
                                        : eligible.filter(
                                              (row) => !outIds.has(key(row.id)),
                                          ),
                                    "planningId",
                                    header.id,
                                );
                                if (!rows.length) return [];
                                if (type === "OUT") {
                                    const total =
                                        integer(header.stockOutBundles) +
                                        rows.length;
                                    if (
                                        total > header.totalBundles ||
                                        total > header.stockInBundles
                                    )
                                        throw inconsistentPlanning();
                                    return [
                                        {
                                            id: header.id,
                                            stockOutBundles: total,
                                        },
                                    ];
                                }
                                const completed = laneUpdates.filter(
                                    (lane) =>
                                        lane.reportStatus === "COMPLETED" &&
                                        lanes.find((old) => old.id === lane.id)!
                                            .ProductionPlanningId === header.id,
                                ).length;
                                const stockInBundles =
                                    integer(header.stockInBundles) +
                                    rows.length;
                                const stockInPcs =
                                    integer(header.stockInPcs) +
                                    rows.reduce(
                                        (sum, row) =>
                                            sum + Number(row.piecesCount),
                                        0,
                                    );
                                const completedLaneCount =
                                    integer(header.completedLaneCount) +
                                    completed;
                                const closed =
                                    completedLaneCount +
                                    integer(header.notCompletedLaneCount);
                                if (
                                    stockInBundles > header.totalBundles ||
                                    stockInPcs > Number(header.totalPcs) ||
                                    closed > header.laneCount
                                )
                                    throw inconsistentPlanning();
                                return [
                                    {
                                        id: header.id,
                                        stockInBundles,
                                        stockInPcs,
                                        completedLaneCount,
                                        reportStatus:
                                            closed < header.laneCount
                                                ? "ON_CHECKING"
                                                : header.notCompletedLaneCount
                                                  ? "PARTIAL_STOCK_IN"
                                                  : "FULL_STOCK_IN",
                                    },
                                ];
                            },
                        ),
                        transaction,
                        context.instant,
                    );
                    await item.update(
                        { stockPcs: nextBalance },
                        { transaction },
                    );
                    for (const row of eligible)
                        pending.set(key(row.id), {
                            bundleId: row.id,
                            status: "SUCCESS",
                        });
                }
                commitAttempted = true;
                await transaction.commit();
                // Tentative outcomes become public only after commit has completed.
                for (const [id, result] of pending) results.set(id, result);
            } catch (error) {
                // A commit exception is uncertain. Never label it FAILED or retry a possibly committed request.
                if (commitAttempted) {
                    logger.error(
                        "Unconfirmed inventory commit outcome; automatic replay prohibited",
                        {
                            context: "Planning.Inventory.Commit.Unconfirmed",
                            itemId,
                        },
                    );
                    throw inconsistentPlanning();
                }
                if (rollbackTransaction) {
                    try {
                        await rollbackTransaction.rollback();
                    } catch {
                        throw inconsistentPlanning();
                    }
                }
                for (const row of selected) {
                    const outcome = pending.get(key(row.id));
                    results.set(
                        key(row.id),
                        outcome?.status === "FAILED"
                            ? outcome
                            : fail(row.id, M.REASON.SYSTEM_ERROR),
                    );
                }
                logger.error(
                    "Inventory Item transaction failed before confirmed commit",
                    { context: "Planning.Inventory.Item.Rollback", itemId },
                );
            }
        }
        const ordered = dto.bundleIds.map((bundleId) => ({
            ...results.get(key(bundleId))!,
            bundleId,
        }));
        if (ordered.some((row) => !row.status)) throw inconsistentPlanning();
        const successCount = ordered.filter(
            (row) => row.status === "SUCCESS",
        ).length;
        return {
            total: ordered.length,
            successCount,
            failedCount: ordered.length - successCount,
            results: ordered,
        };
    }
}
export const submitPlanningInventoryMovementUseCase =
    new SubmitPlanningInventoryMovementUseCase();
