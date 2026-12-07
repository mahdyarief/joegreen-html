import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { notFound } from "../../helpers/ErrorHelper";
import {
    MonitorParamsSchema,
    PlanningEmptyQuerySchema,
} from "../../schemas/ProductionPlanningSchema";
import type { PlanningMonitorOverview } from "../../types/ProductionPlanningContracts";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "./PlanningReadAccess";
import {
    monitorReadOptions,
    monitorEligibility,
    monitorHeaderColumns,
    monitorLabelJoins,
    monitorAggregateColumns,
    monitorRecord,
    MonitorHeaderRow,
    MonitorSummaryRow,
} from "./PlanningMonitorRead";

export class GetSalesOrderPlanningMonitorUseCase {
    /** Read one eligible SO and its whole-SO PANEL summary through two ordinary primary reads. */
    async execute(
        params: unknown,
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<PlanningMonitorOverview> {
        const { id } = validateAllOrThrow(MonitorParamsSchema, params);
        validateAllOrThrow(PlanningEmptyQuerySchema, query);
        requirePlanningInternalActor(actor);
        const options = { ...monitorReadOptions, replacements: { id } };
        const headers = await DB_PRIMARY.sequelize.query<
            MonitorHeaderRow & { status: PlanningMonitorOverview["status"] }
        >(
            `SELECT ${monitorHeaderColumns}, o.status FROM tb_order o ${monitorLabelJoins}
             WHERE o.id = :id AND ${monitorEligibility} LIMIT 1`,
            options,
        );
        if (!headers[0]) throw notFound();
        const summaries = await DB_PRIMARY.sequelize.query<MonitorSummaryRow>(
            `SELECT ${monitorAggregateColumns} FROM tb_order_item oi WHERE oi.OrderId = :id AND oi.category = 'PANEL'`,
            options,
        );
        if (!summaries[0] || Number(summaries[0].panelLineCount) === 0)
            throw notFound();
        return {
            ...monitorRecord(headers[0], summaries[0]),
            status: headers[0].status,
        };
    }
}
export const getSalesOrderPlanningMonitorUseCase =
    new GetSalesOrderPlanningMonitorUseCase();
