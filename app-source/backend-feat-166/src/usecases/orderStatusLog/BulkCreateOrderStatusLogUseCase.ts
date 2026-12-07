/**
 * BulkCreateOrderStatusLogUseCase - Create multiple order status logs in one batch.
 */
import { Transaction } from 'sequelize'
import { ORDER_LOG_EVENT_TYPE, OrderStatusType } from '../../constants/AppConstants'
import { badRequest } from '../../helpers/ErrorHelper'
import { buildStatusLogRows, isRejectionStatus } from './helpers/OrderStatusLogHelper'

interface BulkCreateStatusLogParams {
    orders: Array<{ id: number }>
    fromStatus: OrderStatusType | null
    toStatus: OrderStatusType
    actionByAccountId: string
    actorRole: string
    note?: string | null
    transaction?: Transaction
}

class BulkCreateOrderStatusLogUseCase {
    /** Preserve the single-transition API used by existing lifecycle callers. */
    async execute(params: BulkCreateStatusLogParams): Promise<void> {
        await this.executeBatch({ transitions: [params], transaction: params.transaction })
    }

    /**
     * Persist several transition groups in one INSERT without merging audit events.
     * All rejection-note checks run before writing; the shared builder preserves
     * each group's note, actor, event type, and order identity. Empty batches are no-ops.
     */
    async executeBatch(params: {
        transitions: Array<Omit<BulkCreateStatusLogParams, 'transaction'>>
        transaction?: Transaction
    }): Promise<void> {
        const { OrderStatusLog } = DB_PRIMARY

        const rows = params.transitions.flatMap((transition) => {
            if (isRejectionStatus(transition.toStatus) && !transition.note) {
                throw badRequest('RejectionReasonRequired')
            }
            return buildStatusLogRows({
                ...transition,
                eventType: ORDER_LOG_EVENT_TYPE.ORDER_STATUS_CHANGED,
            })
        })
        if (rows.length > 0) {
            await OrderStatusLog.bulkCreate(rows, { transaction: params.transaction })
        }
    }
}

export const bulkCreateOrderStatusLogUseCase = new BulkCreateOrderStatusLogUseCase()
