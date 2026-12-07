import { Transaction } from 'sequelize'
import {
    OrderChangeLogChangeType,
    OrderChangeLogSummaryJson,
} from '../../types/OrderChangeLog'

interface CreateOrderChangeLogParams {
    OrderId: number
    ActionByAccountId: string
    actorRole: string
    changeType: OrderChangeLogChangeType
    summaryJson: OrderChangeLogSummaryJson
    transaction?: Transaction
}

/**
 * Persist one immutable order change-log row inside the surrounding order
 * update transaction.
 */
class CreateOrderChangeLogUseCase {
    /**
     * Create the change-log row and return its generated numeric id so later
     * consumers, such as edit-notification emails, can reference the exact
     * persisted diff event.
     */
    async execute(params: CreateOrderChangeLogParams): Promise<{ id: number }> {
        const { OrderChangeLog } = DB_PRIMARY

        // Step 1: persist one immutable change-log row.
        const created = await OrderChangeLog.create(
            {
                OrderId: params.OrderId,
                ActionByAccountId: params.ActionByAccountId,
                actorRole: params.actorRole,
                changeType: params.changeType,
                summaryJson: params.summaryJson,
            },
            {
                transaction: params.transaction,
            }
        )

        // Step 2: expose only the generated id needed by downstream flows.
        return {
            id: created.id,
        }
    }
}

export const createOrderChangeLogUseCase = new CreateOrderChangeLogUseCase()
