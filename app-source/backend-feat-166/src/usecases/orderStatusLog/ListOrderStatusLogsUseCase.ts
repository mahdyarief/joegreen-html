/**
 * ListOrderStatusLogsUseCase - List status logs for an order
 *
 * Returns order timeline rows without joins. Response rows include both the
 * compact numeric eventTypeCode and backend-computed display fields:
 * eventType and statusLabel.
 */
import { validate } from '../../helpers/ZodHelper'
import { ListOrderStatusLogsQuerySchema, OrderIdSchema } from '../../schemas/OrderSchema'
import {
    getOrderLogEventName,
    getOrderLogStatusLabel,
} from './helpers/OrderStatusLogHelper'

interface ExecuteParams {
    orderId: unknown
    query: unknown
}

interface ListOrderStatusLogsResult {
    count: number
    records: any[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListOrderStatusLogsUseCase {
    /** Paginate the timeline with stable ID ordering when bulk-created events share a timestamp. */
    async execute(params: ExecuteParams): Promise<ListOrderStatusLogsResult> {
        const { orderId, query } = params

        // 1. Validate inputs
        const { orderId: id } = validate(OrderIdSchema, { orderId })
        const dto = validate(ListOrderStatusLogsQuerySchema, query)

        const { OrderStatusLog } = DB_PRIMARY

        // 2. Query with pagination and sorting
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const [logs, count] = await Promise.all([
            OrderStatusLog.findAll({
                where: { OrderId: id },
                // Bulk transitions can share a timestamp; ID preserves their insertion order.
                order: dto.sortBy === 'createdAt'
                    ? [['createdAt', dto.sortOrder], ['id', dto.sortOrder]]
                    : [['id', dto.sortOrder]],
                limit: pageSize,
                offset,
            }),
            OrderStatusLog.count({ where: { OrderId: id } }),
        ])

        const pageNum = Math.ceil(count / pageSize)

        const records = logs.map((log: any) => {
            const row = log.toJSON()
            return {
                ...row,
                eventTypeCode: row.eventType,
                eventType: getOrderLogEventName(row.eventType),
                statusLabel: getOrderLogStatusLabel({
                    eventType: row.eventType,
                    toStatus: row.toStatus,
                }),
            }
        })

        return {
            count,
            records,
            page: dto.page,
            pageSize,
            pageNum,
        }
    }
}

// Singleton export
export const listOrderStatusLogsUseCase = new ListOrderStatusLogsUseCase()
