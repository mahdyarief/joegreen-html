/**
 * ListUploadsUseCase - List uploads with filters and pagination
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListUploadsQuerySchema, ListUploadsQueryDto } from '../../schemas/UploadSchema'
import { UploadModel } from '../../models/UploadModel'

interface ListUploadsResult {
    count: number
    records: UploadModel[]
    page: number
    pageSize: number
    pageNum: number
}

class ListUploadsUseCase {
    async execute(query: unknown): Promise<ListUploadsResult> {
        // 1. Validate query params
        const dto = validate<ListUploadsQueryDto>(ListUploadsQuerySchema, query)

        // 2. Build where clause
        const where: any = {}

        // Filters
        if (dto.status) {
            where.status = dto.status
        }
        if (dto.isPublic !== undefined) {
            where.isPublic = dto.isPublic
        }
        if (dto.AccountId) {
            where.AccountId = dto.AccountId
        }

        // Search by objectKey
        if (dto.search) {
            where.objectKey = { [Op.like]: `%${dto.search}%` }
        }

        // 3. Query with pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const [records, count] = await Promise.all([
            UploadModel.findAll({
                where,
                limit: pageSize,
                offset,
                order: [['createdAt', 'DESC']],
            }),
            UploadModel.count({ where }),
        ])

        const pageNum = Math.ceil(count / pageSize)

        return {
            count,
            records,
            page: dto.page,
            pageSize,
            pageNum,
        }
    }
}

export const listUploadsUseCase = new ListUploadsUseCase()
