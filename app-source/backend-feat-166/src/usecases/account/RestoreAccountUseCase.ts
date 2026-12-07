import { Op, Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { authHelper } from '../../helpers/AuthHelper'
import { CacheManager, CACHE_ENTITY, tagDetail } from '../../helpers/cache'

/**
 * RestoreAccountUseCase
 *
 * Restores one previously deleted account and invalidates cached auth state.
 */
export class RestoreAccountUseCase {
    async execute(id: string): Promise<void> {
        const { Account, sequelize } = DB_PRIMARY

        // Step 1: load the deleted account explicitly from the full dataset.
        const account = await Account.findOne({
            where: {
                id,
                deletedAt: {
                    [Op.not]: null,
                },
            },
            paranoid: false,
        })

        if (!account) {
            throw entityNotFound('Account')
        }

        // Step 2: restore the row in a transaction.
        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.restoreRecord(account, transaction)
        })

        // Step 3: clear cached auth state after restore.
        await Promise.all([
            authHelper.invalidateUserSession(id),
            CacheManager.invalidateByTags([tagDetail(CACHE_ENTITY.auth, id)]),
        ])
    }
}

export const restoreAccountUseCase = new RestoreAccountUseCase()
