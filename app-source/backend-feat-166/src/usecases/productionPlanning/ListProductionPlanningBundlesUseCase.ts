import { validateAllOrThrow } from "../../helpers/ZodHelper";
import {
    PlanningParamsSchema,
    PlanningBundlesQuerySchema,
} from "../../schemas/ProductionPlanningSchema";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import type {
    PlanningBundle,
    PlanningBundlePage,
} from "../../types/ProductionPlanningContracts";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "./PlanningReadAccess";
import {
    integer,
    positive,
    planningChanged,
    verifyPlanningVersion,
    readOptions,
    inconsistentPlanning,
    utc,
} from "./PlanningSavedRead";
import { notFound } from "../../helpers/ErrorHelper";
import { PLANNING_INVENTORY } from "../../constants/InventoryMovementConstants";

export class ListProductionPlanningBundlesUseCase {
    /**
     * Page minimal bundle rows for the requested Detail revision.
     * Unfiltered count uses the atomic header summary; filters add one scoped COUNT.
     * A final revision check prevents returning children from a concurrent Draft rewrite.
     */
    async execute(
        params: unknown,
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<PlanningBundlePage> {
        const { id } = validateAllOrThrow(PlanningParamsSchema, params);
        const dto = validateAllOrThrow(PlanningBundlesQuerySchema, query);
        requirePlanningInternalActor(actor);
        const headers = await DB_PRIMARY.sequelize.query<{
            version: number;
            status: string;
            totalBundles: number;
        }>(
            "SELECT version, status, totalBundles FROM tb_production_planning WHERE id = :id LIMIT 1",
            { ...readOptions, replacements: { id } },
        );
        const header = headers[0];
        if (!header) throw notFound();
        if (integer(header.version) !== dto.version) throw planningChanged();
        const filtered = !!dto.search || !!dto.sourceType;
        const from = `FROM tb_production_planning_po po
            JOIN tb_production_planning_po_line pl ON pl.ProductionPlanningPoId = po.id
            JOIN tb_production_planning_bundle b ON b.ProductionPlanningPoLineId = pl.id
            ${filtered ? "JOIN tb_production_planning_source s ON s.id = pl.ProductionPlanningSourceId AND s.ProductionPlanningId = po.ProductionPlanningId" : ""}
            ${dto.search ? "LEFT JOIN tb_order o ON s.sourceType = 'SO' AND o.id = s.OrderId" : ""}
            WHERE po.ProductionPlanningId = :id
            ${dto.sourceType ? "AND s.sourceType = :sourceType" : ""}
            ${dto.search ? "AND (b.bundleCode LIKE :search OR s.itemCodeSnapshot LIKE :search OR o.orderCode LIKE :search OR po.bcProdOrderNo LIKE :search)" : ""}`;
        const replacements = {
            id,
            search: dto.search ? "%" + dto.search + "%" : null,
            sourceType: dto.sourceType ?? null,
            limit: dto.pageSize,
            offset: (dto.page - 1) * dto.pageSize,
        };
        const [rows, counts]: [
            Array<
                Omit<PlanningBundle, "stockInGapAt"> & {
                    stockInGapAt: Date | string | null;
                }
            >,
            Array<{ count: number | string }> | null,
        ] = await Promise.all([
            DB_PRIMARY.sequelize.query<
                Omit<PlanningBundle, "stockInGapAt"> & {
                    stockInGapAt: Date | string | null;
                }
            >(
                `SELECT b.id, b.ProductionPlanningPoLineId, b.bundleCode, b.piecesCount, b.status, b.stockInGapAt ${from}
                 ORDER BY b.bundleCode ASC, b.id ASC LIMIT :limit OFFSET :offset`,
                { ...readOptions, replacements },
            ),
            filtered
                ? DB_PRIMARY.sequelize.query<{ count: number | string }>(
                      "SELECT COUNT(*) AS count " + from,
                      { ...readOptions, replacements },
                  )
                : Promise.resolve(null),
        ]);
        await verifyPlanningVersion(id, header);
        integer(header.totalBundles, P.MAX_BUNDLES);
        const count = integer(
            counts ? (counts[0]?.count ?? 0) : header.totalBundles,
            P.MAX_BUNDLES,
        );
        if (
            rows.length !==
            Math.min(dto.pageSize, Math.max(0, count - replacements.offset))
        )
            throw inconsistentPlanning();
        const records = rows.map((row) => {
            if (header.status === P.STATUS.PROCESSED && !row.bundleCode)
                throw inconsistentPlanning();
            if (
                header.status === P.STATUS.DRAFT
                    ? row.status !== null || row.stockInGapAt !== null
                    : !Object.values(PLANNING_INVENTORY.BUNDLE_STATUS).some(
                          (status) => status === row.status,
                      ) ||
                      (row.stockInGapAt !== null && row.status !== "INVALID")
            )
                throw inconsistentPlanning();
            return {
                id: row.id,
                ProductionPlanningPoLineId: row.ProductionPlanningPoLineId,
                bundleCode: row.bundleCode,
                status: row.status,
                stockInGapAt: utc(row.stockInGapAt),
                piecesCount: positive(row.piecesCount, P.MAX_PCS_PER_BUNDLE),
            };
        });
        return {
            count,
            records,
            page: dto.page,
            pageSize: dto.pageSize,
            pageNum: Math.ceil(count / dto.pageSize),
            version: dto.version,
        };
    }
}
export const listProductionPlanningBundlesUseCase =
    new ListProductionPlanningBundlesUseCase();
