import { Op, OrderItem as SequelizeOrderItem } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import {
    ListOrderReplacementClaimsQuerySchema,
    ListOrderReplacementClaimsQueryDto,
} from '../../schemas/OrderReplacementClaimSchema'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { getOrderReplacementClaimPermissions } from './helpers/OrderReplacementClaimPermissionHelper'

/**
 * ListOrderReplacementClaimsUseCase
 *
 * Global list endpoint for replacement claims with:
 * - orderCode search
 * - customer PO number filter
 * - status filter
 * - external account project scoping
 * - pagination + sorting
 * - per-record review permissions for current user
 */
interface ListOrderReplacementClaimsParams {
    query: unknown
    roleId?: string
    customerId?: string | null
    activeProjectId?: string
}

export class ListOrderReplacementClaimsUseCase {
    async execute(params: ListOrderReplacementClaimsParams) {
        const { query, roleId, customerId, activeProjectId } = params
        // 1. Validate and normalize query params
        const dto = validate<ListOrderReplacementClaimsQueryDto>(
            ListOrderReplacementClaimsQuerySchema,
            query
        )

        const { OrderReplacementClaim, Order, Project, Customer } = DB_PRIMARY

        const replacementWhere: any = {}
        if (dto.type) {
            replacementWhere.type = dto.type
        }
        if (dto.status) {
            replacementWhere.status = dto.status
        }

        if (dto.search) {
            replacementWhere['$Order.orderCode$'] = { [Op.like]: `%${dto.search}%` }
        }
        if (dto.poNumber) {
            replacementWhere['$Order.customerPoNumber$'] = { [Op.like]: `%${dto.poNumber}%` }
        }
        if (dto.projectName) {
            replacementWhere['$Order.Project.name$'] = { [Op.like]: `%${dto.projectName}%` }
        }
        if (dto.companyName) {
            replacementWhere['$Order.Project.Customer.company$'] = { [Op.like]: `%${dto.companyName}%` }
        }
        if (isExternalAccount({ CustomerId: customerId }) && activeProjectId) {
            replacementWhere['$Order.ProjectId$'] = activeProjectId
        }

        // 2. Query claims and total count with the same filtering scope
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize
        const orderBy: SequelizeOrderItem[] = (() => {
            if (dto.sortBy === 'projectName') {
                return [[
                    { model: Order, as: 'Order' },
                    { model: Project, as: 'Project' },
                    'name',
                    dto.sortOrder,
                ], ['id', 'DESC']]
            }

            if (dto.sortBy === 'companyName') {
                return [[
                    { model: Order, as: 'Order' },
                    { model: Project, as: 'Project' },
                    { model: Customer, as: 'Customer' },
                    'company',
                    dto.sortOrder,
                ], ['id', 'DESC']]
            }

            return [[dto.sortBy, dto.sortOrder], ['id', 'DESC']]
        })()

        const includeOrderForList = [
            {
                model: Order,
                as: 'Order',
                required: true,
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
                    'createdAt',
                    'deliveryStartDate',
                    'deliveryEndDate',
                    'truckSize',
                    'truckMaxLoadTon',
                ],
                include: [
                        {
                            model: Project,
                            as: 'Project',
                            required: true,
                            attributes: ['id', 'code', 'name'],
                            include: [
                                {
                                    model: Customer,
                                    as: 'Customer',
                                    required: true,
                                    attributes: ['id', 'name', 'company'],
                                },
                            ],
                    },
                ],
            },
        ]

        const [rows, count] = await Promise.all([
            OrderReplacementClaim.findAll({
                where: replacementWhere,
                include: includeOrderForList,
                attributes: ['id', 'OrderId', 'code', 'type', 'status', 'createdAt'],
                order: orderBy,
                limit: pageSize,
                offset,
            }),
            OrderReplacementClaim.count({
                where: replacementWhere,
                include: includeOrderForList
            }),
        ])

        const permissionCodes = roleId
            ? await permissionCheckHelper.getRolePermissionCodes(roleId)
            : []
        const records = rows.map((row: any) => {
            const data = row.toJSON()
            return {
                ...data,
                permissions: getOrderReplacementClaimPermissions(data, { permissionCodes }),
            }
        })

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

export const listOrderReplacementClaimsUseCase = new ListOrderReplacementClaimsUseCase()
