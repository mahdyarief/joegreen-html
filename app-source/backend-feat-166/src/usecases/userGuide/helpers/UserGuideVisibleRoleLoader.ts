import { Op } from 'sequelize'
import type { AccountType } from '../../../constants/AppConstants'

export interface UserGuideVisibleRoleResult {
    id: string
    name: string
    roleType: AccountType
}

/** Loads active mapped roles for a bounded guide set with one query. */
export const loadUserGuideVisibleRoles = async (
    userGuideIds: string[]
): Promise<Map<string, UserGuideVisibleRoleResult[]>> => {
    const rolesByGuideId = new Map<string, UserGuideVisibleRoleResult[]>()
    if (userGuideIds.length === 0) return rolesByGuideId

    const { UserGuideRole, Role } = DB_PRIMARY
    const mappings = await UserGuideRole.findAll({
        where: { UserGuideId: { [Op.in]: userGuideIds } },
        attributes: ['UserGuideId'],
        include: [
            {
                model: Role,
                as: 'Role',
                attributes: ['id', 'name', 'roleType'],
                required: true,
            },
        ],
        order: [
            [{ model: Role, as: 'Role' }, 'name', 'ASC'],
            [{ model: Role, as: 'Role' }, 'id', 'ASC'],
        ],
    })

    for (const mapping of mappings) {
        if (!mapping.Role) continue

        const roles = rolesByGuideId.get(mapping.UserGuideId) || []
        roles.push({
            id: mapping.Role.id,
            name: mapping.Role.name,
            roleType: mapping.Role.roleType,
        })
        rolesByGuideId.set(mapping.UserGuideId, roles)
    }

    return rolesByGuideId
}
