import { Transaction } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { OrderIdSchema } from '../../schemas/OrderSchema'
import { ORDER } from '../../constants/AppConstants'
import { accessDenied, badRequest, entityNotFound } from '../../helpers/ErrorHelper'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { PERMISSION_CODE } from '../../constants/permissions'

interface AllowCustomerEditParams {
    orderId: string | number
    roleId: string
    userId: string
    actorRole: string
}

class AllowCustomerEditUseCase {
    /**
     * Preserve the existing action endpoint while rejecting every currently eligible grant.
     * Confirmed orders cannot open an allowance, and other statuses remain ineligible.
     * The locked status check covers concurrent actions without reading items or writing audit/email.
     */
    async execute(params: AllowCustomerEditParams) {
        const { orderId } = validate(OrderIdSchema, { orderId: params.orderId })
        const hasPermission = await permissionCheckHelper.hasAll(params.roleId, [
            PERMISSION_CODE.ORDER.ORDER.ALLOW_CUSTOMER_EDIT,
        ])
        if (!hasPermission) {
            throw accessDenied('AccessDenied')
        }

        const { sequelize, Order } = DB_PRIMARY
        return sequelize.transaction(async (transaction: Transaction) => {
            const order = await Order.findByPk(orderId, {
                attributes: ['status'],
                transaction,
                lock: transaction.LOCK.UPDATE,
            })
            if (!order) throw entityNotFound('Order')
            if (order.status !== ORDER.STATUS.ORDER_CONFIRMED) {
                throw badRequest('OrderStatusInvalid')
            }
            // Existing button visibility is intentionally independent of action-time rejection.
            throw badRequest('OrderNotEditable')
        })
    }
}

export const allowCustomerEditUseCase = new AllowCustomerEditUseCase()
