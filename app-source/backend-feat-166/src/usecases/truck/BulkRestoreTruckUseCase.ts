import { Op, Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'

/**
 * BulkRestoreTruckUseCase
 *
 * Restores multiple deleted trucks by validating the requested ids first,
 * then executing one bulk restore inside a transaction.
 * In the current phase, restore remains technical and any duplicate
 * configuration conflict is left to the database unique constraint.
 */
export class BulkRestoreTruckUseCase {
    async execute(input: unknown): Promise<{ count: number }> {
        // Step 1: validate the bulk payload.
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { Truck, sequelize } = DB_PRIMARY

        // Step 2: fetch and validate deleted target trucks before opening the transaction.
        const trucks = await Truck.findAll({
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

        if (trucks.length !== dto.ids.length) {
            throw entityNotFound('Truck')
        }

        await sequelize.transaction(async (transaction: Transaction) => {
            // Step 3: restore all validated rows in one bulk query.
            await softDeleteHelper.bulkRestoreByIds(Truck, dto.ids, transaction)
        })

        return { count: dto.ids.length }
    }
}

export const bulkRestoreTruckUseCase = new BulkRestoreTruckUseCase()
