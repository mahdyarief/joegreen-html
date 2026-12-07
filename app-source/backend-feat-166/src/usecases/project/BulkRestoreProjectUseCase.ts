import { Op, Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'

/**
 * BulkRestoreProjectUseCase
 *
 * Restores multiple deleted projects by validating the requested ids first,
 * then executing one bulk restore inside a transaction.
 */
export class BulkRestoreProjectUseCase {
    async execute(input: unknown): Promise<{ count: number }> {
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { Project, sequelize } = DB_PRIMARY

        const projects = await Project.findAll({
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

        if (projects.length !== dto.ids.length) {
            throw entityNotFound('Project')
        }

        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.bulkRestoreByIds(Project, dto.ids, transaction)
        })

        return { count: dto.ids.length }
    }
}

export const bulkRestoreProjectUseCase = new BulkRestoreProjectUseCase()
