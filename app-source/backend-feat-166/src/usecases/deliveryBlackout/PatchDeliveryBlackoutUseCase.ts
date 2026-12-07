/**
 * PatchDeliveryBlackoutUseCase - Partial update for blackout date range
 */
import { validate, validateAllOrThrow } from '../../helpers/ZodHelper'
import {
    DeliveryBlackoutIdParamSchema,
    PatchDeliveryBlackoutSchema,
    PatchDeliveryBlackoutDto,
    UpdateDeliveryBlackoutSchema,
} from '../../schemas/DeliveryBlackoutSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'

interface PatchDeliveryBlackoutResult {
    id: number
}

export class PatchDeliveryBlackoutUseCase {
    async execute(params: unknown, body: unknown): Promise<PatchDeliveryBlackoutResult> {
        // 1. Validate ID
        const { id } = validate(DeliveryBlackoutIdParamSchema, params)

        // 2. Validate patch body (optional fields only)
        const dto = validateAllOrThrow<PatchDeliveryBlackoutDto>(PatchDeliveryBlackoutSchema, body)

        const { DeliveryBlackout } = DB_PRIMARY

        // 3. Load existing record
        const record = await DeliveryBlackout.findByPk(id)
        if (!record) {
            throw entityNotFound('DeliveryBlackout')
        }

        // 4. Merge and validate full payload (reuse update rules)
        const merged = {
            type: dto.type ?? record.type,
            startDate: dto.startDate ?? record.startDate,
            endDate: dto.endDate ?? record.endDate,
            reason: (dto.reason ?? record.reason) ?? undefined,
            status: dto.status ?? record.status,
        }

        validateAllOrThrow(UpdateDeliveryBlackoutSchema, merged)

        // 5. Update only provided fields
        await record.update({
            ...(dto.type !== undefined && { type: dto.type }),
            ...(dto.startDate !== undefined && { startDate: dto.startDate }),
            ...(dto.endDate !== undefined && { endDate: dto.endDate }),
            ...(dto.reason !== undefined && { reason: dto.reason || null }),
            ...(dto.status !== undefined && { status: dto.status }),
        })

        return { id }
    }
}

export const patchDeliveryBlackoutUseCase = new PatchDeliveryBlackoutUseCase()
