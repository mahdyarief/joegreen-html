import { validate } from '../../helpers/ZodHelper'
import { accessDenied, entityNotFound } from '../../helpers/ErrorHelper'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { OrderIdSchema, OrderPrintPdfQueryDto } from '../../schemas/OrderSchema'
import { buildOrderPrintPdfInput } from './helpers/OrderPrintDtoHelper'
import { buildOrderPrintPdfStream } from './helpers/OrderPrintPdfHelper'
import { buildOrderPrintDebugScenario } from './helpers/OrderPrintDebugScenarioHelper'
import { ORDER_LOG_EVENT_TYPE } from '../../constants/AppConstants'

interface ExecuteParams {
    orderId: unknown
    customerId?: string | null
    activeProjectId?: string
    debugScenario?: OrderPrintPdfQueryDto['debugScenario']
}

export class PrintOrderPdfUseCase {
    /**
     * Build the final printable PDF stream for a single order.
     *
     * Query plan:
     * - 1 lightweight order header query
     * - 1 order-item query using snapshot fields only
     * - 1 status-log query for approval metadata
     */
    async execute(params: ExecuteParams) {
        const { orderId, customerId, activeProjectId, debugScenario } = params
        const { orderId: id } = validate(OrderIdSchema, { orderId })

        if (debugScenario) {
            const { orderCode, pdfInput } = buildOrderPrintDebugScenario(debugScenario)

            return {
                orderId: id,
                orderCode,
                stream: buildOrderPrintPdfStream(pdfInput),
            }
        }

        const { Order, Project, Customer, Account, OrderItem, OrderStatusLog } = DB_PRIMARY

        const order = await Order.findByPk(id, {
            attributes: [
                'id',
                'orderCode',
                'status',
                'fulfillmentMethod',
                'createdAt',
                'deliveryStartDate',
                'deliveryEndDate',
                'ProjectId',
                'truckSize',
                'truckMaxLoadTon',
                'truckCount',
                'customerPoNumber',
                'shippingName',
                'shippingAddress',
                'postalCode',
                'totalWeightKg',
            ],
            include: [
                {
                    model: Project,
                    as: 'Project',
                    required: true,
                    attributes: ['id', 'name'],
                    include: [
                        {
                            model: Customer,
                            as: 'Customer',
                            required: true,
                            attributes: ['company', 'registrationNumber', 'businessRegistrationNumber', 'fullAddress', 'phone'],
                        },
                    ],
                },
                {
                    model: Account,
                    as: 'CreatedByAccount',
                    required: true,
                    attributes: ['fullName'],
                },
            ],
        })

        if (!order) {
            throw entityNotFound('Order')
        }

        if (isExternalAccount({ CustomerId: customerId })) {
            if (!activeProjectId || order.ProjectId !== activeProjectId) {
                throw accessDenied('AccessDenied')
            }
        }

        // Load print-specific collections in parallel to keep the endpoint
        // synchronous while still minimizing latency and query count.
        const [items, statusLogs] = await Promise.all([
            OrderItem.findAll({
                where: { OrderId: order.id },
                attributes: [
                    'category',
                    'displayOrder',
                    'snapProductName',
                    'itemCode',
                    'snapProductCode',
                    'snapDisplaySpecification',
                    'quantity',
                    'totalWeightKg',
                ],
                order: [['displayOrder', 'ASC']],
            }),
            OrderStatusLog.findAll({
                where: {
                    OrderId: order.id,
                    eventType: ORDER_LOG_EVENT_TYPE.ORDER_STATUS_CHANGED,
                },
                attributes: ['toStatus', 'createdAt'],
                include: [
                    {
                        model: Account,
                        as: 'ActionByAccount',
                        required: false,
                        attributes: ['fullName'],
                    },
                ],
                order: [['createdAt', 'ASC']],
            }),
        ])

        const pdfInput = buildOrderPrintPdfInput({
            order,
            items,
            statusLogs: statusLogs as any[],
        })

        return {
            orderId: order.id,
            orderCode: order.orderCode,
            stream: buildOrderPrintPdfStream(pdfInput),
        }
    }
}

export const printOrderPdfUseCase = new PrintOrderPdfUseCase()
