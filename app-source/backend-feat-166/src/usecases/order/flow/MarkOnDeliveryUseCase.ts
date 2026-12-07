/**
 * MarkOnDeliveryUseCase - Mark order as on delivery (Admin)
 * Includes upload confirmation for deliveryOrderFileId
 *
 * @deprecated Client adjustment without ON_DELIVERY/DELIVERED flow (2026/02/04).
 * Kept for legacy rollback.
 */
import { validate, validateAllOrThrow } from '../../../helpers/ZodHelper'
import { MarkOnDeliverySchema, MarkOnDeliveryDto, OrderIdSchema } from '../../../schemas/OrderSchema'
import { ORDER } from '../../../constants/AppConstants'
import { PERMISSION_CODE } from '../../../constants/permissions'
import { transitionOrderStatusUseCase } from './TransitionOrderStatusUseCase'
import { confirmUploadUseCase } from '../../upload/ConfirmUploadUseCase'

interface MarkOnDeliveryParams {
    orderId: string | number
    roleId: string
    userId: string
    actorRole: string
    activeProjectId?: string
    customerId?: string | null
    data: unknown
}

class MarkOnDeliveryUseCase {
    async execute(params: MarkOnDeliveryParams) {
        const { roleId, userId, actorRole, activeProjectId, customerId, data } = params

        const { orderId } = validate(OrderIdSchema, { orderId: params.orderId })
        const dto = validateAllOrThrow<MarkOnDeliveryDto>(MarkOnDeliverySchema, data)

        // Confirm upload and transition order in single transaction
        return confirmUploadUseCase.withTransaction(
            { data: { uploadId: dto.deliveryOrderFileId }, expectedContext: 'order:delivery-order' },
            async (upload, permanentKey, t) => {
                return transitionOrderStatusUseCase.execute({
                    orderId,
                    roleId,
                    actionByAccountId: userId,
                    actorRole,
                    expectedStatus: ORDER.STATUS.ORDER_CONFIRMED,
                    nextStatus: ORDER.STATUS.ON_DELIVERY,
                    activeProjectId,
                    customerId,
                    // requiredPermissionCodes: PERMISSION_CODE.ORDER.ORDER.MARK_ON_DELIVERY,
                    requiredPermissionCodes: PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN,
                    updateFields: {
                        deliveryOrderFileId: dto.deliveryOrderFileId,
                    },
                    transaction: t,
                })
            }
        )
    }
}

export const markOnDeliveryUseCase = new MarkOnDeliveryUseCase()
