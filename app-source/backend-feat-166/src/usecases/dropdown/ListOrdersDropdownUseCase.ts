/**
 * ListOrdersDropdownUseCase - Get orders for dropdown
 */
import { Op, Sequelize, WhereOptions } from 'sequelize'
import { DROPDOWN_CONTEXT } from '../../constants/AppConstants'
import { OrderModel } from '../../models/OrderModel'
import { validate } from '../../helpers/ZodHelper'
import { OrdersDropdownQuerySchema, OrdersDropdownQueryDto } from '../../schemas/DropdownSchema'
import { resolveDropdownPageSize } from './helpers/DropdownPageSizeHelper'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { accessDenied } from '../../helpers/ErrorHelper'

interface OrderDropdownItem {
    id: number
    orderCode: string
    customerPoNumber: string | null
    ProjectId: string
    status: string
    CreatedByAccountId: string
    createdAt: Date
}

/** Current relation labels for planning headers, not historical SO snapshots. */
export interface ProductionPlanningOrderDropdownItem extends OrderDropdownItem {
    Project: {
        code: string
        name: string
        Customer: {
            registrationNumber: string
            company: string
        } | null
    } | null
}

export class ListOrdersDropdownUseCase {
    /**
     * Read bounded SO options without per-order line queries.
     * Planning contexts require trusted internal scope; real planning is confirmed-only.
     * Generic consumers retain their existing filters and projection without planning joins.
     */
    async execute(query: unknown, actor?: { CustomerId?: string | null }): Promise<Array<OrderDropdownItem | ProductionPlanningOrderDropdownItem>> {
        const dto = validate(OrdersDropdownQuerySchema, query) as OrdersDropdownQueryDto
        const pageSize = resolveDropdownPageSize(dto.pageSize)

        const { Order, Project, Customer } = DB_PRIMARY
        const isPlanning = dto.context === DROPDOWN_CONTEXT.PRODUCTION_PLANNING || dto.context === DROPDOWN_CONTEXT.PRODUCTION_PLANNING_PROTOTYPE
        if (isPlanning && isExternalAccount({ CustomerId: actor?.CustomerId })) throw accessDenied('AccessDenied')

        // Build where clause
        const where: WhereOptions<OrderModel> = {
            ...(isPlanning ? {
                // Keep EXISTS as a bare predicate so MySQL can consider a semi-join before LIMIT.
                // OrderModel is the root alias emitted by Sequelize for this model; SQL contains no user input.
                [Op.and]: [Sequelize.literal(`EXISTS (
                    SELECT 1 FROM tb_order_item oi
                    WHERE oi.OrderId = \`OrderModel\`.\`id\` AND oi.category = 'PANEL'
                )`)],
            } : {}),
            ...(dto.search ? {
                [Op.or]: [
                    { orderCode: { [Op.like]: `%${dto.search}%` } },
                    { customerPoNumber: { [Op.like]: `%${dto.search}%` } },
                ],
            } : {}),
        }

        // Filter by ProjectId
        if (dto.ProjectId) {
            where.ProjectId = dto.ProjectId
        }

        // The schema rejects conflicting real-context filters; omission still enforces confirmed in SQL.
        if (dto.status) {
            where.status = dto.status
        } else if (dto.context === DROPDOWN_CONTEXT.PRODUCTION_PLANNING) {
            where.status = 'order_confirmed'
        }

        const orders: OrderModel[] = await Order.findAll({
            where,
            attributes: [
                'id',
                'orderCode',
                'customerPoNumber',
                'ProjectId',
                'status',
                'CreatedByAccountId',
                'createdAt',
            ],
            order: [['createdAt', 'DESC']],
            limit: pageSize,
            // Optional to-one joins retain saved SOs even when either current relation is deleted.
            ...(isPlanning ? { include: [{
                model: Project,
                as: 'Project',
                required: false,
                attributes: ['code', 'name'],
                include: [{
                    model: Customer,
                    as: 'Customer',
                    required: false,
                    attributes: ['registrationNumber', 'company'],
                }],
            }] } : {}),
        })

        return orders.map((o) => {
            const option: OrderDropdownItem = {
                id: o.id,
                orderCode: o.orderCode,
                customerPoNumber: o.customerPoNumber,
                ProjectId: o.ProjectId,
                status: o.status,
                CreatedByAccountId: o.CreatedByAccountId,
                createdAt: o.createdAt,
            }
            if (!isPlanning) return option

            const project = o.Project
            const customer = project?.Customer
            return {
                ...option,
                Project: project ? {
                    code: project.code,
                    name: project.name,
                    Customer: customer ? {
                        registrationNumber: customer.registrationNumber,
                        company: customer.company,
                    } : null,
                } : null,
            } satisfies ProductionPlanningOrderDropdownItem
        })
    }
}

export const listOrdersDropdownUseCase = new ListOrdersDropdownUseCase()
