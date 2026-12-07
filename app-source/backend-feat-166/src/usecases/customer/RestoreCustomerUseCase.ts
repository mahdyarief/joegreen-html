import { Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'

/**
 * RestoreCustomerUseCase
 *
 * Restores one previously soft-deleted customer.
 */
export class RestoreCustomerUseCase {
    async execute(id: string): Promise<void> {
        const { Customer, sequelize } = DB_PRIMARY

        // Step 1: load the record from the full dataset, including deleted rows.
        const customer = await Customer.findOne({
            where: {
                id,
            },
            paranoid: false,
        })

        if (!customer || !customer.deletedAt) {
            throw entityNotFound('Customer')
        }

        // Step 2: restore inside a transaction for consistency.
        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.restoreRecord(customer, transaction)
        })
    }
}

export const restoreCustomerUseCase = new RestoreCustomerUseCase()
