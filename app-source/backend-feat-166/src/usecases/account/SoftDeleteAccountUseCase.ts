import { Transaction } from 'sequelize'
import { ACCOUNT } from '../../constants/AppConstants'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { authHelper } from '../../helpers/AuthHelper'
import { CacheManager, CACHE_ENTITY, tagDetail } from '../../helpers/cache'
import { accountDeleteGuardHelper } from './helpers/AccountDeleteGuardHelper'

/**
 * SoftDeleteAccountUseCase
 *
 * Soft-deletes one account, releases its unique email, and invalidates cached
 * auth state so the deleted account can no longer operate.
 */
export class SoftDeleteAccountUseCase {
    async execute(id: string, actorAccountId: string): Promise<void> {
        const { Account, sequelize } = DB_PRIMARY

        // Step 1: ensure the account exists as an active row.
        const account = await Account.findByPk(id)
        if (!account) {
            throw entityNotFound('Account')
        }

        // Step 2: enforce business guards before mutating/deleting.
        accountDeleteGuardHelper.ensureNotSelfDelete(account.id, actorAccountId)
        accountDeleteGuardHelper.ensureAccountIsNotProtected(account)

        // Step 3: mutate unique fields and soft-delete atomically.
        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.softDeleteWithUniqueMutation(account, [
                { field: 'email', maxLength: ACCOUNT.FIELD_MAX_LENGTH.EMAIL },
            ], transaction)
        })

        // Step 4: invalidate cached auth state after the transaction succeeds.
        await Promise.all([
            authHelper.invalidateUserSession(id),
            CacheManager.invalidateByTags([tagDetail(CACHE_ENTITY.auth, id)]),
        ])
    }
}

export const softDeleteAccountUseCase = new SoftDeleteAccountUseCase()
