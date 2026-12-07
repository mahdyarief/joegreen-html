import { Op, Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'

/**
 * BulkRestoreProductMasterUseCase
 *
 * Restores multiple deleted product masters by validating the requested ids
 * first, then executing one bulk restore inside a transaction.
 */
export class BulkRestoreProductMasterUseCase {
    async execute(input: unknown): Promise<{ count: number }> {
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { ProductMaster, sequelize } = DB_PRIMARY

        const products = await ProductMaster.findAll({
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

        if (products.length !== dto.ids.length) {
            throw entityNotFound('ProductMaster')
        }

        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.bulkRestoreByIds(ProductMaster, dto.ids, transaction)
        })

        return { count: dto.ids.length }
    }
}

export const bulkRestoreProductMasterUseCase = new BulkRestoreProductMasterUseCase()
