/**
 * ListRolesDropdownUseCase - Get roles for dropdown
 */
import { Op } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { RolesDropdownQuerySchema, RolesDropdownQueryDto } from '../../schemas/DropdownSchema'
import { ACCOUNT, AccountType } from '../../constants/AppConstants'
import { resolveDropdownPageSize } from './helpers/DropdownPageSizeHelper'

interface RoleDropdownItem {
    id: string
    name: string
    roleType: AccountType
}

export class ListRolesDropdownUseCase {
    async execute(query: unknown): Promise<RoleDropdownItem[]> {
        const dto = validate(RolesDropdownQuerySchema, query) as RolesDropdownQueryDto
        const pageSize = resolveDropdownPageSize(dto.pageSize)

        const { Role, Permission } = DB_PRIMARY

        const where: any = {}

        // Optional search by name
        if (dto.search) {
            where.name = { [Op.like]: `%${dto.search}%` }
        }

        if (dto.roleType === ACCOUNT.TYPE.EXTERNAL) {
            where.roleType = ACCOUNT.TYPE.EXTERNAL
        } else if (dto.roleType === ACCOUNT.TYPE.INTERNAL) {
            where.roleType = ACCOUNT.TYPE.INTERNAL
        }

        const include = dto.permissionCode
            ? [
                {
                    model: Permission,
                    as: 'Permissions',
                    attributes: [],
                    through: { attributes: [] },
                    where: { code: dto.permissionCode },
                    required: true,
                    duplicating: false,
                },
            ]
            : undefined

        const roles = await Role.findAll({
            where,
            attributes: ['id', 'name', 'roleType'],
            include,
            order: [
                ['name', 'ASC'],
                ['id', 'ASC'],
            ],
            limit: pageSize,
            subQuery: false,
        })

        return roles.map((r: any) => ({
            id: r.id,
            name: r.name,
            roleType: r.roleType,
        }))
    }
}

export const listRolesDropdownUseCase = new ListRolesDropdownUseCase()
