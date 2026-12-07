import { Op, Transaction } from 'sequelize'
import { ACCOUNT } from '../../constants/AppConstants'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { authHelper } from '../../helpers/AuthHelper'
import { CacheManager, CACHE_ENTITY, tagDetail } from '../../helpers/cache'
import { AccountModel } from '../../models/AccountModel'
import { accountDeleteGuardHelper } from './helpers/AccountDeleteGuardHelper'

/**
 * BulkSoftDeleteAccountUseCase
 *
 * Soft-deletes multiple accounts by validating targets first, then executing
 * one bulk SQL update that mutates the unique field and marks the rows deleted.
 * Cached auth state is cleared after commit.
 */
export class BulkSoftDeleteAccountUseCase {
    async execute(input: unknown, actorAccountId: string): Promise<{ count: number }> {
        // Step 1: validate the bulk payload.
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { Account, sequelize } = DB_PRIMARY

        // Step 2: load and validate all target accounts before opening the transaction.
        const accounts = await Account.findAll({
            where: {
                id: {
                    [Op.in]: dto.ids,
                },
            },
        })

        if (accounts.length !== dto.ids.length) {
            throw entityNotFound('Account')
        }

        // Step 3: enforce business guards before mutating/deleting.
        accountDeleteGuardHelper.ensureAccountsDoNotIncludeSelf(accounts, actorAccountId)
        accountDeleteGuardHelper.ensureAccountsAreNotProtected(accounts)

        await sequelize.transaction(async (transaction: Transaction) => {
            // Step 4: mutate all account emails and mark the rows deleted in one query.
            await softDeleteHelper.bulkSoftDeleteById(Account.getTableName() as string, accounts.map((account: AccountModel) => ({
                id: account.id,
                values: {
                    email: softDeleteHelper.buildDeletedUniqueValue(account.email, ACCOUNT.FIELD_MAX_LENGTH.EMAIL),
                },
            })), transaction)
        })

        // Step 5: clear cached auth state after commit.
        await Promise.all([
            ...dto.ids.map((id) => authHelper.invalidateUserSession(id)),
            CacheManager.invalidateByTags(dto.ids.map((id) => tagDetail(CACHE_ENTITY.auth, id))),
        ])

        return { count: dto.ids.length }
    }
}

export const bulkSoftDeleteAccountUseCase = new BulkSoftDeleteAccountUseCase()
