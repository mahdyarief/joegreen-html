import { QueryTypes } from "sequelize";
import { validateAllOrThrow } from "../../helpers/ZodHelper";
import {
    ListProductionPlanReportsQuerySchema,
    ProductionPlanReportSummaryQuerySchema,
} from "../../schemas/PlanningInventorySchema";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "../productionPlanning/PlanningReadAccess";
import {
    integer,
    inconsistentPlanning,
} from "../productionPlanning/PlanningSavedRead";
import {
    DbNumber,
    ReportHeaderRow,
    headerColumns,
    reportPredicate,
    reportProgress,
    mapReportHeader,
} from "./ProductionPlanReportRead";
import type {
    ProductionPlanReportPage,
    ProductionPlanReportSummary,
} from "../../types/PlanningInventoryContracts";

export class ListProductionPlanReportsUseCase {
    async execute(
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<ProductionPlanReportPage> {
        const dto = validateAllOrThrow(
            ListProductionPlanReportsQuerySchema,
            query,
        );
        requirePlanningInternalActor(actor);
        const replacements = {
            dueDateFrom: dto.dueDateFrom,
            dueDateTo: dto.dueDateTo,
        };
        const [rows, counts] = await Promise.all([
            DB_PRIMARY.sequelize.query<ReportHeaderRow>(
                `SELECT ${headerColumns} FROM tb_production_planning p WHERE ${reportPredicate}
                 ORDER BY p.productionDueDate DESC, p.id DESC LIMIT :limit OFFSET :offset`,
                {
                    replacements: {
                        ...replacements,
                        limit: dto.pageSize,
                        offset: (dto.page - 1) * dto.pageSize,
                    },
                    type: QueryTypes.SELECT,
                    useMaster: true,
                },
            ),
            DB_PRIMARY.sequelize.query<{ count: DbNumber }>(
                `SELECT COUNT(*) AS count FROM tb_production_planning p WHERE ${reportPredicate}`,
                { replacements, type: QueryTypes.SELECT, useMaster: true },
            ),
        ]);
        if (rows.length > dto.pageSize || counts.length !== 1)
            throw inconsistentPlanning();
        const count = integer(counts[0].count);
        return {
            count,
            records: rows.map(mapReportHeader),
            page: dto.page,
            pageSize: dto.pageSize,
            pageNum: Math.ceil(count / dto.pageSize),
        };
    }
}
export class GetProductionPlanReportSummaryUseCase {
    async execute(
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<ProductionPlanReportSummary> {
        const dto = validateAllOrThrow(
            ProductionPlanReportSummaryQuerySchema,
            query,
        );
        requirePlanningInternalActor(actor);
        const rows = await DB_PRIMARY.sequelize.query<{
            plannedBundles: DbNumber;
            stockInBundles: DbNumber;
        }>(
            `SELECT COALESCE(SUM(p.totalBundles), 0) AS plannedBundles, COALESCE(SUM(p.stockInBundles), 0) AS stockInBundles
             FROM tb_production_planning p WHERE ${reportPredicate}`,
            {
                replacements: {
                    dueDateFrom: dto.dueDateFrom,
                    dueDateTo: dto.dueDateTo,
                },
                type: QueryTypes.SELECT,
                useMaster: true,
            },
        );
        if (rows.length !== 1) throw inconsistentPlanning();
        return reportProgress(rows[0].plannedBundles, rows[0].stockInBundles);
    }
}
export const listProductionPlanReportsUseCase =
    new ListProductionPlanReportsUseCase();
export const getProductionPlanReportSummaryUseCase =
    new GetProductionPlanReportSummaryUseCase();
