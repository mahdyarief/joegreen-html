import { validateAllOrThrow } from "../../helpers/ZodHelper";
import {
    PlanningCandidatesQuerySchema,
    PlanningCandidatesQueryDto,
} from "../../schemas/ProductionPlanningSchema";
import type {
    PlanningPage,
    PlanningSalesOrderCandidate,
} from "../../types/ProductionPlanningContracts";
import {
    requirePlanningInternalActor,
    PlanningReadActor,
} from "./PlanningReadAccess";
import { checkedInteger } from "./PlanningArithmetic";
import {
    monitorReadOptions,
    monitorHeaderColumns,
    monitorLabelJoins,
    monitorAggregateColumns,
    monitorRecord,
    MonitorHeaderRow,
    MonitorSummaryRow,
} from "./PlanningMonitorRead";

/** Shared count/page predicate; date operators are fixed SQL selected by the validated mode. */
export function candidatePredicate(dto: PlanningCandidatesQueryDto) {
    const operator = dto.selectionMode === "NORMAL" ? "<=" : ">";
    const sql =
        `WHERE o.status = 'order_confirmed'
        AND o.deliveryStartDate ${operator} :productionDueDate
        AND EXISTS (SELECT 1 FROM tb_order_item oi WHERE oi.OrderId = o.id
            AND oi.category = 'PANEL' AND oi.quantity > oi.qtyProductionPlanned)` +
        (dto.search
            ? " AND (o.orderCode LIKE :search OR o.customerPoNumber LIKE :search)"
            : "");
    return {
        sql,
        replacements: {
            productionDueDate: dto.productionDueDate,
            limit: dto.pageSize,
            offset: (dto.page - 1) * dto.pageSize,
            ...(dto.search ? { search: `%${dto.search}%` } : {}),
        },
    };
}
type CandidateRow = MonitorHeaderRow & {
    deliveryStartDate: string;
    deliveryEndDate: string;
    registrationNumber: string | null;
};

export class ListPlanningSalesOrderCandidatesUseCase {
    /** Three ordinary primary reads, aggregating only visible SO IDs; no quantity reservation. */
    async execute(
        query: unknown,
        actor?: PlanningReadActor,
    ): Promise<PlanningPage<PlanningSalesOrderCandidate>> {
        const dto = validateAllOrThrow(PlanningCandidatesQuerySchema, query);
        requirePlanningInternalActor(actor);
        const filter = candidatePredicate(dto);
        const options = {
            ...monitorReadOptions,
            replacements: filter.replacements,
        };
        const counts = await DB_PRIMARY.sequelize.query<{
            count: number | string;
        }>(`SELECT COUNT(*) AS count FROM tb_order o ${filter.sql}`, options);
        const rows: CandidateRow[] =
            await DB_PRIMARY.sequelize.query<CandidateRow>(
                `SELECT ${monitorHeaderColumns}, c.registrationNumber,
                DATE_FORMAT(o.deliveryStartDate, '%Y-%m-%d') AS deliveryStartDate,
                DATE_FORMAT(o.deliveryEndDate, '%Y-%m-%d') AS deliveryEndDate
             FROM tb_order o ${monitorLabelJoins} ${filter.sql}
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
        const byOrder = new Map(summaries.map((s) => [Number(s.OrderId), s]));
        const records: PlanningSalesOrderCandidate[] = rows.flatMap((row) => {
            const summary = byOrder.get(Number(row.id));
            if (!summary) return [];
            const { planningStatus, ...record } = monitorRecord(row, summary);
            // Another Process can exhaust an SO between the page read and aggregation.
            if (planningStatus === "FULL") return [];
            return [
                {
                    ...record,
                    deliveryStartDate: row.deliveryStartDate,
                    deliveryEndDate: row.deliveryEndDate,
                    Project: record.Project
                        ? {
                              ...record.Project,
                              Customer:
                                  record.Project.Customer &&
                                  row.registrationNumber !== null
                                      ? {
                                            ...record.Project.Customer,
                                            registrationNumber:
                                                row.registrationNumber,
                                        }
                                      : null,
                          }
                        : null,
                },
            ];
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
export const listPlanningSalesOrderCandidatesUseCase =
    new ListPlanningSalesOrderCandidatesUseCase();
