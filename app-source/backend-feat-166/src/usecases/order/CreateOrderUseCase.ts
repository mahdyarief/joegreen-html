/**
 * CreateOrderUseCase - Create individual, repeat, or independent split orders atomically.
 *
 * Flow:
 * 1. Validate schema
 * 2. Validate header (project, truck, dates)
 * 3. Validate items (products exist, published, allowed, panel length)
 * 4. Build snapshots and calculate weights
 * 5. Validate truck capacity
 * 6. Generate order code
 * 7. Persist order, items, and status logs in a transaction
 * 8. Create notifications for approvers
 *
 * Repeat receives final quantities and creates one order; split copies items to independent orders.
 */
import { v7 as uuidv7 } from 'uuid'
import { Op, QueryTypes, Transaction } from 'sequelize'
import pLimit from 'p-limit'
import config from '../../config/AllConfig'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { internalError } from '../../helpers/ErrorHelper'
import { CreateOrderSchema, CreateOrderDto } from '../../schemas/OrderSchema'
import { ORDER } from '../../constants/AppConstants'
import { PERMISSION_CODE } from '../../constants/permissions'
import {
    validateProject,
    validateTruck,
    validateDeliveryDates,
    validateProductsWithAllowed,
    validateOrderPanelLengths,
} from './helpers/OrderValidationHelper'
import { validateTruckCapacity } from './helpers/OrderWeightHelper'
import { buildOrderItemSnapshots, OrderItemSnapshot } from './helpers/OrderSnapshotHelper'
import { resolveOrderProjectBsoHeader } from './helpers/OrderProjectBsoSnapshotHelper'
import { generateOrderCodeUseCase } from './GenerateOrderCodeUseCase'
import { normalizeUserIds, resolveActiveProjectUserIdsByPermission, resolveActiveUserIdsByPermission } from '../notification/helpers/NotificationRecipientHelper'
import { buildNotificationTemplate, truncateNotificationMessage } from '../notification/helpers/NotificationTemplateHelper'
import { bulkCreateOrderStatusLogUseCase } from '../orderStatusLog'
import { fireAndForget } from '../../helpers/SafeExecute'
import { ORDER_EMAIL_EVENT, sendOrderEmailEventUseCase } from '../orderEmail'
import { buildOrderCustomerPoNumber, buildOrderCustomerPoSuffix, requireOrderPoEnvironment } from './helpers/OrderCustomerPoHelper'

// Bound email work across concurrent create requests in this process, not just one batch.
const limitCreateOrderEmail = pLimit(2)

interface CreateOrderParams {
    projectId: string
    CreatedByAccountId: string
    actorRole: string
    data: unknown
    autoApproveCustomerApproval?: boolean
}

interface CreateOrderResult {
    orders: Array<{
        id: number
        orderCode: string
    }>
}

interface PersistedOrderIdentity {
    id: number | string
    orderCode: string
}

class CreateOrderUseCase {
    /**
     * Copy the validated item set for each order with fresh item IDs.
     * Split orders retain full quantities rather than dividing them across trucks.
     * Each new line starts with an independent zero commitment, regardless of compatibility fulfillment fields.
     */
    private buildOrderItems(
        orders: Array<{ id: number }>,
        snapshots: OrderItemSnapshot[]
    ) {
        return orders.flatMap((order) =>
            snapshots.map((snapshot) => ({
                id: uuidv7(),
                OrderId: order.id,
                ...snapshot,
                qtyProductionPlanned: 0,
                // Fulfillment is handled outside the order backend; these fields
                // remain as compatibility data for existing readers.
                qtyOut: snapshot.quantity,
                fulfillmentStatus: ORDER.ORDER_ITEM_STATUS.FULFILLED,
            }))
        )
    }

    /**
     * Build one event reference per order/recipient pair from the resolved audience.
     * Template selection and truncation are shared; no recipient lookup occurs here.
     */
    private buildNotifications(
        orders: Array<{ id: number; orderCode: string }>,
        recipients: string[],
        projectId: string,
        type: 'ORDER_CREATED' | 'ORDER_SENT'
    ) {
        return orders.flatMap((order) => {
            const { title, message } = buildNotificationTemplate(type, {
                orderCode: order.orderCode,
            })
            const finalMessage = truncateNotificationMessage(message, 400)
            return recipients.map((userId) => ({
                title,
                message: finalMessage,
                UserId: userId,
                ProjectId: projectId,
                type,
                ref: 'order',
                RefId: String(order.id),
                isRead: false,
            }))
        })
    }

    /**
     * Validate one request, persist all resulting orders in a managed transaction,
     * and return IDs/codes only. Actual inserted IDs determine immutable PO suffixes.
     * Notification/email scheduling starts after commit and cannot fail this result.
     * Product rules validate length without resolving BSO lines or calling BC;
     * new item line references stay null while confirm independently builds final allocations.
     */
    async execute(params: CreateOrderParams): Promise<CreateOrderResult> {
        const {
            projectId,
            CreatedByAccountId,
            actorRole,
            data,
            autoApproveCustomerApproval = false,
        } = params

        // Step 1: Parse trusted DTO fields and determine the create mode/capacity.
        const dto = validateAllOrThrow<CreateOrderDto>(CreateOrderSchema, data)
        const isDelivery = dto.fulfillmentMethod === ORDER.FULFILLMENT_METHOD.DELIVERY
        const poEnvCode = requireOrderPoEnvironment(config.env.ORDER_PO_ENV_CODE)
        const isSplit = isDelivery && dto.orderCreationMode === ORDER.CREATION_MODE.SPLIT
        // REPEAT quantities are already totals from the client; never multiply them here.
        const orderCount = isSplit ? dto.truckCount! : 1
        const effectiveTruckCount = isDelivery ? (isSplit ? 1 : dto.truckCount!) : null
        // ========================================
        // PHASE 1: Validation (NO transaction)
        // ========================================

        // Step 2: Read shared project/product/truck data once for the entire batch.
        const productMasterIds = [...new Set(dto.items.map((item) => item.ProductMasterId))]

        // Category eligibility for SELF_COLLECTION stays centralized in the helper.
        const [project, productMap, truckSnapshot] = await Promise.all([
            validateProject(projectId, { requireBsoOrderable: true }),
            validateProductsWithAllowed(projectId, productMasterIds, dto.fulfillmentMethod),
            isDelivery ? validateTruck(dto.TruckId!) : Promise.resolve(null),
        ])

        // Step 3: Validate the delivery/collection window before any writes.
        await validateDeliveryDates(
            dto.deliveryStartDate,
            dto.deliveryEndDate,
            dto.fulfillmentMethod
        )

        // Step 4: Validate product min/max/step without requiring a mapped BSO length.
        validateOrderPanelLengths(productMap, dto.items)

        // Step 5: Keep the required Project-BSO header; resolve lines only at confirm.
        const projectBsoSnapshot = resolveOrderProjectBsoHeader(projectId, project)

        // Step 6: Build one item snapshot set and enforce the effective truck capacity.
        const { snapshots, totalWeightKg } = buildOrderItemSnapshots(productMap, dto.items)

        if (isDelivery && truckSnapshot) {
            validateTruckCapacity(
                totalWeightKg,
                truckSnapshot.truckMaxLoadTon,
                truckSnapshot.truckAboveToleranceTon,
                effectiveTruckCount!
            )
        }

        // ========================================
        // PHASE 2: Write (WITH transaction)
        // ========================================
        const { sequelize, Order, OrderItem, Notification } = DB_PRIMARY
        const initialStatus = autoApproveCustomerApproval
            ? ORDER.STATUS.ORDER_SENT
            : ORDER.STATUS.ORDER_CREATED

        const result = await sequelize.transaction(async (transaction: Transaction) => {
            // Step 7: Reserve project/month codes within the same write transaction.
            const orderCodes = await generateOrderCodeUseCase.executeBatch({
                projectId: project.id,
                projectCode: project.code,
                count: orderCount,
                transaction,
            })

            // Step 8: Insert headers, then resolve real IDs by unique codes, not ID arithmetic.
            await Order.bulkCreate(
                orderCodes.map((orderCode) => ({
                    orderCode,
                    fulfillmentMethod: dto.fulfillmentMethod,
                    orderCreationMode: isDelivery ? dto.orderCreationMode : null,
                    deliveryPeriod: isDelivery ? dto.deliveryPeriod ?? null : null,
                    ProjectId: projectId,
                    TruckId: isDelivery ? dto.TruckId! : null,
                    CreatedByAccountId,
                    truckCount: effectiveTruckCount,
                    status: initialStatus,
                    truckSize: isDelivery ? truckSnapshot?.truckSize ?? null : null,
                    truckMaxLoadTon: isDelivery ? truckSnapshot?.truckMaxLoadTon ?? null : null,
                    truckBelowToleranceTon: isDelivery ? truckSnapshot?.truckBelowToleranceTon ?? null : null,
                    truckAboveToleranceTon: isDelivery ? truckSnapshot?.truckAboveToleranceTon ?? null : null,
                    lorryCrane: isDelivery ? dto.lorryCrane : null,
                    totalWeightKg,
                    isFulfilled: true,
                    deliveryStartDate: dto.deliveryStartDate,
                    deliveryEndDate: dto.deliveryEndDate,
                    shippingName: isDelivery ? dto.shippingName! : null,
                    shippingCompany: isDelivery ? dto.shippingCompany! : null,
                    shippingPhone: isDelivery ? (dto.shippingPhone || null) : null,
                    shippingAddress: isDelivery ? dto.shippingAddress! : null,
                    postalCode: isDelivery ? dto.postalCode! : null,
                    shippingOtherDetails: isDelivery ? (dto.shippingOtherDetails || null) : null,
                    customerPoBase: dto.customerPoBase ?? null,
                    customerPoSuffix: null,
                    customerPoNumber: null,
                    BcBlanketSalesOrderId: projectBsoSnapshot.BcBlanketSalesOrderId,
                    bcBlanketOrderNo: projectBsoSnapshot.bcBlanketOrderNo,
                })),
                { transaction }
            )
            const persistedOrders: PersistedOrderIdentity[] = await Order.findAll({
                where: { orderCode: { [Op.in]: orderCodes } },
                attributes: ['id', 'orderCode'],
                transaction,
            })
            const ordersByCode = new Map<string, PersistedOrderIdentity>(
                persistedOrders.map((order) => [order.orderCode, order])
            )
            if (ordersByCode.size !== orderCount || orderCodes.length !== orderCount) {
                throw internalError('OrderCreationFailed')
            }

            const orders = orderCodes.map((orderCode) => {
                const order = ordersByCode.get(orderCode)
                if (!order) throw internalError('OrderCreationFailed')
                const suffix = buildOrderCustomerPoSuffix(order.id, poEnvCode)
                return {
                    id: Number(order.id),
                    orderCode,
                    suffix,
                    finalPo: buildOrderCustomerPoNumber(dto.customerPoBase, suffix),
                }
            })

            // Step 9: Save server-generated suffix/final PO in one primary-key-scoped UPDATE.
            // Replacement parameters escape values; the CASE structure is generated from a bounded batch.
            const replacements: Record<string, string | number | null | number[]> = {
                orderIds: orders.map((order) => order.id),
            }
            const suffixCases: string[] = []
            const poCases: string[] = []
            orders.forEach((order, index) => {
                replacements[`id${index}`] = order.id
                replacements[`suffix${index}`] = order.suffix
                replacements[`po${index}`] = order.finalPo
                suffixCases.push(`WHEN :id${index} THEN :suffix${index}`)
                poCases.push(`WHEN :id${index} THEN :po${index}`)
            })
            await sequelize.query(
                `UPDATE tb_order SET customerPoSuffix = CASE id ${suffixCases.join(' ')} END,
                 customerPoNumber = CASE id ${poCases.join(' ')} END WHERE id IN (:orderIds)`,
                { replacements, type: QueryTypes.UPDATE, transaction }
            )

            // Step 10: Persist full copied item sets and distinct audit transitions in bulk.
            const allOrderItems = this.buildOrderItems(orders, snapshots)
            await OrderItem.bulkCreate(allOrderItems, { transaction })

            // Both internal transitions retain separate audit rows, persisted in one INSERT.
            await bulkCreateOrderStatusLogUseCase.executeBatch({
                transitions: [
                    {
                        orders,
                        fromStatus: null,
                        toStatus: ORDER.STATUS.ORDER_CREATED,
                        actionByAccountId: CreatedByAccountId,
                        actorRole,
                    },
                    ...(autoApproveCustomerApproval ? [{
                        orders,
                        fromStatus: ORDER.STATUS.ORDER_CREATED,
                        toStatus: ORDER.STATUS.ORDER_SENT,
                        actionByAccountId: CreatedByAccountId,
                        actorRole,
                        note: 'Auto-approved customer approval for internal-created order',
                    }] : []),
                ],
                transaction,
            })

            return { orders: orders.map(({ id, orderCode }) => ({ id, orderCode })) }
        })

        // Step 11: Resolve recipients once and schedule best-effort post-commit effects.
        fireAndForget(`Notification:OrderCreate:${result.orders[0].id}`, async () => {
            const recipients = normalizeUserIds(
                autoApproveCustomerApproval
                    ? await resolveActiveUserIdsByPermission(PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN)
                    : await resolveActiveProjectUserIdsByPermission(projectId, PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER)
            )
            if (recipients.length > 0) {
                const notifications = this.buildNotifications(
                    result.orders, recipients, projectId,
                    autoApproveCustomerApproval ? 'ORDER_SENT' : 'ORDER_CREATED'
                )
                await Notification.bulkCreate(notifications)
            }
        })

        // Each queued email has its own catch/log path, so one failure cannot cancel siblings.
        for (const order of result.orders) {
            fireAndForget(`Email:OrderCreate:${order.id}`, () => limitCreateOrderEmail(async () => {
                return sendOrderEmailEventUseCase.execute({
                    eventType: autoApproveCustomerApproval
                        ? ORDER_EMAIL_EVENT.ORDER_APPROVED_ADMIN
                        : ORDER_EMAIL_EVENT.ORDER_CREATED,
                    orderId: order.id,
                    ...(autoApproveCustomerApproval ? { actorAccountId: CreatedByAccountId } : {}),
                })
            }))
        }

        return result
    }
}

export const createOrderUseCase = new CreateOrderUseCase()
