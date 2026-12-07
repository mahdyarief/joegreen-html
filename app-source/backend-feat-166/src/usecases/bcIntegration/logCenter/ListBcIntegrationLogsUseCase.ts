import { QueryTypes } from 'sequelize'
import { getStockMovementRetryActions, loadStockMovementRetryOutboxes, loadStockMovementRetryStates } from './StockMovementRetryActionsHelper'

import { validate } from '../../../helpers/ZodHelper'
import {
    BcIntegrationLogListQueryDto,
    BcIntegrationLogListQuerySchema,
} from '../../../schemas/BcIntegrationSchema'
import {
    BcIntegrationLogListItem,
    BcIntegrationRunRow,
    buildBcIntegrationLogWhere,
    mapBcIntegrationRunToListItem,
} from './BcIntegrationLogCenterHelpers'

type BcIntegrationLogCountRow = {
    count: number
}

export type ListBcIntegrationLogsResult = {
    count: number
    records: BcIntegrationLogListItem[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListBcIntegrationLogsUseCase {
    /**
     * Return paginated run-level rows for the admin Log Center.
     *
     * Production Entry actions use page-bounded source/outbox enrichment;
     * detail collections and upstream payloads remain exclusive to detail.
     */
    async execute(query: unknown): Promise<ListBcIntegrationLogsResult> {
        const dto = validate(BcIntegrationLogListQuerySchema, query) as BcIntegrationLogListQueryDto
        const { sequelize } = DB_PRIMARY
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize
        const where = buildBcIntegrationLogWhere(dto, 'r')

        const [rows, countRows]: [BcIntegrationRunRow[], BcIntegrationLogCountRow[]] = await Promise.all([
            sequelize.query<BcIntegrationRunRow>(
                `
                SELECT
                    r.id,
                    r.direction,
                    r.domain,
                    r.action,
                    r.triggerType,
                    r.status,
                    r.sourceType,
                    r.sourceId,
                    r.referenceType,
                    r.referenceId,
                    r.queueName,
                    r.queueJobId,
                    r.startedAt,
                    r.finishedAt,
                    r.totalCount,
                    r.successCount,
                    r.failedCount,
                    r.skippedCount,
                    r.retryable,
                    r.retryCount,
                    r.lastErrorCode,
                    r.lastErrorMessage,
                    r.context,
                    r.createdBy,
                    r.createdAt,
                    r.updatedAt
                FROM tb_bc_integration_runs r
                ${where.whereSql}
                ORDER BY r.id DESC
                LIMIT :limit OFFSET :offset
                `,
                {
                    replacements: {
                        ...where.replacements,
                        limit: pageSize,
                        offset,
                    },
                    type: QueryTypes.SELECT,
                }
            ),
            sequelize.query<BcIntegrationLogCountRow>(
                `
                SELECT COUNT(*) AS count
                FROM tb_bc_integration_runs r
                ${where.whereSql}
                `,
                {
                    replacements: where.replacements,
                    type: QueryTypes.SELECT,
                }
            ),
        ])

        const count = Number(countRows[0]?.count || 0)
        const states = await loadStockMovementRetryStates(rows)
        const outboxes = await loadStockMovementRetryOutboxes(rows)

        return {
            count,
            records: rows.map((row) => ({
                ...mapBcIntegrationRunToListItem(row),
                actions: getStockMovementRetryActions(row, states, outboxes.get(String(Number(row.sourceId))) ?? null),
            })),
            page: dto.page,
            pageSize,
            pageNum: Math.ceil(count / pageSize),
        }
    }
}

export const listBcIntegrationLogsUseCase = new ListBcIntegrationLogsUseCase()
