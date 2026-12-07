/**
 * ListTrucksDropdownUseCase - Get trucks for dropdown
 * Default: status=ACTIVE
 * Filters: size, maxLoadTon (<=), status
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { TrucksDropdownQuerySchema, TrucksDropdownQueryDto } from '../../schemas/DropdownSchema'
import { STATUS } from '../../constants/AppConstants'
import { resolveDropdownPageSize } from './helpers/DropdownPageSizeHelper'

interface TruckDropdownItem {
    id: string
    size: string
    maxLoadTon: number
    belowToleranceTon: number
    aboveToleranceTon: number
    status: string
    createdAt: Date
    ImageUpload: {
        id: string
        objectKey: string
        isPublic: boolean
        originalName: string
        url: string
    } | null
}

export class ListTrucksDropdownUseCase {
    async execute(query: unknown): Promise<TruckDropdownItem[]> {
        const dto = validate(TrucksDropdownQuerySchema, query) as TrucksDropdownQueryDto
        const pageSize = resolveDropdownPageSize(dto.pageSize)

        const { Truck, Upload } = DB_PRIMARY

        // Build where clause
        const where: any = {
            status: dto.status || STATUS.ACTIVE, // Default ACTIVE
        }

        // Filter by size
        if (dto.size) {
            where.size = dto.size
        }

        // Filter by maxLoadTon (<= value)
        if (dto.maxLoadTon) {
            where.maxLoadTon = { [Op.lte]: dto.maxLoadTon }
        }

        const trucks = await Truck.findAll({
            where,
            attributes: [
                'id',
                'size',
                'maxLoadTon',
                'belowToleranceTon',
                'aboveToleranceTon',
                'status',
                'createdAt',
            ],
            order: [['maxLoadTon', 'ASC']],
            limit: pageSize,
            include: [
                {
                    model: Upload,
                    as: 'ImageUpload',
                    attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                },
            ],
        })

        return trucks.map((t: any) => ({
            id: t.id,
            size: t.size,
            maxLoadTon: Number(t.maxLoadTon),
            belowToleranceTon: Number(t.belowToleranceTon),
            aboveToleranceTon: Number(t.aboveToleranceTon),
            status: t.status,
            createdAt: t.createdAt,
            ImageUpload: t.ImageUpload
                ? {
                    id: t.ImageUpload.id,
                    objectKey: t.ImageUpload.objectKey,
                    isPublic: t.ImageUpload.isPublic,
                    originalName: t.ImageUpload.originalName,
                    url: t.ImageUpload.url,
                }
                : null,
        }))
    }
}

export const listTrucksDropdownUseCase = new ListTrucksDropdownUseCase()
