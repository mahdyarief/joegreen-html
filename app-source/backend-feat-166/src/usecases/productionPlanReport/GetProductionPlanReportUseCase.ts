import { QueryTypes, Transaction } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { ProductionPlanReportParamsSchema } from "../../schemas/PlanningInventorySchema";
import { permissionCheckHelper } from "../../helpers/PermissionCheckHelper";
import { PERMISSION_CODE } from "../../constants/permissions";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "../productionPlanning/PlanningReadAccess";
import {
    integer,
    positive,
    utc,
    inconsistentPlanning,
} from "../productionPlanning/PlanningSavedRead";
import {
    DbNumber,
    ReportHeaderRow,
    headerColumns,
    mapReportHeader,
    reportNotFound,
} from "./ProductionPlanReportRead";
import type {
    ProductionPlanReportDetail,
    ProductionPlanReportLane,
    ProductionPlanReportSource,
} from "../../types/PlanningInventoryContracts";

interface LaneRow {
    id: string;
    laneCode: string;
    plannedBundles: DbNumber;
    plannedPcs: DbNumber;
    stockInBundles: DbNumber;
    stockInPcs: DbNumber;
    reportStatus: string | null;
    stockInValidatedAt: Date | string | null;
    StockInValidatedByAccountId: string | null;
    stockInValidationNote: string | null;
    validatedGapBundles: DbNumber | null;
    validatedGapPcs: DbNumber | null;
    actorId: string | null;
    actorName: string | null;
}
interface SourceRow {
    id: string;
    ProductionPlanningSourceId: string | null;
    laneId: string;
    sourcePlanningId: string | null;
    sourceType: string | null;
    orderCode: string | null;
    itemCode: string | null;
    productName: string | null;
    lengthMm: DbNumber | null;
    plannedBundles: DbNumber;
    plannedPcs: DbNumber;
    stockInBundles: DbNumber;
    stockInPcs: DbNumber;
    poType: string;
    poLaneId: string | null;
}
const sum = (
    rows: ProductionPlanReportSource[],
    field: "plannedBundles" | "plannedPcs" | "stockInBundles" | "stockInPcs",
) => rows.reduce((total, row) => total + row[field], 0);

export class GetProductionPlanReportUseCase {
    async execute(
        params: unknown,
        actor?: PlanningReadActor,
    ): Promise<ProductionPlanReportDetail> {
        const { id } = validateAllOrThrow(
            ProductionPlanReportParamsSchema,
            params,
        );
        requirePlanningInternalActor(actor);
        // One cached role capability resolution, outside the short read transaction; never per Lane.
        const canValidate = await permissionCheckHelper.hasAll(actor.RoleId, [
            PERMISSION_CODE.INVENTORY.PRODUCTION_PLAN_REPORT.VALIDATE,
        ]);
        const loaded: {
            header: ReportHeaderRow;
            lanes: LaneRow[];
            sources: SourceRow[];
        } = await DB_PRIMARY.sequelize.transaction(
            // Do not set Sequelize readOnly:true: it routes the transaction connection to a replica.
            // This application read transaction performs SELECTs only, on the primary connection.
            { isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ },
            async (transaction: Transaction) => {
                const options = {
                    transaction,
                    type: QueryTypes.SELECT as const,
                    useMaster: true,
                    replacements: { id },
                };
                const [header] =
                    await DB_PRIMARY.sequelize.query<ReportHeaderRow>(
                        `SELECT ${headerColumns} FROM tb_production_planning p WHERE p.id = :id AND p.status = 'PROCESSED' LIMIT 1`,
                        options,
                    );
                if (!header) throw reportNotFound();
                const lanes = await DB_PRIMARY.sequelize.query<LaneRow>(
                    `SELECT l.id, l.laneCodeSnapshot AS laneCode, l.plannedBundles, l.plannedPcs, l.stockInBundles, l.stockInPcs,
                        l.reportStatus, l.stockInValidatedAt, l.StockInValidatedByAccountId, l.stockInValidationNote,
                        l.validatedGapBundles, l.validatedGapPcs, a.id AS actorId, a.fullName AS actorName
                     FROM tb_production_planning_lane l LEFT JOIN tb_account a ON a.id = l.StockInValidatedByAccountId
                     WHERE l.ProductionPlanningId = :id ORDER BY l.laneCodeSnapshot ASC, l.id ASC LIMIT 101`,
                    options,
                );
                const sources = await DB_PRIMARY.sequelize.query<SourceRow>(
                    `SELECT pl.id, s.id AS ProductionPlanningSourceId, pl.ProductionPlanningLaneId AS laneId,
                        s.ProductionPlanningId AS sourcePlanningId, s.sourceType, o.orderCode,
                        s.itemCodeSnapshot AS itemCode, s.productNameSnapshot AS productName, s.lengthMm,
                        pl.plannedBundles, pl.allocatedQty AS plannedPcs, pl.stockInBundles, pl.stockInPcs,
                        po.poType, po.ProductionPlanningLaneId AS poLaneId
                     FROM tb_production_planning_po_line pl
                     JOIN tb_production_planning_po po ON po.id = pl.ProductionPlanningPoId
                     LEFT JOIN tb_production_planning_source s ON s.id = pl.ProductionPlanningSourceId
                     LEFT JOIN tb_order o ON o.id = s.OrderId
                     WHERE po.ProductionPlanningId = :id ORDER BY pl.ProductionPlanningLaneId ASC, pl.id ASC LIMIT 1001`,
                    options,
                );
                if (lanes.length > 100 || sources.length > 1000)
                    throw inconsistentPlanning();
                return { header, lanes, sources };
            },
        );
        // Transaction connection is released before validation/grouping/DTO serialization.
        const overview = mapReportHeader(loaded.header);
        const laneRows = new Map(loaded.lanes.map((lane) => [lane.id, lane]));
        if (
            laneRows.size !== overview.laneCount ||
            loaded.lanes.length !== overview.laneCount
        )
            throw inconsistentPlanning();
        const seenSources = new Set<string>(),
            seenLines = new Set<string>();
        const byLane = new Map<string, ProductionPlanReportSource[]>();
        for (const row of loaded.sources) {
            const lane = laneRows.get(row.laneId);
            if (
                !lane ||
                !row.ProductionPlanningSourceId ||
                row.sourcePlanningId?.toLowerCase() !== id.toLowerCase() ||
                !row.itemCode ||
                !row.productName ||
                seenLines.has(row.id) ||
                (row.sourceType !== "SO" &&
                    row.sourceType !== "WITHOUT_SO" &&
                    row.sourceType !== "EXTRA") ||
                (row.sourceType === "SO" && !row.orderCode) ||
                (row.sourceType === "EXTRA"
                    ? row.poType !== "EXTRA" || row.poLaneId !== null
                    : row.poType !== "REGULAR" || row.poLaneId !== row.laneId)
            )
                throw inconsistentPlanning();
            seenLines.add(row.id);
            seenSources.add(row.ProductionPlanningSourceId);
            const plannedBundles = positive(row.plannedBundles, 1000),
                plannedPcs = positive(row.plannedPcs, 4294967295),
                stockInBundles = integer(row.stockInBundles, plannedBundles),
                stockInPcs = integer(row.stockInPcs, plannedPcs);
            if (
                (stockInBundles === plannedBundles &&
                    stockInPcs !== plannedPcs) ||
                (!stockInBundles && stockInPcs) ||
                (stockInBundles > 0 && stockInPcs === 0) ||
                (stockInBundles < plannedBundles && stockInPcs === plannedPcs)
            )
                throw inconsistentPlanning();
            const mapped: ProductionPlanReportSource = {
                id: row.id,
                ProductionPlanningSourceId: row.ProductionPlanningSourceId,
                sourceType: row.sourceType,
                orderCode: row.sourceType === "SO" ? row.orderCode : null,
                itemCode: row.itemCode,
                productName: row.productName,
                lengthMm: positive(row.lengthMm!, 65535),
                plannedBundles,
                plannedPcs,
                stockInBundles,
                stockInPcs,
                gapBundles: plannedBundles - stockInBundles,
                gapPcs: plannedPcs - stockInPcs,
                returnedPcs:
                    lane.stockInValidatedAt !== null && row.sourceType === "SO"
                        ? plannedPcs - stockInPcs
                        : null,
            };
            byLane.set(row.laneId, [...(byLane.get(row.laneId) ?? []), mapped]);
        }
        if (!seenSources.size || seenSources.size > 100)
            throw inconsistentPlanning();
        const lanes = loaded.lanes.map((row): ProductionPlanReportLane => {
            const sources = byLane.get(row.id) ?? [];
            const plannedBundles = positive(row.plannedBundles, 1000),
                plannedPcs = positive(row.plannedPcs, 65535000),
                stockInBundles = integer(row.stockInBundles, plannedBundles),
                stockInPcs = integer(row.stockInPcs, plannedPcs);
            if (
                !sources.length ||
                sum(sources, "plannedBundles") !== plannedBundles ||
                sum(sources, "plannedPcs") !== plannedPcs ||
                sum(sources, "stockInBundles") !== stockInBundles ||
                sum(sources, "stockInPcs") !== stockInPcs
            )
                throw inconsistentPlanning();
            const validatedAt = utc(row.stockInValidatedAt);
            const expected = validatedAt
                ? "NOT_COMPLETED"
                : stockInBundles === plannedBundles
                  ? "COMPLETED"
                  : "ON_CHECKING";
            if (
                row.reportStatus !== expected ||
                (validatedAt &&
                    (!stockInBundles ||
                        stockInBundles >= plannedBundles ||
                        !row.StockInValidatedByAccountId ||
                        !row.stockInValidationNote?.trim() ||
                        row.stockInValidationNote.length > 1000 ||
                        row.validatedGapBundles === null ||
                        row.validatedGapPcs === null)) ||
                (!validatedAt &&
                    (row.StockInValidatedByAccountId !== null ||
                        row.stockInValidationNote !== null ||
                        row.validatedGapBundles !== null ||
                        row.validatedGapPcs !== null))
            )
                throw inconsistentPlanning();
            const gapBundles = validatedAt
                ? integer(row.validatedGapBundles!, plannedBundles)
                : plannedBundles - stockInBundles;
            const gapPcs = validatedAt
                ? integer(row.validatedGapPcs!, plannedPcs)
                : plannedPcs - stockInPcs;
            if (
                gapBundles !== plannedBundles - stockInBundles ||
                gapPcs !== plannedPcs - stockInPcs
            )
                throw inconsistentPlanning();
            return {
                id: row.id,
                laneCode: row.laneCode,
                plannedBundles,
                plannedPcs,
                stockInBundles,
                stockInPcs,
                gapBundles,
                gapPcs,
                reportStatus: expected,
                canValidate:
                    canValidate &&
                    !validatedAt &&
                    stockInBundles > 0 &&
                    stockInBundles < plannedBundles,
                returnedPcs: validatedAt
                    ? sources.reduce(
                          (total, source) => total + (source.returnedPcs ?? 0),
                          0,
                      )
                    : null,
                validation: validatedAt
                    ? {
                          note: row.stockInValidationNote!,
                          validatedAt,
                          validatedBy:
                              row.actorId && row.actorName !== null
                                  ? { id: row.actorId, fullName: row.actorName }
                                  : null,
                      }
                    : null,
                sources,
            };
        });
        const plannedPcs = positive(loaded.header.plannedPcs, 65535000),
            stockInPcs = integer(loaded.header.stockInPcs, plannedPcs);
        const total = (
            field:
                | "plannedBundles"
                | "plannedPcs"
                | "stockInBundles"
                | "stockInPcs",
        ) => lanes.reduce((sum, lane) => sum + lane[field], 0);
        if (
            total("plannedBundles") !== overview.plannedBundles ||
            total("plannedPcs") !== plannedPcs ||
            total("stockInBundles") !== overview.stockInBundles ||
            total("stockInPcs") !== stockInPcs ||
            lanes.filter((lane) => lane.reportStatus === "COMPLETED").length !==
                overview.completedLaneCount ||
            lanes.filter((lane) => lane.reportStatus === "NOT_COMPLETED")
                .length !== overview.notCompletedLaneCount
        )
            throw inconsistentPlanning();
        return {
            ...overview,
            plannedPcs,
            stockInPcs,
            gapPcs: plannedPcs - stockInPcs,
            lanes,
        };
    }
}
export const getProductionPlanReportUseCase =
    new GetProductionPlanReportUseCase();
