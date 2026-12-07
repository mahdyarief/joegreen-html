import { QueryTypes } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { internalError } from "../../helpers/ErrorHelper";
import { ListProductionPlanningsQuerySchema } from "../../schemas/ProductionPlanningSchema";
import type { ListProductionPlanningsQueryDto } from "../../schemas/ProductionPlanningSchema";
import type {
    PlanningListRecord,
    PlanningPage,
} from "../../types/ProductionPlanningContracts";
import { PRODUCTION_PLANNING as P } from "../../constants/ProductionPlanningConstants";
import { checkedInteger } from "./PlanningArithmetic";
import {
    planningActionPermissions,
    PlanningReadActor,
} from "./PlanningReadAccess";

/** Shared predicates are applied before pagination to both queries; collections never fan out headers. */
export function planningListPredicate(dto: ListProductionPlanningsQueryDto) {
    const predicates: string[] = [];
    const replacements: Record<string, string | number> = {
        limit: dto.pageSize,
        offset: (dto.page - 1) * dto.pageSize,
    };
    if (dto.status) {
        predicates.push("p.status = :status");
        replacements.status = dto.status;
    }
    if (dto.sourceCategory) {
        predicates.push("p.sourceCategory = :sourceCategory");
        replacements.sourceCategory = dto.sourceCategory;
    }
    if (dto.YardConfigurationId) {
        predicates.push("p.YardConfigurationId = :yardId");
        replacements.yardId = dto.YardConfigurationId;
    }
    if (dto.search) {
        predicates.push(`(p.code LIKE :search OR EXISTS (
            SELECT 1 FROM tb_production_planning_source s JOIN tb_order o ON o.id = s.OrderId
            WHERE s.ProductionPlanningId = p.id AND s.sourceType = 'SO' AND o.orderCode LIKE :search))`);
        replacements.search = "%" + dto.search + "%";
    }
    if (dto.itemCode) {
        predicates.push(`EXISTS (SELECT 1 FROM tb_production_planning_source s
            WHERE s.ProductionPlanningId = p.id AND s.itemCodeSnapshot LIKE :itemCode)`);
        replacements.itemCode = "%" + dto.itemCode + "%";
    }
    return {
        sql: predicates.length ? "WHERE " + predicates.join(" AND ") : "",
        replacements,
    };
}

type HeaderRow = Omit<
    PlanningListRecord,
    "CreatedByAccount" | "permissions" | "totalPcs"
> & {
    totalPcs: string | number;
    creatorId: string | null;
    creatorName: string | null;
};

export class ListProductionPlanningsUseCase {
    /** Read live count/page summaries without collection fanout or per-record SQL. */
    async execute(
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<PlanningPage<PlanningListRecord>> {
        const dto = validateAllOrThrow(
            ListProductionPlanningsQuerySchema,
            query,
        );
        const access = await planningActionPermissions(actor);
        const filter = planningListPredicate(dto);
        // These are ordinary live reads; count/page may differ briefly during concurrent writes.
        const [counts, rows]: [Array<{ count: string | number }>, HeaderRow[]] =
            await Promise.all([
                DB_PRIMARY.sequelize.query<{ count: string | number }>(
                    "SELECT COUNT(*) AS count FROM tb_production_planning p " +
                        filter.sql,
                    {
                        type: QueryTypes.SELECT,
                        useMaster: true,
                        replacements: filter.replacements,
                    },
                ),
                DB_PRIMARY.sequelize.query<HeaderRow>(
                    `SELECT p.id, p.code, p.status, p.version,
                    DATE_FORMAT(p.productionDueDate, '%Y-%m-%d') AS productionDueDate,
                    p.sourceCategory, p.salesOrderCount, p.yardCodeSnapshot AS yardCode, p.laneCount,
                    p.totalPcs, p.totalBundles, p.stockInBundles, p.concreteVolumeM3, p.volumeState,
                    a.id AS creatorId, a.fullName AS creatorName
                 FROM tb_production_planning p
                 LEFT JOIN tb_account a ON a.id = p.CreatedByAccountId AND a.deletedAt IS NULL
                 ${filter.sql}
                 ORDER BY p.createdAt DESC, p.id DESC LIMIT :limit OFFSET :offset`,
                    {
                        type: QueryTypes.SELECT,
                        useMaster: true,
                        replacements: filter.replacements,
                    },
                ),
            ]);
        const count = checkedInteger(Number(counts[0]?.count ?? 0));
        const records = rows.map((row): PlanningListRecord => {
            if (
                row.concreteVolumeM3 !== null &&
                !/^\d{1,10}\.\d{6}$/.test(row.concreteVolumeM3)
            )
                throw internalError("PlanningDataInconsistent");
            const draft = row.status === P.STATUS.DRAFT;
            return {
                id: row.id,
                code: row.code,
                status: row.status,
                version: checkedInteger(Number(row.version), 4294967295),
                productionDueDate: row.productionDueDate,
                sourceCategory: row.sourceCategory,
                salesOrderCount: checkedInteger(
                    Number(row.salesOrderCount),
                    P.MAX_SOURCES,
                ),
                yardCode: row.yardCode,
                laneCount: checkedInteger(Number(row.laneCount), P.MAX_LANES),
                totalPcs: checkedInteger(
                    Number(row.totalPcs),
                    P.MAX_BUNDLES * P.MAX_PCS_PER_BUNDLE,
                ),
                totalBundles: checkedInteger(
                    Number(row.totalBundles),
                    P.MAX_BUNDLES,
                ),
                stockInBundles: checkedInteger(
                    Number(row.stockInBundles),
                    Number(row.totalBundles),
                ),
                concreteVolumeM3: row.concreteVolumeM3,
                volumeState: row.volumeState,
                CreatedByAccount:
                    row.creatorId !== null && row.creatorName !== null
                        ? { id: row.creatorId, fullName: row.creatorName }
                        : null,
                permissions: {
                    canEdit: draft && access.canUpdate,
                    canDelete: draft && access.canDelete,
                },
            };
        });
        return {
            count,
            records,
            page: dto.page,
            pageSize: dto.pageSize,
            pageNum: Math.ceil(count / dto.pageSize),
        };
    }
}
export const listProductionPlanningsUseCase =
    new ListProductionPlanningsUseCase();
