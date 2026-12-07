import { Transaction } from 'sequelize'
import { ROLE } from '../../constants/AppConstants'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { roleDeleteGuardHelper } from './helpers/RoleDeleteGuardHelper'

/**
 * SoftDeleteRoleUseCase
 *
 * Soft-deletes one role and mutates its unique name to free the active
 * namespace for future roles.
 */
export class SoftDeleteRoleUseCase {
    async execute(id: string): Promise<void> {
        const { Role, sequelize } = DB_PRIMARY

        // Step 1: ensure the role exists as an active row.
        const role = await Role.findByPk(id)
        if (!role) {
            throw entityNotFound('Role')
        }

        // Step 2: enforce business guards before mutating/deleting.
        roleDeleteGuardHelper.ensureRoleIsNotProtected(role)
        await roleDeleteGuardHelper.ensureRoleIsNotAssigned(role.id)

        // Step 3: mutate unique fields and soft-delete atomically.
        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.softDeleteWithUniqueMutation(role, [
                { field: 'name', maxLength: ROLE.FIELD_MAX_LENGTH.NAME },
            ], transaction)
        })
    }
}

export const softDeleteRoleUseCase = new SoftDeleteRoleUseCase()
