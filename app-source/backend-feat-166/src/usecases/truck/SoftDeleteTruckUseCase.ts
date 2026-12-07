import { Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { truckBusinessRuleHelper } from './helpers'

/**
 * SoftDeleteTruckUseCase
 *
 * Soft-deletes one truck row after enforcing business delete guards.
 */
export class SoftDeleteTruckUseCase {
    async execute(id: string): Promise<void> {
        const { Truck, sequelize } = DB_PRIMARY

        // Step 1: ensure the target truck still exists as an active row.
        const truck = await Truck.findByPk(id)
        if (!truck) {
            throw entityNotFound('Truck')
        }

        // Step 2: enforce business guards before deleting.
        await truckBusinessRuleHelper.ensureTruckIsNotAssignedToOrders(truck.id)

        // Step 3: soft-delete atomically.
        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.softDeleteRecord(truck, transaction)
        })
    }
}

export const softDeleteTruckUseCase = new SoftDeleteTruckUseCase()
