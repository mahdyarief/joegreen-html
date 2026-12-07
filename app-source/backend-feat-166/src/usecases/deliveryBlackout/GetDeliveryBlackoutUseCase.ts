/**
 * GetDeliveryBlackoutUseCase - Get blackout date range by ID
 */
import { validate } from '../../helpers/ZodHelper'
import { DeliveryBlackoutIdParamSchema } from '../../schemas/DeliveryBlackoutSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'

export class GetDeliveryBlackoutUseCase {
    async execute(params: unknown) {
        // 1. Validate ID
        const { id } = validate(DeliveryBlackoutIdParamSchema, params)

        const { DeliveryBlackout } = DB_PRIMARY

        // 2. Find record
        const record = await DeliveryBlackout.findByPk(id)
        if (!record) {
            throw entityNotFound('DeliveryBlackout')
        }

        return record
    }
}

export const getDeliveryBlackoutUseCase = new GetDeliveryBlackoutUseCase()
