import { Op, Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'

/**
 * RestoreTruckUseCase
 *
 * Restores one previously deleted truck row.
 * Restore stays technical in the current phase and relies on DB uniqueness
 * if a conflicting active truck configuration already exists.
 */
export class RestoreTruckUseCase {
    async execute(id: string): Promise<void> {
        const { Truck, sequelize } = DB_PRIMARY

        // Step 1: ensure the target truck exists as a deleted row.
        const truck = await Truck.findOne({
            where: {
                id,
                deletedAt: {
                    [Op.not]: null,
                },
            },
            paranoid: false,
        })

        if (!truck) {
            throw entityNotFound('Truck')
        }

        // Step 2: restore atomically.
        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.restoreRecord(truck, transaction)
        })
    }
}

export const restoreTruckUseCase = new RestoreTruckUseCase()
