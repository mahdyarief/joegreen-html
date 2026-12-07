import { Op, Transaction } from 'sequelize'
import { ROLE } from '../../constants/AppConstants'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { RoleModel } from '../../models/RoleModel'
import { roleDeleteGuardHelper } from './helpers/RoleDeleteGuardHelper'

/**
 * BulkSoftDeleteRoleUseCase
 *
 * Soft-deletes multiple roles by validating targets first, then executing one
 * bulk SQL update that mutates the unique field and marks the rows deleted.
 */
export class BulkSoftDeleteRoleUseCase {
    async execute(input: unknown): Promise<{ count: number }> {
        // Step 1: validate the bulk payload.
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { Role, sequelize } = DB_PRIMARY

        // Step 2: load and validate all target roles before opening the transaction.
        const roles = await Role.findAll({
            where: {
                id: {
                    [Op.in]: dto.ids,
                },
            },
        })

        if (roles.length !== dto.ids.length) {
            throw entityNotFound('Role')
        }

        // Step 3: enforce business guards before mutating/deleting.
        roleDeleteGuardHelper.ensureRolesAreNotProtected(roles)
        await roleDeleteGuardHelper.ensureRolesAreNotAssigned(dto.ids)

        await sequelize.transaction(async (transaction: Transaction) => {
            // Step 4: mutate all role names and mark the rows deleted in one query.
            await softDeleteHelper.bulkSoftDeleteById(Role.getTableName() as string, roles.map((role: RoleModel) => ({
                id: role.id,
                values: {
                    name: softDeleteHelper.buildDeletedUniqueValue(role.name, ROLE.FIELD_MAX_LENGTH.NAME),
                },
            })), transaction)
        })

        return { count: dto.ids.length }
    }
}

export const bulkSoftDeleteRoleUseCase = new BulkSoftDeleteRoleUseCase()
