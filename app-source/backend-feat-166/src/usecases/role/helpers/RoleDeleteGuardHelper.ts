import { Op } from 'sequelize'
import { ROLE_ID } from '../../../constants/AppConstants'
import { badRequest } from '../../../helpers/ErrorHelper'
import { RoleModel } from '../../../models/RoleModel'

const PROTECTED_ROLE_DELETE_KEY = 'ProtectedRoleCannotBeDeleted'
const ROLE_ASSIGNED_DELETE_KEY = 'RoleStillAssignedToAccounts'

/**
 * RoleDeleteGuardHelper
 *
 * Encapsulates business guards that must pass before a role can be soft-deleted.
 */
export class RoleDeleteGuardHelper {
    /**
     * Determine whether the role is protected from deletion.
     */
    isProtectedRole(role: Pick<RoleModel, 'id'>): boolean {
        return role.id === ROLE_ID.ADMIN
    }

    /**
     * Fail when the target role is protected.
     */
    ensureRoleIsNotProtected(role: Pick<RoleModel, 'id'>): void {
        if (this.isProtectedRole(role)) {
            throw badRequest(PROTECTED_ROLE_DELETE_KEY)
        }
    }

    /**
     * Fail when the target role is still assigned to at least one account.
     */
    async ensureRoleIsNotAssigned(roleId: string): Promise<void> {
        const existingAccount = await DB_PRIMARY.Account.findOne({
            where: {
                RoleId: roleId,
            },
            attributes: ['id'],
        })

        if (existingAccount) {
            throw badRequest(ROLE_ASSIGNED_DELETE_KEY)
        }
    }

    /**
     * Fail when any target role is protected.
     */
    ensureRolesAreNotProtected(roles: Array<Pick<RoleModel, 'id'>>): void {
        if (roles.some((role) => this.isProtectedRole(role))) {
            throw badRequest(PROTECTED_ROLE_DELETE_KEY)
        }
    }

    /**
     * Fail when any target role is still assigned to at least one account.
     */
    async ensureRolesAreNotAssigned(roleIds: string[]): Promise<void> {
        const existingAccount = await DB_PRIMARY.Account.findOne({
            where: {
                RoleId: {
                    [Op.in]: roleIds,
                },
            },
            attributes: ['id'],
        })

        if (existingAccount) {
            throw badRequest(ROLE_ASSIGNED_DELETE_KEY)
        }
    }
}

export const roleDeleteGuardHelper = new RoleDeleteGuardHelper()
