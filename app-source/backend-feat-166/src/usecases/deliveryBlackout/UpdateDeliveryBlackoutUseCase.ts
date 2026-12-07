/**
 * UpdateDeliveryBlackoutUseCase - Update blackout date range (full update, no partial)
 */
import { validate, validateAllOrThrow } from '../../helpers/ZodHelper'
import {
    DeliveryBlackoutIdParamSchema,
    UpdateDeliveryBlackoutSchema,
    UpdateDeliveryBlackoutDto,
} from '../../schemas/DeliveryBlackoutSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'

interface UpdateDeliveryBlackoutResult {
    id: number
}

export class UpdateDeliveryBlackoutUseCase {
    async execute(params: unknown, body: unknown): Promise<UpdateDeliveryBlackoutResult> {
        // 1. Validate ID
        const { id } = validate(DeliveryBlackoutIdParamSchema, params)

        // 2. Validate body
        const dto = validateAllOrThrow<UpdateDeliveryBlackoutDto>(UpdateDeliveryBlackoutSchema, body)

        const { DeliveryBlackout } = DB_PRIMARY

        // 3. Check exists
        const record = await DeliveryBlackout.findByPk(id)
        if (!record) {
            throw entityNotFound('DeliveryBlackout')
        }

        // 4. Update
        await record.update({
            type: dto.type,
            startDate: dto.startDate,
            endDate: dto.endDate,
            reason: dto.reason || null,
            status: dto.status,
        })

        return { id }
    }
}

export const updateDeliveryBlackoutUseCase = new UpdateDeliveryBlackoutUseCase()
