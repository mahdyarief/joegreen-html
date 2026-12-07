/**
 * GetProfileUseCase - Get current user profile
 * Reads projects from session cache for consistency
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import { authHelper, ProjectInfo } from '../../helpers/AuthHelper'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { projectSummaryCacheHelper, type SelfCollectionMode } from '../project/helpers'

/**
 * Profile payload for the currently selected project context.
 */
interface ActiveProjectInfo extends ProjectInfo {
    siteAddress?: string | null
    postalCode?: string | null
    shipToContact?: string | null
    selfCollectionMode?: SelfCollectionMode
}

interface ProfileResult {
    id: string
    email: string
    fullName: string
    status: string
    Role: {
        id: string
        name: string
    }
    Customer?: {
        id: string
        registrationNumber: string
        company: string
        name: string
        phone: string | null
    }
    // Project context fields
    projects: ProjectInfo[]
    activeProject: ActiveProjectInfo | null
    projectContextRequired: boolean
}

export class GetProfileUseCase {
    /**
     * Load current user profile and enrich the active project with
     * self-collection capability summary.
     */
    async execute(userId: string): Promise<ProfileResult> {
        const { Account, Role, Customer } = DB_PRIMARY

        // Find account with Role and Customer (1:1)
        const account = await Account.findByPk(userId, {
            attributes: ['id', 'email', 'fullName', 'status', 'RoleId', 'CustomerId'],
            include: [
                {
                    model: Role,
                    as: 'Role',
                    required: true,
                    attributes: ['id', 'name'],
                },
                {
                    model: Customer,
                    as: 'Customer',
                    required: false,
                    attributes: ['id', 'registrationNumber', 'company', 'name', 'phone'],
                },
            ],
        })

        if (!account) {
            throw entityNotFound('Account')
        }

        // Get session and context from cache
        const { session, context } = await authHelper.getFullUserState(userId)
        // CustomerId marks external/customer account for project context behavior.
        const isCustomer = isExternalAccount(account)

        // Get projects from session (single source of truth)
        const projects: ProjectInfo[] = session?.projects || []

        // Get active project from context and enrich it from cached project summary.
        let activeProject: ActiveProjectInfo | null = null
        if (context?.activeProjectId) {
            const sessionProject = projects.find(p => p.id === context.activeProjectId) || null

            if (sessionProject) {
                activeProject = await projectSummaryCacheHelper.getById(sessionProject.id)
            }
        }

        // Derive projectContextRequired
        const projectContextRequired = isCustomer && !activeProject

        const result: ProfileResult = {
            id: account.id,
            email: account.email,
            fullName: account.fullName,
            status: account.status,
            Role: {
                id: account.Role!.id,
                name: account.Role!.name,
            },
            projects,
            activeProject,
            projectContextRequired,
        }

        // Include Customer data if exists
        if (account.Customer) {
            result.Customer = {
                id: account.Customer.id,
                registrationNumber: account.Customer.registrationNumber,
                company: account.Customer.company,
                name: account.Customer.name,
                phone: account.Customer.phone,
            }
        }

        return result
    }
}

export const getProfileUseCase = new GetProfileUseCase()
