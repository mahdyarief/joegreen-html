import { Op, Transaction } from 'sequelize'
import { ProjectModel } from '../../models/ProjectModel'
import { PROJECT } from '../../constants/AppConstants'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { softDeleteHelper } from '../../helpers/SoftDeleteHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { bulkIdsSchema } from '../../schemas/CommonSchema'
import { projectDeleteGuardHelper } from './helpers/ProjectDeleteGuardHelper'

/**
 * BulkSoftDeleteProjectUseCase
 *
 * Soft-deletes multiple projects by validating targets first, then executing
 * one bulk SQL update that mutates the unique code and marks the rows deleted.
 */
export class BulkSoftDeleteProjectUseCase {
    async execute(input: unknown): Promise<{ count: number }> {
        const dto = validateAllOrThrow(bulkIdsSchema, input)
        const { Project, sequelize } = DB_PRIMARY

        const projects = await Project.findAll({
            where: {
                id: {
                    [Op.in]: dto.ids,
                },
            },
        })

        if (projects.length !== dto.ids.length) {
            throw entityNotFound('Project')
        }

        await projectDeleteGuardHelper.ensureProjectsAreNotAssignedToOrders(projects)
        await projectDeleteGuardHelper.ensureProjectsAreNotAssignedToAccounts(projects)

        await sequelize.transaction(async (transaction: Transaction) => {
            // Step 2: mutate unique project codes and mark the rows deleted in one query.
            await softDeleteHelper.bulkSoftDeleteById(
                Project.getTableName() as string,
                projects.map((project: ProjectModel) => ({
                    id: project.id,
                    values: {
                        code: softDeleteHelper.buildDeletedUniqueValue(
                            project.code,
                            PROJECT.FIELD_MAX_LENGTH.CODE
                        ),
                    },
                })),
                transaction
            )
        })

        return { count: dto.ids.length }
    }
}

export const bulkSoftDeleteProjectUseCase = new BulkSoftDeleteProjectUseCase()
