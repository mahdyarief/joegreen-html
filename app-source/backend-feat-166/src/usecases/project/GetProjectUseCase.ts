/**
 * GetProjectUseCase - Get project by ID with Customer info, accountCount, and Accounts
 */
import { entityNotFound } from '../../helpers/ErrorHelper'
import { ProjectModel } from '../../models/ProjectModel'
import { PRODUCT_MASTER } from '../../constants/AppConstants'
import { DeletedScopeType, DELETED_SCOPE } from '../../schemas/CommonSchema'
import { projectSummaryCacheHelper } from './helpers/ProjectSummaryCacheHelper'

export class GetProjectUseCase {
    /**
     * Returns project detail with customer, account metadata, and self-collection summary.
     */
    async execute(id: string, deletedScope: DeletedScopeType = DELETED_SCOPE.ACTIVE): Promise<ProjectModel> {
        const {
            Project,
            Customer,
            Account,
            ProjectAccount,
            ProjectAllowedProduct,
            ProductMaster,
            Role,
        } = DB_PRIMARY

        const project = await Project.findByPk(id, {
            paranoid: false,
            include: [
                {
                    model: Customer,
                    as: 'Customer',
                    required: true,
                    attributes: ['id', 'company', 'registrationNumber', 'name', 'phone'],
                },
                {
                    model: Account,
                    as: 'Accounts',
                    attributes: ['id', 'fullName', 'email', 'status', 'RoleId'],
                    include: [
                        {
                            model: Role,
                            as: 'Role',
                            attributes: ['id', 'name'],
                            required: false,
                        },
                    ],
                    through: { attributes: [] },  // Don't include junction table
                },
            ],
        })

        if (!project) {
            throw entityNotFound('Project')
        }

        if (deletedScope === DELETED_SCOPE.ACTIVE && project.deletedAt) {
            throw entityNotFound('Project')
        }

        if (deletedScope === DELETED_SCOPE.DELETED && !project.deletedAt) {
            throw entityNotFound('Project')
        }

        const [accountCount, allowedProductCount, projectSummary] = await Promise.all([
            ProjectAccount.count({
                where: { ProjectId: id },
                include: [
                    {
                        model: Account,
                        as: 'Account',
                        required: true,
                        attributes: [],
                    },
                ],
            }),
            ProjectAllowedProduct.count({
                where: { ProjectId: id },
                include: [
                    {
                        model: ProductMaster,
                        as: 'ProductMaster',
                        where: { status: PRODUCT_MASTER.STATUS.PUBLISHED },
                    }
                ]
            }),
            project.deletedAt
                ? Promise.resolve({ selfCollectionMode: 'NONE' as const })
                : projectSummaryCacheHelper.getById(id),
        ])

        // Normalize account role shape without exposing the junction table payload.
        const accounts = (project.getDataValue('Accounts') as any[]) || []
        const accountsWithRole = accounts.map((account: any) => {
            const json = typeof account?.toJSON === 'function' ? account.toJSON() : account
            const { RoleId, Role, ...rest } = json
            return {
                ...rest,
                Role: {
                    id: RoleId,
                    name: Role?.name ?? null,
                },
            }
        })
        const projectJson = project.toJSON() as any
        delete projectJson.BcBlanketSalesOrderId
        const result = {
            ...projectJson,
            accountCount,
            allowedProductCount,
            selfCollectionMode: projectSummary.selfCollectionMode,
            Accounts: accountsWithRole,
        }

        return result
    }
}

// Singleton export
export const getProjectUseCase = new GetProjectUseCase()
