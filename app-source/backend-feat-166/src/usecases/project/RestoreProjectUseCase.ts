import { Op, Transaction } from 'sequelize'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'

/**
 * RestoreProjectUseCase
 *
 * Restores one previously deleted project row.
 */
export class RestoreProjectUseCase {
    async execute(id: string): Promise<void> {
        const { Project, sequelize } = DB_PRIMARY

        const project = await Project.findOne({
            where: {
                id,
                deletedAt: {
                    [Op.not]: null,
                },
            },
            paranoid: false,
        })

        if (!project) {
            throw entityNotFound('Project')
        }

        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.restoreRecord(project, transaction)
        })
    }
}

export const restoreProjectUseCase = new RestoreProjectUseCase()
