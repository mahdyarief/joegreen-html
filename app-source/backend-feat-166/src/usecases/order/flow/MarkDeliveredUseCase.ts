/**
 * MarkDeliveredUseCase - Mark order as delivered (Admin)
 *
 * @deprecated Client adjustment without ON_DELIVERY/DELIVERED flow (2026/02/04).
 * Kept for legacy rollback.
 */
import { validate, validateAllOrThrow } from '../../../helpers/ZodHelper'
import { MarkDeliveredSchema, MarkDeliveredDto, OrderIdSchema } from '../../../schemas/OrderSchema'
import { ORDER, PRODUCT_MASTER } from '../../../constants/AppConstants'
import { PERMISSION_CODE } from '../../../constants/permissions'
import { transitionOrderStatusUseCase } from './TransitionOrderStatusUseCase'
import { confirmUploadUseCase } from '../../upload/ConfirmUploadUseCase'
import { badRequest } from '../../../helpers/ErrorHelper'
import { Op } from 'sequelize'

interface MarkDeliveredParams {
    orderId: string | number
    roleId: string
    userId: string
    actorRole: string
    activeProjectId?: string
    customerId?: string | null
    data: unknown
}

class MarkDeliveredUseCase {
    async execute(params: MarkDeliveredParams) {
        const { roleId, userId, actorRole, activeProjectId, customerId, data } = params

        // 1) Validate input payload
        const { orderId } = validate(OrderIdSchema, { orderId: params.orderId })
        const dto = validateAllOrThrow<MarkDeliveredDto>(MarkDeliveredSchema, data)

        const { OrderItem } = DB_PRIMARY

        // 2) Legacy delivery guard from the deprecated order-driven stock flow.
        const pendingCount = await OrderItem.count({
            where: {
                OrderId: orderId,
                category: PRODUCT_MASTER.CATEGORY.PANEL,
                fulfillmentStatus: { [Op.ne]: ORDER.ORDER_ITEM_STATUS.FULFILLED },
            },
        })

        if (pendingCount > 0) {
            throw badRequest('OrderNotFullyStockedOut')
        }

        // 3) Confirm upload and transition order in a single transaction
        return confirmUploadUseCase.withTransaction(
            { data: { uploadId: dto.proofOfDeliveryFileId }, expectedContext: 'order:proof-of-delivery' },
            async (upload, permanentKey, t) => {
                // 4) Update order status and delivery metadata
                return transitionOrderStatusUseCase.execute({
                    orderId,
                    roleId,
                    actionByAccountId: userId,
                    actorRole,
                    expectedStatus: ORDER.STATUS.ON_DELIVERY,
                    nextStatus: ORDER.STATUS.DELIVERED,
                    activeProjectId,
                    customerId,
                    // requiredPermissionCodes: PERMISSION_CODE.ORDER.ORDER.MARK_DELIVERED,
                    requiredPermissionCodes: PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN,
                    updateFields: {
                        proofOfDeliveryFileId: dto.proofOfDeliveryFileId,
                        actualDeliveryDate: dto.actualDeliveryDate,
                        proofOfDeliveryDate: new Date(),
                    },
                    transaction: t,
                })
            }
        )
    }
}

export const markDeliveredUseCase = new MarkDeliveredUseCase()
