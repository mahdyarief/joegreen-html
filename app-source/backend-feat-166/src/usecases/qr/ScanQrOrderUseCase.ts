/**
 * ScanQrOrderUseCase - Get order details by orderCode for QR scanning
 */
import { validate } from '../../helpers/ZodHelper'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { ScanQrOrderParamSchema } from '../../schemas/QrSchema'

type ItemStatus = 'PENDING' | 'FULFILLED'

interface ScanQrOrderResult {
    id: number
    orderCode: string
    ProjectId: string
    TruckId: string
    CreatedByAccountId: string
    status: string
    deliveryStartDate: string
    deliveryEndDate: string
    customerPoNumber: string | null
    Project: {
        id: string
        code: string
        name: string
        CustomerId: string
    }
    Customer: {
        id: string
        registrationNumber: string
        company: string
        name: string
    }
    Items: Array<{
        id: string
        ItemId: string | null
        ItemCode: string | null
        quantity: number
        ProductMasterId: string
        snapProductName: string
        snapDisplaySpecification: string | null
        qtyOut: number
        status: ItemStatus
    }>
}

export class ScanQrOrderUseCase {
    async execute(params: unknown): Promise<ScanQrOrderResult> {
        // 1) Validate params
        const { code } = validate(ScanQrOrderParamSchema, params)

        const { Order, OrderItem, Project, Customer } = DB_PRIMARY

        // 2) Fetch order + project + customer by orderCode
        const order = await Order.findOne({
            where: { orderCode: code },
            attributes: [
                'id',
                'orderCode',
                'ProjectId',
                'TruckId',
                'CreatedByAccountId',
                'status',
                'deliveryStartDate',
                'deliveryEndDate',
                'customerPoNumber',
            ],
            include: [
                {
                    model: Project,
                    as: 'Project',
                    required: true,
                    attributes: ['id', 'code', 'name', 'CustomerId'],
                    include: [
                        {
                            model: Customer,
                            as: 'Customer',
                            required: true,
                            attributes: ['id', 'registrationNumber', 'company', 'name'],
                        },
                    ],
                },
            ],
        })

        // 3) Not found
        if (!order) {
            throw entityNotFound('Order')
        }

        // 4) Fetch order items (no joins)
        const items = await OrderItem.findAll({
            where: { OrderId: order.id },
            attributes: [
                'id',
                'ItemId',
                'itemCode',
                'quantity',
                'qtyOut',
                'fulfillmentStatus',
                'ProductMasterId',
                'snapProductName',
                'snapDisplaySpecification',
            ],
        })

        // 5) Map response data
        const project = (order as any).Project
        const customer = project?.Customer

        // 6) Build items with stored qtyOut and status
        const itemRecords = items.map((item: any) => {
            const qtyOut = Number(item.qtyOut ?? 0)
            const status: ItemStatus = item.fulfillmentStatus ?? (qtyOut >= Number(item.quantity) ? 'FULFILLED' : 'PENDING')
            return {
                id: item.id,
                ItemId: item.ItemId ?? null,
                ItemCode: item.itemCode ?? null,
                quantity: Number(item.quantity),
                ProductMasterId: item.ProductMasterId,
                snapProductName: item.snapProductName,
                snapDisplaySpecification: item.snapDisplaySpecification ?? null,
                qtyOut,
                status,
            }
        })

        // 7) Return response
        return {
            id: order.id,
            orderCode: order.orderCode,
            ProjectId: order.ProjectId,
            TruckId: order.TruckId,
            CreatedByAccountId: order.CreatedByAccountId,
            status: order.status,
            deliveryStartDate: order.deliveryStartDate,
            deliveryEndDate: order.deliveryEndDate,
            customerPoNumber: order.customerPoNumber,
            Project: {
                id: project.id,
                code: project.code,
                name: project.name,
                CustomerId: project.CustomerId,
            },
            Customer: {
                id: customer.id,
                registrationNumber: customer.registrationNumber,
                company: customer.company,
                name: customer.name,
            },
            Items: itemRecords,
        }
    }
}

export const scanQrOrderUseCase = new ScanQrOrderUseCase()
