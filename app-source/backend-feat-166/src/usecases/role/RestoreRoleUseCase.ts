import { Op, Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'

/**
 * RestoreRoleUseCase
 *
 * Restores one previously deleted role.
 */
export class RestoreRoleUseCase {
    async execute(id: string): Promise<void> {
        const { Role, sequelize } = DB_PRIMARY

        // Step 1: load the deleted role from the full dataset.
        const role = await Role.findOne({
            where: {
                id,
                deletedAt: {
                    [Op.not]: null,
                },
            },
            paranoid: false,
        })

        if (!role) {
            throw entityNotFound('Role')
        }

        // Step 2: restore the row in a transaction.
        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.restoreRecord(role, transaction)
        })
    }
}

export const restoreRoleUseCase = new RestoreRoleUseCase()
