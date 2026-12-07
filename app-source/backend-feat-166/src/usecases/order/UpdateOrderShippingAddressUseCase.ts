/**
 * UpdateOrderShippingAddressUseCase - Update shipping address fields
 * Allowed for any authenticated user as long as order is not DELIVERED
 */
import { validate, validateAllOrThrow } from '../../helpers/ZodHelper'
import { OrderIdSchema, UpdateOrderShippingAddressSchema, UpdateOrderShippingAddressDto } from '../../schemas/OrderSchema'
import { badRequest, entityNotFound } from '../../helpers/ErrorHelper'
import { ORDER } from '../../constants/AppConstants'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { assertNoProcessingBcSoStaging } from './helpers/OrderBcSoStagingProcessingGuardHelper'

interface UpdateOrderShippingAddressParams {
    orderId: string | number
    customerId?: string | null
    activeProjectId?: string
    data: unknown
}

interface UpdateOrderShippingAddressResult {
    id: number
    orderCode: string
}

class UpdateOrderShippingAddressUseCase {
    async execute(params: UpdateOrderShippingAddressParams): Promise<UpdateOrderShippingAddressResult> {
        const { customerId, activeProjectId, data } = params

        // 1. Validate orderId
        const { orderId } = validate(OrderIdSchema, { orderId: params.orderId })

        // 2. Validate body schema
        const dto = validateAllOrThrow<UpdateOrderShippingAddressDto>(UpdateOrderShippingAddressSchema, data)

        const { Order } = DB_PRIMARY

        // 3. Load order
        const order = await Order.findByPk(orderId)

        if (!order) {
            throw entityNotFound('Order')
        }

        // 4. Access control for customer role (must match active project)
        if (isExternalAccount({ CustomerId: customerId })) {
            if (!activeProjectId || order.ProjectId !== activeProjectId) {
                throw badRequest('AccessDenied')
            }
        }

        // 5. Validate status: final states cannot be updated
        if (
            order.status === ORDER.STATUS.DELIVERED ||
            order.status === ORDER.STATUS.ORDER_CANCELLED
        ) {
            throw badRequest('OrderNotEditable')
        }

        await assertNoProcessingBcSoStaging({ orderId })

        // 6. Update shipping address fields
        await Order.update(
            {
                shippingName: dto.shippingName,
                shippingCompany: dto.shippingCompany,
                shippingPhone: dto.shippingPhone || null,
                shippingAddress: dto.shippingAddress,
                postalCode: dto.postalCode,
                shippingOtherDetails: dto.shippingOtherDetails || null,
            },
            { where: { id: orderId } }
        )

        return {
            id: order.id,
            orderCode: order.orderCode,
        }
    }
}

export const updateOrderShippingAddressUseCase = new UpdateOrderShippingAddressUseCase()
