import { entityNotFound, conflictError, badRequest } from './ErrorHelper'
import { ACCOUNT, PermissionAudienceType } from '../constants/AppConstants'
import { Op } from 'sequelize'

/**
 * Validation Helper
 * Centralized business validation functions (Fail Fast principle)
 * Uses ErrorHelper for DRY error creation
 */

export const validationHelper = {
    /**
     * Ensure email is unique in accounts table
     * @throws ConflictError (409) if email already exists
     */
    async ensureEmailUnique(email: string, excludeId?: string): Promise<void> {
        const existing = await DB_PRIMARY.Account.findOne({
            where: { email },
        })

        if (existing && existing.id !== excludeId) {
            throw conflictError('email', email)
        }
    },

    /**
     * Ensure role exists and return role data
     * @throws NotFoundError (404) if role not found
     */
    async ensureRoleExists(roleId: string): Promise<{ id: string; name: string; roleType: string }> {
        const role = await DB_PRIMARY.Role.findByPk(roleId)

        if (!role) {
            throw entityNotFound('Role')
        }

        return { id: role.id, name: role.name, roleType: role.roleType }
    },

    /**
     * Get role type by role id
     * @throws NotFoundError (404) if role not found
     */
    async getRoleType(roleId: string): Promise<string> {
        const role = await DB_PRIMARY.Role.findByPk(roleId, {
            attributes: ['id', 'roleType'],
        })
        if (!role) {
            throw entityNotFound('Role')
        }
        return role.roleType
    },

    /**
     * Ensure customer exists
     * @throws NotFoundError (404) if customer not found
     */
    async ensureCustomerExists(customerId: string): Promise<void> {
        const customer = await DB_PRIMARY.Customer.findByPk(customerId)

        if (!customer) {
            throw entityNotFound('Customer')
        }
    },

    /**
     * Ensure company name is unique in customers table
     * @throws ConflictError (409) if company already exists
     */
    async ensureCompanyUnique(company: string, excludeId?: string): Promise<void> {
        const existing = await DB_PRIMARY.Customer.findOne({
            where: { company },
        })

        if (existing && existing.id !== excludeId) {
            throw conflictError('company', company)
        }
    },

    /**
     * Validate CustomerId based on role
     * - Customer roles: CustomerId required
     * - Non-customer roles: CustomerId must be null
     * @throws BadRequestError if validation fails
     */
    async validateCustomerIdForRole(roleId: string, customerId: string | null | undefined): Promise<string | null> {
        const roleType = await this.getRoleType(roleId)

        if (roleType === ACCOUNT.TYPE.EXTERNAL) {
            // Customer role - CustomerId required
            if (!customerId) {
                throw badRequest('CustomerIdRequired')
            }
            await this.ensureCustomerExists(customerId)
            return customerId
        } else {
            // Non-customer role - CustomerId must be null
            if (customerId) {
                throw badRequest('CustomerIdNotAllowed')
            }
            return null
        }
    },

    /**
     * Validate role category switch restriction
     * - Internal <-> Customer switch is NOT allowed
     * @throws BadRequestError if trying to switch between role categories
     */
    async validateRoleCategorySwitch(currentRoleId: string, newRoleId: string): Promise<void> {
        const [currentRoleType, newRoleType] = await Promise.all([
            this.getRoleType(currentRoleId),
            this.getRoleType(newRoleId),
        ])

        if (currentRoleType !== newRoleType) {
            throw badRequest('CannotSwitchRoleCategory')
        }
    },

    /**
     * Ensure all permission IDs exist and return records
     * @throws BadRequestError if any provided ID is invalid
     */
    async ensurePermissionsExist(permissionIds: string[]): Promise<Array<{ id: string; code: string; audience: PermissionAudienceType }>> {
        if (permissionIds.length === 0) return []

        const permissions = await DB_PRIMARY.Permission.findAll({
            where: { id: { [Op.in]: permissionIds } },
            attributes: ['id', 'code', 'audience'],
        })

        if (permissions.length !== new Set(permissionIds).size) {
            throw badRequest('Some permission IDs are invalid')
        }

        return permissions.map((p: any) => ({
            id: p.id,
            code: p.code,
            audience: p.audience,
        }))
    },

    /**
     * Ensure role name is unique
     * @throws ConflictError (409) if name already exists
     */
    async ensureRoleNameUnique(name: string, excludeId?: string): Promise<void> {
        const existing = await DB_PRIMARY.Role.findOne({
            where: { name },
        })

        if (existing && existing.id !== excludeId) {
            throw conflictError('name', name)
        }
    },
}
