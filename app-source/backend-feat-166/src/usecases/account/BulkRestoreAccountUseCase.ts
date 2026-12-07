import { Op, Transaction } from 'sequelize'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { authHelper } from '../../helpers/AuthHelper'
import { CacheManager, CACHE_ENTITY, tagDetail } from '../../helpers/cache'

/**
 * BulkRestoreAccountUseCase
 *
 * Restores multiple deleted accounts by validating the requested ids first,
 * then executing one bulk restore inside a transaction. Cached auth state is
 * refreshed after commit.
 */
export class BulkRestoreAccountUseCase {
    async execute(input: unknown): Promise<{ count: number }> {
        // Step 1: validate the bulk payload.
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { Account, sequelize } = DB_PRIMARY

        // Step 2: fetch and validate deleted target accounts before opening the transaction.
        const accounts = await Account.findAll({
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

        if (accounts.length !== dto.ids.length) {
            throw entityNotFound('Account')
        }

        await sequelize.transaction(async (transaction: Transaction) => {
            // Step 3: restore all validated rows in one bulk query.
            await softDeleteHelper.bulkRestoreByIds(Account, dto.ids, transaction)
        })

        // Step 4: clear cached auth state after commit.
        await Promise.all([
            ...dto.ids.map((id) => authHelper.invalidateUserSession(id)),
            CacheManager.invalidateByTags(dto.ids.map((id) => tagDetail(CACHE_ENTITY.auth, id))),
        ])

        return { count: dto.ids.length }
    }
}

export const bulkRestoreAccountUseCase = new BulkRestoreAccountUseCase()
