/**
 * LoginUseCase - Authenticate user and generate JWT
 */
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { LoginSchema } from '../../schemas/AuthSchema'
import { passwordHelper } from '../../helpers/PasswordHelper'
import { authHelper, ProjectInfo } from '../../helpers/AuthHelper'
import { badRequest } from '../../helpers/ErrorHelper'
import { STATUS } from '../../constants/AppConstants'
import { isExternalAccount } from '../../helpers/AuthContextHelper'

interface LoginResult {
    accessToken: string
    expiresIn: number
    user: {
        id: string
        email: string
        fullName: string
        RoleId: string
        roleName: string
    }
    context: {
        projectContextRequired: boolean
    }
}

export class LoginUseCase {
    async execute(input: unknown): Promise<LoginResult> {
        // 1. Validate input
        const dto = validateAllOrThrow(LoginSchema, input)

        const { Account, Role, Project, ProjectAccount } = DB_PRIMARY

        // 2. Find account by email (include password for verification)
        const account = await Account.scope('withPassword').findOne({
            where: { email: dto.email },
            include: [{ model: Role, as: 'Role' }],
        })

        // 3. Validate credentials
        if (!account) {
            throw badRequest('InvalidCredentials')
        }

        const isPasswordValid = await passwordHelper.verify(dto.password, account.password)
        if (!isPasswordValid) {
            throw badRequest('InvalidCredentials')
        }

        // 4. Check account status
        if (account.status !== STATUS.ACTIVE) {
            throw badRequest('AccountInactive')
        }

        // 5. Generate JWT token
        const accessToken = authHelper.generateToken(account.id)
        const expiresIn = Math.floor(authHelper.getTokenExpiryMs() / 1000)

        // 6. Determine external/customer user by CustomerId presence.
        // In auth-context flow, CustomerId is the source of truth for project-scoped users.
        const isCustomer = isExternalAccount(account)
        let projects: ProjectInfo[] = []

        if (isCustomer) {
            const assignments = await ProjectAccount.findAll({
                where: { AccountId: account.id },
                attributes: ['ProjectId'],
                include: [{
                    model: Project,
                    as: 'Project',
                    attributes: ['id', 'code', 'name', 'bsoStatus'],
                    where: { status: 'ACTIVE' },
                    required: true,
                }],
            })
            projects = assignments
                .filter((a: any) => a.Project)
                .map((a: any) => ({
                    id: a.Project.id,
                    code: a.Project.code,
                    name: a.Project.name,
                    bsoStatus: a.Project.bsoStatus,
                }))
        }

        // 7. Block login for customer with 0 projects
        if (isCustomer && projects.length === 0) {
            throw badRequest('NoProjectAssigned')
        }

        // 8. Cache session (auth data)
        await authHelper.setUserSession(account.id, {
            status: account.status,
            RoleId: account.RoleId,
            roleName: account.Role?.name || '',
            CustomerId: account.CustomerId || undefined,
            projects,
        })

        // 9. Handle context based on project count
        let projectContextRequired = false

        if (isCustomer) {
            if (projects.length === 1) {
                // Auto-select single project
                await authHelper.setActiveProject(account.id, projects[0].id)
                projectContextRequired = false
            } else {
                // Multi-project: clear context, require selection
                await authHelper.invalidateContext(account.id)
                projectContextRequired = true
            }
        } else {
            // Non-customer: clear context
            await authHelper.invalidateContext(account.id)
        }

        // 10. Return token and user info
        return {
            accessToken,
            expiresIn,
            user: {
                id: account.id,
                email: account.email,
                fullName: account.fullName,
                RoleId: account.RoleId,
                roleName: account.Role?.name || '',
            },
            context: {
                projectContextRequired,
            },
        }
    }
}

export const loginUseCase = new LoginUseCase()
