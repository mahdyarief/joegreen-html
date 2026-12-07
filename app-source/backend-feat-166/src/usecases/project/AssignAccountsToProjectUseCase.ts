/**
 * AssignAccountsToProjectUseCase - Assign accounts to a project
 * Add-only behavior (doesn't remove existing assignments)
 */
import { entityNotFound, validationError } from '../../helpers/ErrorHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { AssignAccountsSchema } from '../../schemas/ProjectSchema'
import { authHelper } from '../../helpers/AuthHelper'

export class AssignAccountsToProjectUseCase {
    async execute(projectId: string, input: unknown): Promise<{ assignedCount: number }> {
        // 1. Validate input
        const dto = validateAllOrThrow(AssignAccountsSchema, input)

        const { Project, Account, ProjectAccount } = DB_PRIMARY

        // 2. Get project (need CustomerId for validation)
        const project = await Project.findByPk(projectId, {
            attributes: ['id', 'CustomerId'],
        })

        if (!project) {
            throw entityNotFound('Project')
        }

        // 3. Validate all accounts belong to same customer
        const validAccounts = await Account.count({
            where: {
                id: dto.AccountIds,
                CustomerId: project.CustomerId,
            },
        })

        if (validAccounts !== dto.AccountIds.length) {
            throw validationError('Some accounts do not belong to the project customer')
        }

        // 4. Insert with ignoreDuplicates (add-only)
        await ProjectAccount.bulkCreate(
            dto.AccountIds.map(accountId => ({ ProjectId: projectId, AccountId: accountId })),
            { ignoreDuplicates: true }
        )

        // 5. Invalidate session for affected accounts (parallel)
        // AuthMiddleware will refresh from DB on next request
        await Promise.all(
            dto.AccountIds.map(accountId => authHelper.invalidateSession(accountId))
        )

        return { assignedCount: dto.AccountIds.length }
    }
}

// Singleton export
export const assignAccountsToProjectUseCase = new AssignAccountsToProjectUseCase()
