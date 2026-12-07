/**
 * CreateTruckUseCase - Create a new truck
 */
import { v7 as uuidv7 } from 'uuid'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { CreateTruckSchema } from '../../schemas/TruckSchema'
import { confirmUploadUseCase } from '../upload/ConfirmUploadUseCase'
import { truckBusinessRuleHelper } from './helpers'

interface CreateTruckResult {
    id: string
    belowToleranceTon: number
    aboveToleranceTon: number
}

export class CreateTruckUseCase {
    async execute(input: unknown): Promise<CreateTruckResult> {
        // 1. Validate input
        const dto = validateAllOrThrow(CreateTruckSchema, input)

        const { Truck } = DB_PRIMARY

        // 2. Fail fast: ensure the truck configuration is available.
        await truckBusinessRuleHelper.ensureTruckConfigIsAvailable(dto.size, dto.maxLoadTon)

        // 3. Create truck (confirm upload in same transaction)
        const truckId = uuidv7()
        await confirmUploadUseCase.withTransaction(
            { data: { uploadId: dto.ImageUploadId }, expectedContext: 'truck:image' },
            async (_upload, _permanentKey, t) => {
                await Truck.create(
                    {
                        id: truckId,
                        ImageUploadId: dto.ImageUploadId,
                        size: dto.size,
                        maxLoadTon: dto.maxLoadTon,
                        belowToleranceTon: dto.belowToleranceTon,
                        aboveToleranceTon: dto.aboveToleranceTon,
                        status: dto.status,
                    },
                    { transaction: t }
                )
            }
        )

        return {
            id: truckId,
            belowToleranceTon: dto.belowToleranceTon,
            aboveToleranceTon: dto.aboveToleranceTon,
        }
    }
}

export const createTruckUseCase = new CreateTruckUseCase()
