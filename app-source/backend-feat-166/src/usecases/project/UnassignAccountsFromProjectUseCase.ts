/**
 * UnassignAccountsFromProjectUseCase - Unassign accounts from a project
 * Remove-only behavior (doesn't add assignments)
 */
import { entityNotFound, validationError } from '../../helpers/ErrorHelper'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { UnassignAccountsSchema } from '../../schemas/ProjectSchema'
import { authHelper } from '../../helpers/AuthHelper'

export class UnassignAccountsFromProjectUseCase {
    async execute(projectId: string, input: unknown): Promise<{ removedCount: number }> {
        // 1. Validate input
        const dto = validateAllOrThrow(UnassignAccountsSchema, input)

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

        // 4. Remove assignments
        const removedCount = await ProjectAccount.destroy({
            where: {
                ProjectId: projectId,
                AccountId: dto.AccountIds,
            },
        })

        // 5. Invalidate session + clear context if active project was removed (parallel)
        // AuthMiddleware will refresh from DB on next request
        await Promise.all(
            dto.AccountIds.map(async (accountId) => {
                await authHelper.invalidateSession(accountId)
                const context = await authHelper.getUserContext(accountId)
                if (context?.activeProjectId && dto.AccountIds.includes(accountId) && context.activeProjectId) {
                    if (context.activeProjectId === projectId) {
                        await authHelper.invalidateContext(accountId)
                    }
                }
            })
        )

        return { removedCount }
    }
}

// Singleton export
export const unassignAccountsFromProjectUseCase = new UnassignAccountsFromProjectUseCase()
