import { Op, Transaction } from 'sequelize'
import { PRODUCT_MASTER } from '../../constants/AppConstants'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { ProductMasterModel } from '../../models/ProductMasterModel'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'
import { productMasterDeleteGuardHelper } from './helpers'

/**
 * BulkSoftDeleteProductMasterUseCase
 *
 * Soft-deletes multiple product masters by validating all targets first,
 * enforcing business reference guards, then executing one bulk SQL update
 * that mutates the unique code and marks the rows deleted.
 */
export class BulkSoftDeleteProductMasterUseCase {
    async execute(input: unknown): Promise<{ count: number }> {
        // Step 1: validate the bulk payload.
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { ProductMaster, sequelize } = DB_PRIMARY

        // Step 2: load and validate all target products before opening the transaction.
        const products = await ProductMaster.findAll({
            where: {
                id: {
                    [Op.in]: dto.ids,
                },
            },
        })

        if (products.length !== dto.ids.length) {
            throw entityNotFound('ProductMaster')
        }

        // Step 3: enforce business guards before deleting.
        await productMasterDeleteGuardHelper.ensureProductMastersCanBeDeleted(products)

        await sequelize.transaction(async (transaction: Transaction) => {
            // Step 4: mutate unique product codes and mark the rows deleted in one query.
            await softDeleteHelper.bulkSoftDeleteById(
                ProductMaster.getTableName() as string,
                products.map((product: ProductMasterModel) => ({
                    id: product.id,
                    values: {
                        code: softDeleteHelper.buildDeletedUniqueValue(
                            product.code,
                            PRODUCT_MASTER.FIELD_MAX_LENGTH.CODE
                        ),
                    },
                })),
                transaction
            )
        })

        return { count: dto.ids.length }
    }
}

export const bulkSoftDeleteProductMasterUseCase = new BulkSoftDeleteProductMasterUseCase()
