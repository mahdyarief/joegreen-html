/**
 * GetOrderUseCase - Get single order with related data
 */
import { validate } from '../../helpers/ZodHelper'
import { entityNotFound } from '../../helpers/ErrorHelper'
import { OrderIdSchema } from '../../schemas/OrderSchema'
import { WhereOptions } from 'sequelize'
import { OrderModel } from '../../models/OrderModel'
import { getOrderPermissions } from './helpers/OrderPermissionHelper'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { BC_INTEGRATION_OUTBOX, ORDER } from '../../constants/AppConstants'
import { BC_SO_STAGING_PROCESSING_STATUSES } from './helpers/OrderBcSoStagingProcessingGuardHelper'
import { isProjectBsoOrderable } from '../../helpers/ProjectBsoStatusHelper'

/** Field controls returned only in the order detail response. */
export interface OrderDetailFieldPermissions {
    canEditBcRelevantFields: boolean
    canEditTruckFields: boolean
}

interface ExecuteParams {
    orderId: unknown
    roleId: string
    customerId?: string | null
    userId: string
    activeProjectId?: string  // Guaranteed by ProjectContextMiddleware for customer
}

export class GetOrderUseCase {
    /**
     * Read authorized detail and derive action permissions from the current order
     * and existing staging lookup. Legacy PO fields stay explicit null values;
     * the final reference is never parsed to infer a base/suffix.
     */
    async execute(params: ExecuteParams) {
        const { orderId, roleId, customerId, activeProjectId, userId } = params
        const permissionCodes = await permissionCheckHelper.getRolePermissionCodes(roleId)

        // 1. Validate orderId format (integer, not UUID)
        const { orderId: id } = validate(OrderIdSchema, { orderId })

        const {
            Order,
            OrderItem,
            Account,
            Project,
            Customer,
            ProductMaster,
            Upload,
            BcIntegrationOutbox,
        } = DB_PRIMARY

        // 2. Build WHERE clause with access control
        // Customer: compound WHERE prevents access to other projects
        // Admin: simple ID lookup
        const isCustomer = isExternalAccount({ CustomerId: customerId })
        const where: WhereOptions<OrderModel> = { id }

        if (isCustomer && activeProjectId) {
            (where as any).ProjectId = activeProjectId
        }

        // 3. Query with optimized includes (1:1 relations only)
        const order = await Order.findOne({
            where,
            include: [
                {
                    model: Account,
                    as: 'CreatedByAccount',
                    attributes: ['id', 'fullName'],
                },
                {
                    model: Project,
                    as: 'Project',
                    required: true,
                    attributes: ['id', 'name', 'code', 'bsoStatus'],
                    include: [
                        {
                            model: Customer,
                            as: 'Customer',
                            required: true,
                            attributes: ['id', 'company', 'name', 'registrationNumber', 'businessRegistrationNumber'],
                        },
                    ],
                },
                {
                    model: Upload,
                    as: 'DeliveryOrderFile',
                    attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                    required: false,
                },
                {
                    model: Upload,
                    as: 'ProofOfDeliveryFile',
                    attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                    required: false,
                },
            ],
        })

        // 4. Not found (either doesn't exist OR customer doesn't have access)
        if (!order) {
            throw entityNotFound('Order')
        }

        // 5. Fetch items with ProductMaster (1:N)
        const items = await OrderItem.findAll({
            where: { OrderId: order.id },
            // Shared internal/customer response does not expose planning quantities.
            attributes: { exclude: ['qtyProductionPlanned'] },
            order: [['displayOrder', 'ASC']],
            include: [
                {
                    model: ProductMaster,
                    as: 'ProductMaster',
                    attributes: [
                        'id',
                        'name',
                        'description',
                        'ImageUploadId',
                        'panelType',
                        'thicknessMm',
                        'diameterMm',
                        'hollowCount',
                        'widthMm',
                        'wireType',
                        'wiredCode',
                        'dryWeightPerM2',
                        'lengthStepMm',
                        'minLengthMm',
                        'maxLengthMm',
                        'displaySpecification',
                        'unitOfMeasure',
                        'unitWeightKg',
                    ],
                    include: [
                        {
                            model: Upload,
                            as: 'ImageUpload',
                            attributes: ['id', 'objectKey', 'isPublic', 'originalName'],
                            required: false,
                        },
                    ],
                },
            ],
        })

        const isInternal = !isCustomer

        // Order detail only needs the final BC Sales Order number. Technical
        // SO staging rows live in Log Center to keep this endpoint lightweight.
        const bcSoStagingOutbox = await BcIntegrationOutbox.findOne({
            where: {
                flowType: BC_INTEGRATION_OUTBOX.FLOW_TYPE.SO_STAGING,
                sourceType: BC_INTEGRATION_OUTBOX.SOURCE_TYPE.ORDER,
                sourceId: String(order.id),
            },
            attributes: [
                'id',
                'status',
                'attemptCount',
                'lastErrorCode',
                'lastErrorMessage',
                'bcDocumentNo',
                'bcEntryNo',
                'processedAt',
                'createdAt',
                'updatedAt',
            ],
            order: [['id', 'DESC']],
        })

        const data = order.toJSON() as any
        const deliveryUpload = (order as any).DeliveryOrderFile
        const proofUpload = (order as any).ProofOfDeliveryFile
        if (data.DeliveryOrderFile && deliveryUpload?.url) {
            data.DeliveryOrderFile.url = deliveryUpload.url
        }
        if (data.ProofOfDeliveryFile && proofUpload?.url) {
            data.ProofOfDeliveryFile.url = proofUpload.url
        }

        const normalizedItems = items.map((item: any) => {
            const json = item.toJSON()
            const imageUpload = json.ProductMaster?.ImageUpload
            if (imageUpload && imageUpload.id && (item.ProductMaster as any)?.ImageUpload?.url) {
                imageUpload.url = (item.ProductMaster as any).ImageUpload.url
            }

            return json
        })
        // Reuse the outbox lookup for both processing and BC-field editability.
        // Technical staging detail remains internal-only, but field locks apply to both audiences.
        const permissions = getOrderPermissions(
            {
                ...data,
                isBcSoStagingProcessing: Boolean(
                    bcSoStagingOutbox &&
                    BC_SO_STAGING_PROCESSING_STATUSES.has(bcSoStagingOutbox.status)
                ),
                isProjectBsoOrderable: isProjectBsoOrderable(data.Project?.bsoStatus),
            },
            { userId, permissionCodes, isInternal }
        )
        // Field flags guide the form; mutation guards remain authoritative. BC history alone does not lock trucks.
        const canEditTruckFields = permissions.canEdit && order.status !== ORDER.STATUS.ORDER_CONFIRMED
        const fieldPermissions: OrderDetailFieldPermissions = {
            canEditTruckFields,
            canEditBcRelevantFields: canEditTruckFields && !bcSoStagingOutbox,
        }
        return {
            ...data,
            orderCreationMode: data.orderCreationMode ?? null,
            deliveryPeriod: data.deliveryPeriod ?? null,
            customerPoBase: data.customerPoBase ?? null,
            customerPoSuffix: data.customerPoSuffix ?? null,
            bcSalesOrderNo: bcSoStagingOutbox?.bcDocumentNo || null,
            BcSoStaging: isInternal && bcSoStagingOutbox ? bcSoStagingOutbox.toJSON() : null,
            permissions: {
                ...permissions,
                ...fieldPermissions,
            },
            Items: normalizedItems,
        }
    }
}

// Singleton export
export const getOrderUseCase = new GetOrderUseCase()
