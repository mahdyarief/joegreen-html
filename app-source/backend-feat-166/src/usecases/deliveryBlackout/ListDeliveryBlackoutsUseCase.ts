/**
 * ListDeliveryBlackoutsUseCase - List blackout date ranges with pagination and filters
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import {
    ListDeliveryBlackoutsQuerySchema,
    ListDeliveryBlackoutsQueryDto,
} from '../../schemas/DeliveryBlackoutSchema'

export class ListDeliveryBlackoutsUseCase {
    async execute(query: unknown) {
        // 1. Validate query params
        const dto = validate(ListDeliveryBlackoutsQuerySchema, query) as ListDeliveryBlackoutsQueryDto

        const { DeliveryBlackout } = DB_PRIMARY

        // 2. Build where clause
        const where: any = {}

        if (dto.status) {
            where.status = dto.status
        }

        if (dto.type) {
            where.type = dto.type
        }

        if (dto.startDate && dto.endDate) {
            where.startDate = { [Op.lte]: dto.endDate }
            where.endDate = { [Op.gte]: dto.startDate }
        } else if (dto.startDate) {
            where.endDate = { [Op.gte]: dto.startDate }
        } else if (dto.endDate) {
            where.startDate = { [Op.lte]: dto.endDate }
        }

        // 3. Pagination
        const offset = (dto.page - 1) * dto.pageSize
        const limit = dto.pageSize

        // 4. Query - count and findAll separately
        const count = await DeliveryBlackout.count({ where })
        const rows = await DeliveryBlackout.findAll({
            where,
            order: [['startDate', 'ASC']],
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

export const listDeliveryBlackoutsUseCase = new ListDeliveryBlackoutsUseCase()
