import { Op, Transaction } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { accessDenied, badRequest, entityNotFound } from '../../helpers/ErrorHelper'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { OrderIdSchema } from '../../schemas/OrderSchema'
import { BC_INTEGRATION_OUTBOX, ORDER, ORDER_REPLACEMENT_CLAIM, PRODUCT_MASTER } from '../../constants/AppConstants'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { PERMISSION_CODE } from '../../constants/permissions'
import { createOrderStatusLogUseCase } from '../orderStatusLog'
import { getAutoStatusNote } from '../orderStatusLog/helpers/OrderStatusLogHelper'
import { BC_SO_STAGING_PROCESSING_STATUSES } from './helpers/OrderBcSoStagingProcessingGuardHelper'

interface CancelOrderParams {
    orderId: string | number
    roleId: string
    userId: string
    actorRole: string
    /** Trusted account scope from the authenticated controller. */
    customerId?: string | null
}

interface CancelOrderResult {
    id: number
    orderCode: string
    status: string
}

class CancelOrderUseCase {
    /**
     * Cancel an eligible order under the same header lock used by order edits.
     * Internal audience and action permission are separate requirements. Confirmed status,
     * any SO staging history, or committed PANEL planning quantity prevents cancellation.
     *
     * The cancel is atomic:
     * - order becomes `order_cancelled`
     * - one-time customer edit flag is cleared
     * - submitted, under-review, and approved replacement claims are moved to `CANCELLED`
     * - rejected replacement claims remain untouched
     * - a status log entry is recorded
     */
    async execute(params: CancelOrderParams): Promise<CancelOrderResult> {
        const { roleId, userId, actorRole, customerId } = params

        if (isExternalAccount({ CustomerId: customerId })) {
            throw accessDenied('AccessDenied')
        }

        // Step 1: Validate the request and action permission before locking persisted state.
        const { orderId } = validate(OrderIdSchema, { orderId: params.orderId })

        const hasPermission = await permissionCheckHelper.hasAll(roleId, [
            PERMISSION_CODE.ORDER.ORDER.CANCEL,
        ])
        if (!hasPermission) {
            throw accessDenied('AccessDenied')
        }

        const { sequelize, Order, OrderItem, OrderReplacementClaim, BcIntegrationOutbox } = DB_PRIMARY

        return sequelize.transaction(async (transaction: Transaction) => {
            // Step 2: Lock the header before checking dependencies or locking item rows.
            const order = await Order.findByPk(orderId, {
                attributes: ['id', 'orderCode', 'status'],
                transaction,
                lock: transaction.LOCK.UPDATE,
            })
            if (!order) throw entityNotFound('Order')
            if (order.status === ORDER.STATUS.ORDER_CANCELLED) {
                throw badRequest('OrderAlreadyCancelled')
            }
            if (order.status === ORDER.STATUS.ORDER_CONFIRMED) {
                throw badRequest('OrderConfirmedCancellationBlocked')
            }
            // Step 3: Any staging attempt blocks cancellation; failures may have written BC data.
            // The latest status preserves the existing processing-specific rejection message.
            const latestStaging = await BcIntegrationOutbox.findOne({
                where: {
                    flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.SO_STAGING,
                    sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.ORDER,
                    sourceId: String(orderId),
                },
                attributes: ['status'],
                order: [['id', 'DESC']],
                transaction,
            })
            if (latestStaging) {
                if (BC_SO_STAGING_PROCESSING_STATUSES.has(latestStaging.status)) {
                    throw badRequest('OrderBcSoStagingOutboxProcessing')
                }
                throw badRequest('OrderBcHistoryCancellationBlocked')
            }
            // One matching PANEL row is enough; no item collection or allocation aggregation is needed.
            const allocatedPanel = await OrderItem.findOne({
                where: {
                    OrderId: orderId,
                    category: PRODUCT_MASTER.CATEGORY.PANEL,
                    qtyProductionPlanned: { [Op.gt]: 0 },
                },
                attributes: ['id'],
                transaction,
                lock: transaction.LOCK.UPDATE,
            })
            if (allocatedPanel) throw badRequest('OrderProductionAllocationCancellationBlocked')

            // Step 4: Apply local cancellation only after all dependency guards pass.
            await Order.update(
                {
                    status: ORDER.STATUS.ORDER_CANCELLED,
                    isCustomerEditAllowed: false,
                    customerEditAllowedByAccountId: null,
                },
                {
                    where: { id: orderId },
                    transaction,
                }
            )

            // Step 5: Cascade to active replacement claims in one write, preserving rejected history.
            await OrderReplacementClaim.update(
                {
                    status: ORDER_REPLACEMENT_CLAIM.STATUS.CANCELLED,
                },
                {
                    where: {
                        OrderId: orderId,
                        status: {
                            [Op.in]: [
                                ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED,
                                ORDER_REPLACEMENT_CLAIM.STATUS.UNDER_REVIEW,
                                ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED,
                            ],
                        },
                    },
                    transaction,
                }
            )

            // Step 6: Commit the status, claim cascade and audit together; audit failure rolls back all writes.
            await createOrderStatusLogUseCase.execute({
                OrderId: order.id,
                fromStatus: order.status,
                toStatus: ORDER.STATUS.ORDER_CANCELLED,
                ActionByAccountId: userId,
                actorRole,
                note: getAutoStatusNote(ORDER.STATUS.ORDER_CANCELLED, actorRole),
                transaction,
            })

            return {
                id: order.id,
                orderCode: order.orderCode,
                status: ORDER.STATUS.ORDER_CANCELLED,
            }
        })
    }
}

export const cancelOrderUseCase = new CancelOrderUseCase()
