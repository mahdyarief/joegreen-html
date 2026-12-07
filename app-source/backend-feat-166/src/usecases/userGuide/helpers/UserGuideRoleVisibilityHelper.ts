import { Op } from 'sequelize'
import { PERMISSION_CODE } from '../../../constants/permissions'
import { badRequest, entityNotFound } from '../../../helpers/ErrorHelper'

/** Validates the complete visibility role set with one role-permission query. */
export const userGuideRoleVisibilityHelper = {
    async ensureEligible(roleIds: string[]): Promise<void> {
        if (roleIds.length === 0) return

        const { Role, Permission } = DB_PRIMARY
        const roles = await Role.findAll({
            where: { id: { [Op.in]: roleIds } },
            paranoid: false,
            attributes: ['id', 'deletedAt'],
            include: [
                {
                    model: Permission,
                    as: 'Permissions',
                    attributes: ['id'],
                    through: { attributes: [] },
                    where: { code: PERMISSION_CODE.SETTINGS.USER_GUIDE.READ },
                    required: false,
                    duplicating: false,
                },
            ],
            subQuery: false,
        })

        const activeRoles = roles.filter((role: any) => !role.deletedAt)
        if (activeRoles.length !== roleIds.length) {
            throw entityNotFound('Role')
        }

        if (activeRoles.some((role: any) => (role.Permissions || []).length === 0)) {
            throw badRequest('UserGuideVisibleRoleRequiresReadPermission')
        }
    },
}
