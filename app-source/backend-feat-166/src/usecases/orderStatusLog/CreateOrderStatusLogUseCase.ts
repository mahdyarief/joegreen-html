/**
 * CreateOrderStatusLogUseCase - Create order status log with auto-note generation
 *
 * Note generation rules:
 * - order_created: "Order submitted by {actorRole}"
 * - order_rejected_by_customer/admin: Custom note required (reason)
 * - order_sent: "Order sent for confirmation"
 * - order_confirmed: "Confirmed by {actorRole}"
 * - on_delivery: "Delivery Order uploaded"
 * - delivered: "Proof of Delivery uploaded"
 * - action-only log: explicit note provided by caller
 * - replacement-claim event: explicit eventType and note provided by caller
 */
import { Transaction } from 'sequelize'
import { OrderLogEventType, OrderStatusType } from '../../constants/AppConstants'
import { badRequest } from '../../helpers/ErrorHelper'
import {
    getAutoStatusNote,
    isRejectionStatus,
    resolveOrderLogEventType,
} from './helpers/OrderStatusLogHelper'

interface CreateStatusLogParams {
    OrderId: number
    fromStatus: OrderStatusType | null
    toStatus: OrderStatusType
    ActionByAccountId: string
    actorRole: string
    note?: string | null
    eventType?: OrderLogEventType
    OrderReplacementClaimId?: string | null
    transaction?: Transaction
}

class CreateOrderStatusLogUseCase {
    async execute(params: CreateStatusLogParams): Promise<void> {
        const { OrderStatusLog } = DB_PRIMARY
        const {
            OrderId,
            fromStatus,
            toStatus,
            ActionByAccountId,
            actorRole,
            note,
            eventType,
            OrderReplacementClaimId,
            transaction,
        } = params

        // Validate: rejection requires note (reason)
        if (isRejectionStatus(toStatus) && !note) {
            throw badRequest('RejectionReasonRequired')
        }

        // Generate auto-note if not provided
        const finalNote = note || getAutoStatusNote(toStatus, actorRole)
        const finalEventType = resolveOrderLogEventType({
            fromStatus,
            toStatus,
            eventType,
        })

        await OrderStatusLog.create(
            {
                OrderId,
                fromStatus,
                toStatus,
                eventType: finalEventType,
                OrderReplacementClaimId: OrderReplacementClaimId || null,
                ActionByAccountId,
                actorRole,
                note: finalNote,
            },
            { transaction }
        )
    }

}

export const createOrderStatusLogUseCase = new CreateOrderStatusLogUseCase()
