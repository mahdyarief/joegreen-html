import { Op, Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'
import { truckBusinessRuleHelper } from './helpers'
import { TruckModel } from '../../models/TruckModel'

/**
 * BulkSoftDeleteTruckUseCase
 *
 * Soft-deletes multiple trucks by validating targets first, then executing
 * one bulk delete inside a transaction after enforcing business delete guards.
 */
export class BulkSoftDeleteTruckUseCase {
    async execute(input: unknown): Promise<{ count: number }> {
        // Step 1: validate the bulk payload.
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { Truck, sequelize } = DB_PRIMARY

        // Step 2: load and validate all target trucks before opening the transaction.
        const trucks = await Truck.findAll({
            where: {
                id: {
                    [Op.in]: dto.ids,
                },
            },
        })

        if (trucks.length !== dto.ids.length) {
            throw entityNotFound('Truck')
        }

        // Step 3: enforce business guards before deleting.
        await truckBusinessRuleHelper.ensureTrucksAreNotAssignedToOrders(
            trucks.map((truck: TruckModel) => truck.id)
        )

        await sequelize.transaction(async (transaction: Transaction) => {
            // Step 4: soft-delete all validated rows in one paranoid bulk query.
            await Truck.destroy({
                where: {
                    id: {
                        [Op.in]: dto.ids,
                    },
                },
                transaction,
            })
        })

        return { count: dto.ids.length }
    }
}

export const bulkSoftDeleteTruckUseCase = new BulkSoftDeleteTruckUseCase()
