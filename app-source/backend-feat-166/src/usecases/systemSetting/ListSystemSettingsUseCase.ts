/**
 * ListSystemSettingsUseCase - List system settings with pagination and filters
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import {
    ListSystemSettingsQuerySchema,
    ListSystemSettingsQueryDto,
} from '../../schemas/SystemSettingSchema'

export class ListSystemSettingsUseCase {
    async execute(query: unknown) {
        // 1. Validate query params
        const dto = validate(ListSystemSettingsQuerySchema, query) as ListSystemSettingsQueryDto

        const { SystemSetting } = DB_PRIMARY

        // 2. Build where clause
        const where: any = {}

        if (dto.status) {
            where.status = dto.status
        }

        if (dto.prefix && dto.search) {
            where[Op.and] = [
                { key: { [Op.like]: `${dto.prefix}%` } },
                { key: { [Op.like]: `%${dto.search}%` } },
            ]
        } else if (dto.prefix) {
            where.key = { [Op.like]: `${dto.prefix}%` }
        } else if (dto.search) {
            where.key = { [Op.like]: `%${dto.search}%` }
        }

        // 3. Pagination
        const offset = (dto.page - 1) * dto.pageSize
        const limit = dto.pageSize

        // 4. Query - count and findAll separately
        const count = await SystemSetting.count({ where })
        const rows = await SystemSetting.findAll({
            where,
            order: [['key', 'ASC']],
            offset,
            limit,
        })

        const pageNum = Math.ceil(count / dto.pageSize)

        return {
            count,
            records: rows,
            page: dto.page,
            pageSize: dto.pageSize,
            pageNum,
        }
    }
}

export const listSystemSettingsUseCase = new ListSystemSettingsUseCase()
