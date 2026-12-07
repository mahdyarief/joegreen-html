/**
 * UpdateTruckUseCase - Update truck (full update, no partial)
 */
import { validate, validateAllOrThrow } from '../../helpers/ZodHelper'
import { TruckIdParamSchema, UpdateTruckSchema } from '../../schemas/TruckSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { confirmUploadUseCase, markUploadDeletedUseCase } from '../upload'
import { truckBusinessRuleHelper } from './helpers'

export class UpdateTruckUseCase {
    async execute(params: unknown, body: unknown) {
        // 1. Validate ID
        const { id } = validate(TruckIdParamSchema, params)

        // 2. Validate body
        const dto = validateAllOrThrow(UpdateTruckSchema, body)

        const { Truck } = DB_PRIMARY

        // 3. Check if truck exists
        const truck = await Truck.findByPk(id)
        if (!truck) {
            throw entityNotFound('Truck')
        }

        // 4. Fail fast: ensure the target configuration does not conflict.
        await truckBusinessRuleHelper.ensureTruckConfigIsAvailable(dto.size, dto.maxLoadTon, id)

        const updateFields = {
            size: dto.size,
            maxLoadTon: dto.maxLoadTon,
            belowToleranceTon: dto.belowToleranceTon,
            aboveToleranceTon: dto.aboveToleranceTon,
            status: dto.status,
        }
        const oldImageUploadId = truck.ImageUploadId

        // 5. Update without image change
        if (!dto.ImageUploadId || dto.ImageUploadId === oldImageUploadId) {
            await truck.update(updateFields)
            return { id }
        }

        // 6. Confirm new upload + update truck + delete old upload in one transaction
        await confirmUploadUseCase.withTransaction(
            { data: { uploadId: dto.ImageUploadId }, expectedContext: 'truck:image' },
            async (_upload, _permanentKey, t) => {
                await truck.update(
                    {
                        ...updateFields,
                        ImageUploadId: dto.ImageUploadId,
                    },
                    { transaction: t }
                )
                if (oldImageUploadId && oldImageUploadId !== dto.ImageUploadId) {
                    await markUploadDeletedUseCase.execute({
                        data: { uploadId: oldImageUploadId },
                        transaction: t,
                    })
                }
            }
        )

        return { id }
    }
}

export const updateTruckUseCase = new UpdateTruckUseCase()
