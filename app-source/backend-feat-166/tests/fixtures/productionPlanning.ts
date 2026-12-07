import { v7 as uuidv7 } from "uuid";
import { generateItemCode } from "../../src/helpers/ItemHelper";
import type { Request, Response } from "express";
import requirePermission from "../../src/middlewares/RequirePermissionMiddleware";
import type { PlanningReadActor } from "../../src/usecases/productionPlanning/PlanningReadAccess";

/** Exercise the real endpoint permission boundary before invoking a usecase directly. */
export async function withPlanningPermission<T>(
    code: string,
    actor: PlanningReadActor | undefined,
    operation: () => Promise<T>,
): Promise<T> {
    await new Promise<void>((resolve, reject) => {
        requirePermission(code)(
            {} as Request,
            { locals: { userActive: actor } } as Response,
            (error?: unknown) => (error ? reject(error) : resolve()),
        );
    });
    return operation();
}

/** Header-only read fixture; does not simulate a writer, reserve SO PCS, or issue operational bundles. */
export async function createPlanningReadHeader(
    YardConfigurationId: string,
    CreatedByAccountId: string,
    overrides: {
        status?: "DRAFT" | "PROCESSED";
        yardCodeSnapshot?: string;
    } = {},
) {
    const status = overrides.status ?? "DRAFT";
    return DB_PRIMARY.ProductionPlanning.create({
        id: uuidv7(),
        code: "PP-" + uuidv7().replace(/-/g, "").slice(-16),
        status,
        productionDueDate: "2026-11-25",
        YardConfigurationId,
        yardCodeSnapshot: overrides.yardCodeSnapshot ?? "M1",
        sourceCategory: "WITHOUT_SALES_ORDER",
        salesOrderCount: 0,
        laneCount: 1,
        totalPcs: 8,
        totalBundles: 2,
        totalLengthMm: 18000,
        concreteVolumeM3: "0.456000",
        volumeState: "COMPLETE",
        version: 1,
        CreatedByAccountId,
        ProcessedByAccountId:
            status === "PROCESSED" ? CreatedByAccountId : null,
        processedAt: status === "PROCESSED" ? new Date() : null,
        processIdempotencyKey: status === "PROCESSED" ? uuidv7() : null,
        processRequestHash: status === "PROCESSED" ? "a".repeat(64) : null,
        updatedAt: null,
    });
}

/** Complete saved graph for reader tests; deliberately bypasses the writer and operational stock/BC effects. */
export async function createPlanningReadGraph(
    yardId: string,
    actorId: string,
    productId: string,
    resourceId: string,
    status: "DRAFT" | "PROCESSED" = "DRAFT",
) {
    const product = await DB_PRIMARY.ProductMaster.findByPk(productId);
    if (!product) throw new Error("Missing reader fixture product");
    const header = await createPlanningReadHeader(yardId, actorId, { status });
    const source = await DB_PRIMARY.ProductionPlanningSource.create({
        id: uuidv7(),
        ProductionPlanningId: header.id,
        sourceType: "WITHOUT_SO",
        OrderId: null,
        OrderItemId: null,
        ProductMasterId: productId,
        productCodeSnapshot: product.code,
        itemCodeSnapshot: generateItemCode(product, 2250),
        productNameSnapshot: product.name,
        lengthMm: 2250,
        plannedQty: 8,
        thicknessMm: 100,
        diameterMm: 64,
        minPcsPerBundle: 4,
        maxPcsPerBundle: 6,
        widthMm: 760,
        dryWeightPerM2: "79.00",
        densityUsedKgPerM3: 2370,
        isDensityEstimated: false,
        concreteVolumeM3: "0.456000",
        updatedAt: null,
    });
    const lane = await DB_PRIMARY.ProductionPlanningLane.create({
        id: uuidv7(),
        ProductionPlanningId: header.id,
        BcResourceId: resourceId,
        laneCodeSnapshot: "SAVED-LANE",
        capacityMm: 100000,
        plannedBundles: 2,
        plannedPcs: 8,
        reportStatus: status === "PROCESSED" ? "ON_CHECKING" : null,
        updatedAt: null,
    });
    const po = await DB_PRIMARY.ProductionPlanningPo.create({
        id: uuidv7(),
        ProductionPlanningId: header.id,
        ProductionPlanningLaneId: lane.id,
        poType: "REGULAR",
        bcProdOrderNo: null,
        bcProductionOrderCreateStatus: null,
        updatedAt: null,
    });
    const line = await DB_PRIMARY.ProductionPlanningPoLine.create({
        id: uuidv7(),
        ProductionPlanningPoId: po.id,
        ProductionPlanningSourceId: source.id,
        ProductionPlanningLaneId: lane.id,
        allocatedQty: 8,
        plannedBundles: 2,
        updatedAt: null,
    });
    const bundles = await DB_PRIMARY.ProductionPlanningBundle.bulkCreate(
        [1, 2].map((index) => ({
            id: uuidv7(),
            ProductionPlanningPoLineId: line.id,
            bundleCode:
                status === "PROCESSED"
                    ? "P-" +
                      source.itemCodeSnapshot +
                      "-" +
                      String(index).padStart(4, "0")
                    : null,
            piecesCount: 4,
            status: status === "PROCESSED" ? ("QR_GENERATED" as const) : null,
            stockInGapAt: null,
            updatedAt: null,
        })),
    );
    return { header, source, lane, po, line, bundles };
}

/** Remove only owned graphs, child-first, retaining shared masters and RBAC. */
export async function removePlanningReadGraphs(ids: string[]) {
    if (!ids.length) return;
    const pos = await DB_PRIMARY.ProductionPlanningPo.findAll({
        where: { ProductionPlanningId: ids },
        attributes: ["id"],
    });
    const poIds = pos.map((p) => p.id);
    if (poIds.length) {
        const lines = await DB_PRIMARY.ProductionPlanningPoLine.findAll({
            where: { ProductionPlanningPoId: poIds },
            attributes: ["id"],
        });
        if (lines.length)
            await DB_PRIMARY.ProductionPlanningBundle.destroy({
                where: { ProductionPlanningPoLineId: lines.map((l) => l.id) },
            });
        await DB_PRIMARY.ProductionPlanningPoLine.destroy({
            where: { ProductionPlanningPoId: poIds },
        });
        await DB_PRIMARY.ProductionPlanningPo.destroy({ where: { id: poIds } });
    }
    await DB_PRIMARY.ProductionPlanningSource.destroy({
        where: { ProductionPlanningId: ids },
    });
    await DB_PRIMARY.ProductionPlanningLane.destroy({
        where: { ProductionPlanningId: ids },
    });
    await DB_PRIMARY.ProductionPlanning.destroy({ where: { id: ids } });
}
