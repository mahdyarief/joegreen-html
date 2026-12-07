/**
 * SetContextUseCase - Set active project for customer user
 * Validates project assignment before setting
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { badRequest } from '../../helpers/ErrorHelper'
import { authHelper } from '../../helpers/AuthHelper'
import { SetContextSchema } from '../../schemas/AuthSchema'
import { isExternalAccount } from '../../helpers/AuthContextHelper'

interface SetContextResult {
    activeProject: {
        id: string
        code: string
        name: string
        bsoStatus: string
    }
}

export class SetContextUseCase {
    async execute(userId: string, input: unknown): Promise<SetContextResult> {
        // 1. Validate input
        const dto = validateAllOrThrow(SetContextSchema, input)

        const { Account, Project, ProjectAccount } = DB_PRIMARY

        // 2. Get account to verify customer account
        const account = await Account.findByPk(userId, {
            attributes: ['id', 'CustomerId'],
        })

        // Only customer/external accounts (CustomerId != null) can set active project context.
        if (!account || !isExternalAccount(account)) {
            throw badRequest('InvalidProjectSelection')
        }

        // 3. Validate project assignment and project is ACTIVE
        const assignment = await ProjectAccount.findOne({
            where: {
                AccountId: userId,
                ProjectId: dto.ProjectId,
            },
            include: [{
                model: Project,
                as: 'Project',
                attributes: ['id', 'code', 'name', 'bsoStatus'],
                where: { status: 'ACTIVE' },
                required: true,
            }],
        })

        if (!assignment || !assignment.Project) {
            throw badRequest('InvalidProjectSelection')
        }

        // 4. Set active project in context (only context key, not session)
        await authHelper.setActiveProject(userId, dto.ProjectId)

        // 5. Return active project info
        return {
            activeProject: {
                id: assignment.Project.id,
                code: assignment.Project.code,
                name: assignment.Project.name,
                bsoStatus: assignment.Project.bsoStatus,
            },
        }
    }
}

export const setContextUseCase = new SetContextUseCase()
