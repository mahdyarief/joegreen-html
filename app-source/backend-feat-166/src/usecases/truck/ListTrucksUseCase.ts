/**
 * ListTrucksUseCase - List trucks with pagination, search, and filters
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListTrucksQuerySchema, ListTrucksQueryDto } from '../../schemas/TruckSchema'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'

export class ListTrucksUseCase {
    async execute(query: unknown) {
        // 1. Validate query params
        const dto = validate(ListTrucksQuerySchema, query) as ListTrucksQueryDto

        const { Truck, Upload } = DB_PRIMARY

        // 2. Build where clause
        const where: any = {}

        // Filter by status
        if (dto.status) {
            where.status = dto.status
        }

        // Filter by size
        if (dto.size) {
            where.size = dto.size
        }

        // Filter by maxLoadTon (<= value)
        if (dto.maxLoadTon) {
            where.maxLoadTon = { [Op.lte]: dto.maxLoadTon }
        }

        const scopeOptions = softDeleteQueryHelper.mergeWhere(where, dto.deletedScope)

        // 3. Pagination
        const offset = (dto.page - 1) * dto.pageSize
        const limit = dto.pageSize

        // 4. Query - count and findAll separately
        const count = await Truck.count({
            where: scopeOptions.where,
            paranoid: scopeOptions.paranoid,
        })
        const rows = await Truck.findAll({
            where: scopeOptions.where,
            paranoid: scopeOptions.paranoid,
            order: [['maxLoadTon', 'ASC']],
            offset,
            limit,
            include: [
                {
                    model: Upload,
                    as: 'ImageUpload',
                    attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                },
            ],
        })

        // 5. Map results
        const records = rows.map((truck: any) => {
            const json = truck.toJSON()
            const { ImageUpload, ...rest } = json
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
        })

        const pageNum = Math.ceil(count / dto.pageSize)

        return {
            count,
            records,
            page: dto.page,
            pageSize: dto.pageSize,
            pageNum,
        }
    }
}

export const listTrucksUseCase = new ListTrucksUseCase()
