import { Op, Transaction } from 'sequelize'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'

/**
 * BulkRestoreRoleUseCase
 *
 * Restores multiple deleted roles by validating the requested ids first, then
 * executing one bulk restore inside a transaction.
 */
export class BulkRestoreRoleUseCase {
    async execute(input: unknown): Promise<{ count: number }> {
        // Step 1: validate the bulk payload.
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { Role, sequelize } = DB_PRIMARY

        // Step 2: fetch and validate deleted target roles before opening the transaction.
        const roles = await Role.findAll({
            where: {
                id: {
                    [Op.in]: dto.ids,
                },
                deletedAt: {
                    [Op.not]: null,
                },
            },
            paranoid: false,
        })

        if (roles.length !== dto.ids.length) {
            throw entityNotFound('Role')
        }

        await sequelize.transaction(async (transaction: Transaction) => {
            // Step 3: restore all validated rows in one bulk query.
            await softDeleteHelper.bulkRestoreByIds(Role, dto.ids, transaction)
        })

        return { count: dto.ids.length }
    }
}

export const bulkRestoreRoleUseCase = new BulkRestoreRoleUseCase()
