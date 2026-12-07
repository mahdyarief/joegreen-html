import { Transaction } from 'sequelize'
import { PRODUCT_MASTER } from '../../constants/AppConstants'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { productMasterDeleteGuardHelper } from './helpers'

/**
 * SoftDeleteProductMasterUseCase
 *
 * Soft-deletes one product master row after passing business reference guards.
 * The unique code is mutated so a new active product can reuse the original code.
 */
export class SoftDeleteProductMasterUseCase {
    async execute(id: string): Promise<void> {
        const { ProductMaster, sequelize } = DB_PRIMARY

        // Step 1: ensure the target product still exists as an active row.
        const product = await ProductMaster.findByPk(id)
        if (!product) {
            throw entityNotFound('ProductMaster')
        }

        // Step 2: enforce business guards before deleting.
        await productMasterDeleteGuardHelper.ensureProductMasterCanBeDeleted(product)

        // Step 3: mutate the unique code and mark the row deleted atomically.
        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.softDeleteWithUniqueMutation(
                product,
                [
                    {
                        field: 'code',
                        maxLength: PRODUCT_MASTER.FIELD_MAX_LENGTH.CODE,
                    },
                ],
                transaction
            )
        })
    }
}

export const softDeleteProductMasterUseCase = new SoftDeleteProductMasterUseCase()
