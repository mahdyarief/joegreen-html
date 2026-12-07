import { QueryTypes } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { notFound } from "../../helpers/ErrorHelper";
import {
    PlanningInventoryLookupQuerySchema,
    PlanningInventoryLookupQueryDto,
} from "../../schemas/PlanningInventorySchema";
import { PLANNING_INVENTORY as I } from "../../constants/InventoryMovementConstants";
import type { PlanningInventoryLookup } from "../../types/PlanningInventoryContracts";
import {
    positive,
    inconsistentPlanning,
} from "../productionPlanning/PlanningSavedRead";
import logger from "../../telemetry/logger";

interface LookupRow {
    id: string;
    bundleCode: string;
    piecesCount: number | string;
    status: string | null;
    lineId: string | null;
    poId: string | null;
    sourceId: string | null;
    itemId: string | null;
    itemCode: string | null;
    lengthMm: number | string | null;
    productMasterId: string | null;
    productCode: string | null;
    productName: string | null;
    category: "PANEL" | "ACCESSORY" | null;
    displaySpecification: string | null;
    unitOfMeasure: string | null;
    planningId: string | null;
    planningCode: string | null;
    planningStatus: string | null;
    laneId: string | null;
    laneCode: string | null;
    bcProdOrderNo: string | null;
}

export class LookupPlanningInventoryBundleUseCase {
    /** One primary parent-only projection; no current-master eligibility or GET repair. */
    async execute(query: unknown): Promise<PlanningInventoryLookup> {
        let dto: PlanningInventoryLookupQueryDto;
        try {
            dto = validateAllOrThrow(PlanningInventoryLookupQuerySchema, query);
        } catch (error) {
            const failure = error as TApiError;
            if (failure.isApiError && failure.num === 422)
                throw { ...failure, num: 400 };
            throw error;
        }
        const [row] = await DB_PRIMARY.sequelize.query<LookupRow>(
            `SELECT b.id, b.bundleCode, b.piecesCount, b.status,
                pl.id AS lineId, po.id AS poId, s.id AS sourceId,
                s.ItemId AS itemId, s.itemCodeSnapshot AS itemCode, s.lengthMm,
                s.ProductMasterId AS productMasterId, s.productCodeSnapshot AS productCode,
                s.productNameSnapshot AS productName, pm.category, pm.displaySpecification, pm.unitOfMeasure,
                p.id AS planningId, p.code AS planningCode, p.status AS planningStatus,
                lane.id AS laneId, lane.laneCodeSnapshot AS laneCode, po.bcProdOrderNo
             FROM tb_production_planning_bundle b
             LEFT JOIN tb_production_planning_po_line pl ON pl.id = b.ProductionPlanningPoLineId
             LEFT JOIN tb_production_planning_po po ON po.id = pl.ProductionPlanningPoId
             LEFT JOIN tb_production_planning p ON p.id = po.ProductionPlanningId
             LEFT JOIN tb_production_planning_source s ON s.id = pl.ProductionPlanningSourceId AND s.ProductionPlanningId = p.id
             LEFT JOIN tb_production_planning_lane lane ON lane.id = pl.ProductionPlanningLaneId AND lane.ProductionPlanningId = p.id
                AND ((s.sourceType IN ('SO', 'WITHOUT_SO') AND po.poType = 'REGULAR' AND po.ProductionPlanningLaneId = lane.id)
                    OR (s.sourceType = 'EXTRA' AND po.poType = 'EXTRA' AND po.ProductionPlanningLaneId IS NULL))
             LEFT JOIN tb_product_master pm ON pm.id = s.ProductMasterId
             WHERE b.bundleCode = :code LIMIT 1`,
            {
                replacements: { code: dto.code },
                type: QueryTypes.SELECT,
                useMaster: true,
            },
        );
        if (!row || row.planningStatus === "DRAFT") throw notFound();
        try {
            if (
                !row.lineId ||
                !row.poId ||
                !row.sourceId ||
                !row.itemId ||
                !row.itemCode?.trim() ||
                !row.productMasterId ||
                !row.productCode?.trim() ||
                !row.productName?.trim() ||
                !row.planningId ||
                !row.planningCode ||
                !row.laneId ||
                !row.laneCode ||
                row.planningStatus !== "PROCESSED" ||
                !row.status ||
                !Object.values(I.BUNDLE_STATUS).some(
                    (status) => status === row.status,
                )
            )
                throw inconsistentPlanning();
            const status = row.status as PlanningInventoryLookup["status"];
            return {
                id: row.id,
                bundleCode: row.bundleCode,
                piecesCount: positive(row.piecesCount, 65535),
                status,
                bcProdOrderNo: row.bcProdOrderNo,
                Item: {
                    id: row.itemId,
                    itemCode: row.itemCode,
                    lengthMm: positive(row.lengthMm!, 65535),
                },
                ProductMaster: {
                    id: row.productMasterId,
                    code: row.productCode,
                    name: row.productName,
                    category: row.category,
                    displaySpecification: row.displaySpecification,
                    unitOfMeasure: row.unitOfMeasure,
                },
                ProductionPlanning: {
                    id: row.planningId,
                    code: row.planningCode,
                    status: "PROCESSED",
                },
                Lane: { id: row.laneId, laneCode: row.laneCode },
            };
        } catch (error) {
            logger.error("Invalid persisted Planning Bundle lookup graph", {
                context: "Planning.Inventory.Lookup.InvalidGraph",
                bundleId: row.id,
            });
            throw error;
        }
    }
}
export const lookupPlanningInventoryBundleUseCase =
    new LookupPlanningInventoryBundleUseCase();
