import { Transaction } from 'sequelize'
import { PROJECT } from '../../constants/AppConstants'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { projectDeleteGuardHelper } from './helpers/ProjectDeleteGuardHelper'

/**
 * SoftDeleteProjectUseCase
 *
 * Soft-deletes one project row and mutates its unique code so a new active
 * project can reuse the original code.
 */
export class SoftDeleteProjectUseCase {
    async execute(id: string): Promise<void> {
        const { Project, sequelize } = DB_PRIMARY

        const project = await Project.findByPk(id)
        if (!project) {
            throw entityNotFound('Project')
        }

        await projectDeleteGuardHelper.ensureProjectIsNotAssignedToOrders(project.id)
        await projectDeleteGuardHelper.ensureProjectIsNotAssignedToAccounts(project.id)

        // Step 2: mutate the unique code and soft-delete atomically.
        await sequelize.transaction(async (transaction: Transaction) => {
            await softDeleteHelper.softDeleteWithUniqueMutation(
                project,
                [
                    {
                        field: 'code',
                        maxLength: PROJECT.FIELD_MAX_LENGTH.CODE,
                    },
                ],
                transaction
            )
        })
    }
}

export const softDeleteProjectUseCase = new SoftDeleteProjectUseCase()
