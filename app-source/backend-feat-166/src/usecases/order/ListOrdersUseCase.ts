/**
 * ListOrdersUseCase - List orders with pagination, search, and filters
 * Access control: Customer sees only their project's orders, Admin sees all
 */
import { Op, WhereOptions, OrderItem as SequelizeOrderItem } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { ListOrdersQuerySchema } from '../../schemas/OrderSchema'
import { OrderModel } from '../../models/OrderModel'
import {
    OrderStatusType,
    OrderFulfillmentMethodType,
    TruckSizeType,
} from '../../constants/AppConstants'
import { getOrderPermissions, OrderPermissions } from './helpers/OrderPermissionHelper'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { listProcessingBcSoStagingOrderIds } from './helpers/OrderBcSoStagingProcessingGuardHelper'
import { isProjectBsoOrderable } from '../../helpers/ProjectBsoStatusHelper'

interface OrderListItem {
    id: number
    orderCode: string
    fulfillmentMethod: OrderFulfillmentMethodType
    customerPoNumber: string | null
    ProjectId: string
    TruckId: string | null
    truckCount: number | null
    CreatedByAccountId: string
    status: OrderStatusType
    isFulfilled: boolean
    isCustomerEditAllowed: boolean
    createdAt: Date
    deliveryStartDate: string
    deliveryEndDate: string
    truckSize: TruckSizeType | null
    truckMaxLoadTon: number | null
    truckBelowToleranceTon: number | null
    truckAboveToleranceTon: number | null
    Project?: {
        id: string
        code: string
        name: string
        bsoStatus?: string
        Customer?: {
            id: string
            name: string
            company: string
        }
    }
    permissions: OrderPermissions
}

interface ListOrdersResult {
    count: number
    records: OrderListItem[]
    page: number
    pageSize: number
    pageNum: number
}

interface ExecuteParams {
    query: unknown
    roleId: string
    customerId?: string | null
    activeProjectId?: string
    userId: string
}

export class ListOrdersUseCase {
    /** Read a page of scoped SOs and derive action flags with one shared staging lookup per visible batch. */
    async execute(params: ExecuteParams): Promise<ListOrdersResult> {
        const { query, roleId, customerId, activeProjectId, userId } = params
        const permissionCodes = await permissionCheckHelper.getRolePermissionCodes(roleId)

        // 1. Validate query params
        const dto = validate(ListOrdersQuerySchema, query)

        // Note: ProjectContextMiddleware ensures customer has activeProjectId
        const isCustomer = isExternalAccount({ CustomerId: customerId })

        const { Order, Project, Customer } = DB_PRIMARY

        // 2. Build where clause
        const where: WhereOptions<OrderModel> = {}

        // Filter by ProjectId
        if (isCustomer) {
            // Customer: always filter by activeProjectId
            where.ProjectId = activeProjectId
        } else if (dto.ProjectId) {
            // Admin: optional filter
            where.ProjectId = dto.ProjectId
        }

        // Filter by status
        if (dto.status) {
            where.status = dto.status
        }

        // Filter by fulfillment method
        if (dto.fulfillmentMethod) {
            where.fulfillmentMethod = dto.fulfillmentMethod
        }

        // Search by orderCode or customerPoNumber
        if (dto.search) {
            ; (where as any)[Op.or] = [
                { orderCode: { [Op.like]: `%${dto.search}%` } },
                { customerPoNumber: { [Op.like]: `%${dto.search}%` } },
            ]
        }

        if (dto.projectName) {
            ;(where as any)['$Project.name$'] = { [Op.like]: `%${dto.projectName}%` }
        }

        if (dto.companyName) {
            ;(where as any)['$Project.Customer.company$'] = { [Op.like]: `%${dto.companyName}%` }
        }

        // 3. Query with pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize
        const orderBy: SequelizeOrderItem[] = (() => {
            if (dto.sortBy === 'projectName') {
                return [
                    [{ model: Project, as: 'Project' }, 'name', dto.sortOrder],
                    ['id', 'DESC'],
                ]
            }

            if (dto.sortBy === 'companyName') {
                return [[
                    { model: Project, as: 'Project' },
                    { model: Customer, as: 'Customer' },
                    'company',
                    dto.sortOrder,
                ], ['id', 'DESC']]
            }

            return [['createdAt', dto.sortOrder], ['id', 'DESC']]
        })()
        const includeProject = [
            {
                model: Project,
                as: 'Project',
                required: true,
                attributes: ['id', 'code', 'name', 'bsoStatus'],
                include: [
                    {
                        model: Customer,
                        as: 'Customer',
                        required: true,
                        attributes: ['id', 'name', 'company'],
                    },
                ],
            },
        ]

        const [orders, count] = await Promise.all([
            Order.findAll({
                where,
                attributes: [
                    'id',
                    'orderCode',
                    'fulfillmentMethod',
                    'customerPoNumber',
                    'ProjectId',
                    'TruckId',
                    'truckCount',
                    'CreatedByAccountId',
                    'status',
                    'isFulfilled',
                    'isCustomerEditAllowed',
                    'createdAt',
                    'deliveryStartDate',
                    'deliveryEndDate',
                    'truckSize',
                    'truckMaxLoadTon',
                    'truckBelowToleranceTon',
                    'truckAboveToleranceTon',
                ],
                include: includeProject,
                limit: pageSize,
                offset,
                order: orderBy,
            }),
            Order.count({
                where,
                include: includeProject,
            }),
        ])

        const pageNum = Math.ceil(count / pageSize)

        // Both audiences need processing-aware flags; batch only visible IDs instead of querying per record.
        const processingBcSoStagingOrderIds = await listProcessingBcSoStagingOrderIds({
            orderIds: orders.map((order: OrderModel) => order.id),
        })

        const records = (orders as OrderModel[]).map((order) => {
            const data = order.toJSON() as Omit<OrderListItem, 'permissions'>
            const isBcSoStagingProcessing = processingBcSoStagingOrderIds.has(Number(data.id))
            return {
                ...data,
                truckMaxLoadTon:
                    data.truckMaxLoadTon === null ? null : Number(data.truckMaxLoadTon),
                truckBelowToleranceTon:
                    data.truckBelowToleranceTon === null ? null : Number(data.truckBelowToleranceTon),
                truckAboveToleranceTon:
                    data.truckAboveToleranceTon === null ? null : Number(data.truckAboveToleranceTon),
                permissions: getOrderPermissions(
                    {
                        ...data,
                        isBcSoStagingProcessing,
                        isProjectBsoOrderable: isProjectBsoOrderable(data.Project?.bsoStatus),
                    },
                    {
                        userId,
                        permissionCodes,
                        isInternal: !isCustomer,
                    }
                ),
            }
        })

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
export const listOrdersUseCase = new ListOrdersUseCase()
