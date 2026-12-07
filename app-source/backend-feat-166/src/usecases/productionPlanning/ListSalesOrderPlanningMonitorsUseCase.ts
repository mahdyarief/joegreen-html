import { validateAllOrThrow } from "../../helpers/ZodHelper";
import { ListPlanningMonitorQuerySchema } from "../../schemas/ProductionPlanningSchema";
import type {
    PlanningMonitorRecord,
    PlanningPage,
} from "../../types/ProductionPlanningContracts";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "./PlanningReadAccess";
import { checkedInteger } from "./PlanningArithmetic";
import {
    monitorReadOptions,
    monitorListPredicate,
    monitorHeaderColumns,
    monitorLabelJoins,
    monitorAggregateColumns,
    monitorRecord,
    MonitorHeaderRow,
    MonitorSummaryRow,
} from "./PlanningMonitorRead";

export class ListSalesOrderPlanningMonitorsUseCase {
    /**
     * Read eligible SOs and aggregate PANEL counters only for the visible page.
     * Count, page and summary are independent live reads; concurrent Process may
     * change displayed status after filtering without requiring a read transaction.
     */
    async execute(
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<PlanningPage<PlanningMonitorRecord>> {
        const dto = validateAllOrThrow(ListPlanningMonitorQuerySchema, query);
        requirePlanningInternalActor(actor);
        const filter = monitorListPredicate(dto),
            options = {
                ...monitorReadOptions,
                replacements: filter.replacements,
            };
        // Independent live primary reads; a later aggregate may reflect a newer Process than the page filter.
        const counts = await DB_PRIMARY.sequelize.query<{
            count: string | number;
        }>(
            `SELECT COUNT(*) AS count FROM tb_order o ${filter.countJoins} ${filter.sql}`,
            options,
        );
        const rows: MonitorHeaderRow[] =
            await DB_PRIMARY.sequelize.query<MonitorHeaderRow>(
                `SELECT ${monitorHeaderColumns} FROM tb_order o ${monitorLabelJoins} ${filter.sql}
             ORDER BY o.createdAt DESC, o.id DESC LIMIT :limit OFFSET :offset`,
                options,
            );
        const summaries: MonitorSummaryRow[] = rows.length
            ? await DB_PRIMARY.sequelize.query<MonitorSummaryRow>(
                  `SELECT oi.OrderId, ${monitorAggregateColumns} FROM tb_order_item oi
             WHERE oi.OrderId IN (:ids) AND oi.category = 'PANEL' GROUP BY oi.OrderId`,
                  {
                      ...monitorReadOptions,
                      replacements: {
                          ids: rows.map((r) => checkedInteger(Number(r.id))),
                      },
                  },
              )
            : [];
        const byOrder = new Map(
            summaries.map((s) => [checkedInteger(Number(s.OrderId)), s]),
        );
        // A concurrently removed last PANEL line may remove a page row between these ordinary reads.
        const records = rows.flatMap((r) => {
            const summary = byOrder.get(checkedInteger(Number(r.id)));
            return summary ? [monitorRecord(r, summary)] : [];
        });
        const count = checkedInteger(Number(counts[0]?.count ?? 0));
        return {
            count,
            records,
            page: dto.page,
            pageSize: dto.pageSize,
            pageNum: Math.ceil(count / dto.pageSize),
        };
    }
}
export const listSalesOrderPlanningMonitorsUseCase =
    new ListSalesOrderPlanningMonitorsUseCase();
