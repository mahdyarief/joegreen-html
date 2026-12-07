/**
 * GetTruckUseCase - Get truck by ID
 */
import { validate } from '../../helpers/ZodHelper'
import { TruckIdParamSchema } from '../../schemas/TruckSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { DeletedScopeType, DELETED_SCOPE } from '../../schemas/CommonSchema'

export class GetTruckUseCase {
    async execute(params: unknown, deletedScope: DeletedScopeType = DELETED_SCOPE.ACTIVE) {
        // 1. Validate ID
        const { id } = validate(TruckIdParamSchema, params)

        const { Truck, Upload } = DB_PRIMARY

        // 2. Find truck from the full dataset so scope checks stay in one code path.
        const truck = await Truck.findByPk(id, {
            paranoid: false,
            include: [
                {
                    model: Upload,
                    as: 'ImageUpload',
                    attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                },
            ],
        })
        if (!truck) {
            throw entityNotFound('Truck')
        }

        // Step 3: enforce the deleted scope against the fetched row.
        if (deletedScope === DELETED_SCOPE.ACTIVE && truck.deletedAt) {
            throw entityNotFound('Truck')
        }

        if (deletedScope === DELETED_SCOPE.DELETED && !truck.deletedAt) {
            throw entityNotFound('Truck')
        }

        // 4. Return data
        const json = truck.toJSON()
        const { ImageUpload, ...rest } = json as any
        const upload = truck.ImageUpload
        const imageUpload = upload
            ? {
                id: upload.id,
                objectKey: upload.objectKey,
                isPublic: upload.isPublic,
                originalName: upload.originalName,
                url: upload.url,
            }
            : null
        return {
            ...rest,
            maxLoadTon: Number(json.maxLoadTon),
            belowToleranceTon: Number(json.belowToleranceTon),
            aboveToleranceTon: Number(json.aboveToleranceTon),
            deletedAt: truck.deletedAt,
            ImageUpload: imageUpload,
        }
    }
}

export const getTruckUseCase = new GetTruckUseCase()
