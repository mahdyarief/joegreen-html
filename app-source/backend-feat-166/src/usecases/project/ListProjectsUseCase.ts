/**
 * ListProjectsUseCase - List projects with pagination, search, and filters
 * Includes accountCount count using 2-queries approach
 */
import { Op, WhereOptions } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListProjectsQuerySchema } from '../../schemas/ProjectSchema'
import { ProjectModel } from '../../models/ProjectModel'
import { PRODUCT_MASTER } from '../../constants/AppConstants'
import { softDeleteQueryHelper } from '../../helpers/SoftDeleteQueryHelper'

// Raw result type for list response
interface ProjectListItem {
    id: string
    code: string
    externalKey: string | null
    bcBlanketOrderNo: string | null
    name: string
    status: string
    bsoStatus: string
    postalCode: string | null
    shipToContact: string | null
    createdAt: Date
    updatedAt: Date
    deletedAt: Date | null
    Customer: { id: string; company: string; registrationNumber: string; name: string }
    accountCount: number
    allowedProductCount: number
}

interface ListProjectsResult {
    count: number
    records: ProjectListItem[]
    page: number
    pageSize: number
    pageNum: number
}

export class ListProjectsUseCase {
    async execute(query: unknown): Promise<ListProjectsResult> {
        // 1. Validate query params
        const dto = validate(ListProjectsQuerySchema, query)

        const { Project, Customer, ProjectAccount, ProjectAllowedProduct, ProductMaster, Account } = DB_PRIMARY

        // 2. Build where clause
        const where: WhereOptions<ProjectModel> = {}

        // Filter by status
        if (dto.status) {
            where.status = dto.status
        }

        // Filter by canonical BSO business status, separate from Project lifecycle status.
        if (dto.bsoStatus) {
            where.bsoStatus = dto.bsoStatus
        }

        // Filter by CustomerId
        if (dto.CustomerId) {
            where.CustomerId = dto.CustomerId
        }

        // Search by project name/code or the linked BC BSO no.
        if (dto.search) {
            ; (where as any)[Op.or] = [
                { name: { [Op.like]: `%${dto.search}%` } },
                { code: { [Op.like]: `%${dto.search}%` } },
                { bcBlanketOrderNo: { [Op.like]: `%${dto.search}%` } },
            ]
        }

        const scopeOptions = softDeleteQueryHelper.mergeWhere(where as Record<string, unknown>, dto.deletedScope)

        // 3. Query with pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const [projects, count] = await Promise.all([
            Project.findAll({
                where: scopeOptions.where,
                paranoid: scopeOptions.paranoid,
                attributes: [
                    'id',
                    'code',
                    'externalKey',
                    'bcBlanketOrderNo',
                    'name',
                    'status',
                    'bsoStatus',
                    'postalCode',
                    'shipToContact',
                    'createdAt',
                    'updatedAt',
                    'deletedAt',
                ],
                include: [
                    {
                        model: Customer,
                        as: 'Customer',
                        required: true,
                        attributes: ['id', 'company', 'registrationNumber', 'name'],
                    },
                ],
                limit: pageSize,
                offset,
                order: [['createdAt', 'DESC']],
            }),
            Project.count({
                where: scopeOptions.where,
                paranoid: scopeOptions.paranoid,
            }),
        ])

        // 4. Get metadata counts (2-queries approach)
        const projectIds = projects.map((p: ProjectModel) => p.id)
        const accountCountMap = new Map<string, number>()
        const allowedProductCountMap = new Map<string, number>()

        if (projectIds.length > 0) {
            // Run counts in parallel
            const [accountCounts, allowedProductCounts] = await Promise.all([
                // Count accounts
                ProjectAccount.count({
                    where: { ProjectId: projectIds },
                    include: [
                        {
                            model: Account,
                            as: 'Account',
                            required: true,
                            attributes: [],
                        },
                    ],
                    group: ['ProjectId'],
                }),
                // Count allowed products (only PUBLISHED)
                ProjectAllowedProduct.count({
                    where: { ProjectId: projectIds },
                    include: [
                        {
                            model: ProductMaster,
                            as: 'ProductMaster',
                            where: { status: PRODUCT_MASTER.STATUS.PUBLISHED },
                            attributes: [] // Don't select columns
                        }
                    ],
                    group: ['ProjectId'],
                })
            ])

            for (const item of accountCounts as any[]) {
                accountCountMap.set(item.ProjectId, item.count)
            }

            for (const item of allowedProductCounts as any[]) {
                allowedProductCountMap.set(item.ProjectId, item.count)
            }
        }

        // 5. Transform to raw objects
        const records: ProjectListItem[] = projects.map((project: ProjectModel) => ({
            ...project.toJSON() as any,
            accountCount: accountCountMap.get(project.id) || 0,
            allowedProductCount: allowedProductCountMap.get(project.id) || 0,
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
export const listProjectsUseCase = new ListProjectsUseCase()
