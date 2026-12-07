import { QueryTypes, Transaction } from 'sequelize'
import { ORDER, PRODUCT_MASTER } from '../../../constants/AppConstants'

/**
 * Legacy helper for the old order-driven fulfillment flow.
 *
 * Fulfillment is now handled outside this backend, and create/edit writes
 * compatibility fulfillment values directly. Keep this helper only for legacy
 * callers such as deprecated stock-out flows.
 *
 * @param params - Function parameters.
 * @param params.orderId - Target order ID.
 * @param params.transaction - Optional Sequelize transaction context.
 *
 * @returns Promise<void>
 */
export async function markOrderFulfilledIfComplete(params: {
    orderId: string | number
    transaction?: Transaction
}) {
    const { orderId, transaction } = params
    const { sequelize } = DB_PRIMARY

    await sequelize.query(
        `UPDATE tb_order
         SET isFulfilled = 1
         WHERE id = :orderId
           AND isFulfilled = 0
           AND NOT EXISTS (
             SELECT 1
             FROM tb_order_item
             WHERE OrderId = :orderId
               AND category = :panelCategory
               AND fulfillmentStatus <> :fulfilledStatus
           )`,
        {
            replacements: {
                orderId,
                panelCategory: PRODUCT_MASTER.CATEGORY.PANEL,
                fulfilledStatus: ORDER.ORDER_ITEM_STATUS.FULFILLED,
            },
            type: QueryTypes.UPDATE,
            transaction,
        }
    )
}
