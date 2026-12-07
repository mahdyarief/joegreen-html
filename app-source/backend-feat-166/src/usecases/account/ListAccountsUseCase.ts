/**
 * ListAccountsUseCase - List accounts with pagination, search, and filters
 * Lists all accounts (internal and customer users). Password is excluded via defaultScope.
 */
import { Op, WhereOptions } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListAccountsQuerySchema } from '../../schemas/AccountSchema'
import { AccountModel } from '../../models/AccountModel'
import { ACCOUNT } from '../../constants/AppConstants'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'

// Raw result type for list response
interface AccountListItem {
    id: string
    email: string
    fullName: string
    status: string
    RoleId: string
    CustomerId: string | null
    createdAt: Date
    updatedAt: Date
    Role: { id: string; name: string }
    Customer: { id: string; company: string; registrationNumber: string } | null
    Projects: { id: string; name: string }[]
}

interface ListAccountsResult {
    count: number
    records: AccountListItem[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListAccountsUseCase {
    async execute(query: unknown): Promise<ListAccountsResult> {
        // 1. Validate query params
        const dto = validate(ListAccountsQuerySchema, query)

        const { Account, Role, Customer, ProjectAccount, Project } = DB_PRIMARY

        // 2. Build where clause
        const where: WhereOptions<AccountModel> = {}

        // Filter by RoleId
        if (dto.RoleId) {
            where.RoleId = dto.RoleId
        }

        // Filter by CustomerId
        if (dto.CustomerId) {
            where.CustomerId = dto.CustomerId
        }

        // Filter by account type (internal/external)
        if (dto.accountType === ACCOUNT.TYPE.INTERNAL) {
            where.CustomerId = { [Op.is]: null }
        }
        if (dto.accountType === ACCOUNT.TYPE.EXTERNAL) {
            if (!dto.CustomerId) {
                where.CustomerId = { [Op.not]: null }
            }
        }

        // Filter by status
        if (dto.status) {
            where.status = dto.status
        }

        // Search by fullName or email
        if (dto.search) {
            ; (where as any)[Op.or] = [
                { fullName: { [Op.like]: `%${dto.search}%` } },
                { email: { [Op.like]: `%${dto.search}%` } },
            ]
        }

        const scopeOptions = softDeleteQueryHelper.mergeWhere(where as Record<string, unknown>, dto.deletedScope)

        // 3. Query with pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const [accounts, count] = await Promise.all([
            Account.findAll({
                where: scopeOptions.where,
                paranoid: scopeOptions.paranoid,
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
                        attributes: ['id', 'company', 'registrationNumber'],
                    },
                ],
                limit: pageSize,
                offset,
                order: [['createdAt', 'DESC']],
            }),
            Account.count({
                where: scopeOptions.where,
                paranoid: scopeOptions.paranoid,
            }),
        ])

        // 4. Get Projects for accounts (2-queries approach - not N+1)
        const accountIds = accounts.map((a: AccountModel) => a.id)
        const projectMap = new Map<string, { id: string; name: string }[]>()

        if (accountIds.length > 0) {
            const projectLinks = await ProjectAccount.findAll({
                where: { AccountId: accountIds },
                include: [{
                    model: Project,
                    as: 'Project',
                    attributes: ['id', 'name'],
                }],
            })

            for (const link of projectLinks) {
                const projects = projectMap.get(link.AccountId) || []
                if (link.Project) {
                    projects.push({ id: link.Project.id, name: link.Project.name })
                }
                projectMap.set(link.AccountId, projects)
            }
        }

        // 5. Transform to raw objects
        const records: AccountListItem[] = accounts.map((account: AccountModel) => ({
            ...account.toJSON() as any,
            Projects: projectMap.get(account.id) || [],
        }))

        const pageNum = Math.ceil(count / pageSize)

        return {
            count,
            records,
            page: dto.page,
            pageSize,
            pageNum,
        }
    }
}

// Singleton export
export const listAccountsUseCase = new ListAccountsUseCase()
