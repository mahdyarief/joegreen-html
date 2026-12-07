import { Op, Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'

/**
 * RestoreProductMasterUseCase
 *
 * Restores one previously deleted product master row.
 */
export class RestoreProductMasterUseCase {
    async execute(id: string): Promise<void> {
        const { ProductMaster, sequelize } = DB_PRIMARY

        const product = await ProductMaster.findOne({
            where: {
                id,
                deletedAt: {
                    [Op.not]: null,
                },
            },
            paranoid: false,
        })

        if (!product) {
            throw entityNotFound('ProductMaster')
        }

        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.restoreRecord(product, transaction)
        })
    }
}

export const restoreProductMasterUseCase = new RestoreProductMasterUseCase()
