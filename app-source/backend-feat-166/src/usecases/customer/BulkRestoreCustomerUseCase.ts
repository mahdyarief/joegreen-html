import { Op, Transaction } from 'sequelize'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'

/**
 * BulkRestoreCustomerUseCase
 *
 * Restores multiple deleted customers by validating the requested ids first,
 * then executing one bulk restore inside a transaction.
 */
export class BulkRestoreCustomerUseCase {
    async execute(input: unknown): Promise<{ count: number }> {
        // Step 1: validate the bulk payload.
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { Customer, sequelize } = DB_PRIMARY

        // Step 2: fetch and validate deleted target customers before opening the transaction.
        const customers = await Customer.findAll({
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

        if (customers.length !== dto.ids.length) {
            throw entityNotFound('Customer')
        }

        await sequelize.transaction(async (transaction: Transaction) => {
            // Step 3: restore all validated rows in one bulk query.
            await softDeleteHelper.bulkRestoreByIds(Customer, dto.ids, transaction)
        })

        return { count: dto.ids.length }
    }
}

export const bulkRestoreCustomerUseCase = new BulkRestoreCustomerUseCase()
