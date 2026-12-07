/**
 * CreateDeliveryBlackoutUseCase - Create a new blackout date range
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { CreateDeliveryBlackoutSchema, CreateDeliveryBlackoutDto } from '../../schemas/DeliveryBlackoutSchema'

interface CreateDeliveryBlackoutResult {
    id: number
}

export class CreateDeliveryBlackoutUseCase {
    async execute(input: unknown): Promise<CreateDeliveryBlackoutResult> {
        // 1. Validate input
        const dto = validateAllOrThrow<CreateDeliveryBlackoutDto>(CreateDeliveryBlackoutSchema, input)

        const { DeliveryBlackout } = DB_PRIMARY

        // 2. Create blackout
        const record = await DeliveryBlackout.create({
            type: dto.type,
            startDate: dto.startDate,
            endDate: dto.endDate,
            reason: dto.reason || null,
            status: dto.status,
        })

        return { id: record.id }
    }
}

export const createDeliveryBlackoutUseCase = new CreateDeliveryBlackoutUseCase()
