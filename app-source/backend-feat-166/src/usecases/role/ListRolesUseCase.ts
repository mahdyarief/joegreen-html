/**
 * ListRolesUseCase - List roles with pagination and search
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListRolesQuerySchema } from '../../schemas/RoleSchema'
import { RoleModel } from '../../models/RoleModel'
import { ACCOUNT } from '../../constants/AppConstants'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'

interface ListRolesResult {
    count: number
    records: RoleModel[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListRolesUseCase {
    async execute(query: unknown): Promise<ListRolesResult> {
        // 1. Validate query params
        const dto = validate(ListRolesQuerySchema, query)

        const { Role } = DB_PRIMARY

        // 2. Build where clause
        const where: any = {}
        if (dto.search) {
            where.name = { [Op.like]: `%${dto.search}%` }
        }
        if (dto.roleType === ACCOUNT.TYPE.EXTERNAL) {
            where.roleType = ACCOUNT.TYPE.EXTERNAL
        } else if (dto.roleType === ACCOUNT.TYPE.INTERNAL) {
            where.roleType = ACCOUNT.TYPE.INTERNAL
        }

        const scopeOptions = softDeleteQueryHelper.mergeWhere(where, dto.deletedScope)

        // 3. Query with pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const [records, count] = await Promise.all([
            Role.findAll({
                attributes: ['id', 'name', 'roleType', 'createdAt', 'updatedAt', 'deletedAt'],
                where: scopeOptions.where,
                paranoid: scopeOptions.paranoid,
                limit: pageSize,
                offset,
                order: [['createdAt', 'DESC']],
            }),
            Role.count({
                where: scopeOptions.where,
                paranoid: scopeOptions.paranoid,
            }),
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

// Singleton export
export const listRolesUseCase = new ListRolesUseCase()
