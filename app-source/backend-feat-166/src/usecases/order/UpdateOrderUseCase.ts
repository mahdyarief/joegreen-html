/**
 * UpdateOrderUseCase - Update an existing order
 *
 * Confirmed internal edits use saved technical snapshots and update allowed headers only.
 * Other editable statuses validate current masters before reconciling item identities.
 * Both paths recheck mutable state under the header lock and commit audit writes atomically.
 *
 * Editing affects one persisted order and never creates siblings from truckCount.
 */
import { v7 as uuidv7 } from 'uuid'
import { QueryTypes, Transaction } from 'sequelize'
import { validateAllOrThrow, validate } from '../../helpers/ZodHelper'
import { UpdateOrderSchema, UpdateOrderDto, OrderIdSchema } from '../../schemas/OrderSchema'
import { ORDER, PRODUCT_MASTER } from '../../constants/AppConstants'
import { PERMISSION_CODE } from '../../constants/permissions'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { matchesOrderDeliveryPeriod } from '../../helpers/OrderDeliveryPeriodHelper'
import { OrderModel } from '../../models/OrderModel'
import type { OrderItemModel } from '../../models/OrderItemModel'
import {
    validateProject,
    validateTruck,
    validateDeliveryDates,
    validateProductsWithAllowed,
    validateOrderPanelLengths,
    validateOrderExists,
} from './helpers/OrderValidationHelper'
import { validateTruckCapacity } from './helpers/OrderWeightHelper'
import { resolveOrderCustomerPoUpdate } from './helpers/OrderCustomerPoHelper'
import { buildOrderItemSnapshots, OrderItemInput } from './helpers/OrderSnapshotHelper'
import { resolveOrderProjectBsoHeader } from './helpers/OrderProjectBsoSnapshotHelper'
import {
    assertBcStagingRelevantUpdateAllowed,
    hasBcStagingRelevantOrderChange,
} from './helpers/OrderBcSyncGuardHelper'
import { assertNoProcessingBcSoStaging } from './helpers/OrderBcSoStagingProcessingGuardHelper'
import { createOrderStatusLogUseCase } from '../orderStatusLog'
import { notifyOrderEventUseCase } from '../notification/NotifyOrderEventUseCase'
import { accessDenied, badRequest } from '../../helpers/ErrorHelper'
import { permissionCheckHelper } from '../../helpers/PermissionCheckHelper'
import { canUserEditOrder } from './helpers/OrderPermissionHelper'
import {
    getOrderActionNote,
    ORDER_ACTION_LOG,
    getOrderTransitionNote,
    ORDER_TRANSITION_NOTE,
} from '../orderStatusLog/helpers/OrderStatusLogHelper'
import { fireAndForget } from '../../helpers/SafeExecute'
import { ORDER_EMAIL_EVENT, sendOrderEmailEventUseCase } from '../orderEmail'
import type { OrderEmailEventType } from '../orderEmail/types'
import { createOrderChangeLogUseCase } from '../orderChangeLog'
import {
    buildComparableOrderChangeLogItem,
    buildComparableOrderInformation,
    buildOrderChangeLogSummary,
} from './helpers/OrderChangeLogHelper'
import {
    ORDER_CHANGE_LOG_CHANGE_TYPE,
    OrderChangeLogChangeType,
    OrderChangeLogSummaryJson,
} from '../../types/OrderChangeLog'

interface UpdateOrderParams {
    orderId: string | number
    roleId: string
    userId: string
    actorRole: string
    customerId?: string | null
    activeProjectId?: string
    data: unknown
}

interface UpdateOrderResult {
    id: number
    orderCode: string
}

type OrderItemSnapshotForUpdate = ReturnType<typeof buildOrderItemSnapshots>['snapshots'][number]

type ExistingOrderItemRow = {
    id: string
    itemHash: string
    ProductMasterId: string
    category: string
    snapProductCode: string
    snapProductName: string
    snapDisplaySpecification: string | null
    lengthMm: number | null
    quantity: number
    /** Read under the item lock; retained commitments must never be overwritten by snapshots. */
    qtyProductionPlanned: number
    totalWeightKg: number
    displayOrder: number
    claimCount: number
}

type ReconcilePlan = {
    retained: Array<{
        existing: ExistingOrderItemRow
        snapshot: OrderItemSnapshotForUpdate
    }>
    inserts: OrderItemSnapshotForUpdate[]
    deletes: ExistingOrderItemRow[]
}

const TEMP_DISPLAY_ORDER_OFFSET = 10000

class UpdateOrderUseCase {
    /**
     * Decide whether the computed change summary should produce a persisted
     * change-log row and, later, an edit email candidate.
     */
    private hasMeaningfulOrderChangeSummary(summary: OrderChangeLogSummaryJson): boolean {
        return (
            summary.orderInformationChanges.length > 0
            || summary.panelItemsChanged
            || summary.accessoryItemsChanged
        )
    }

    /**
     * Map the current edit scenario into the persisted change-log event type.
     * This is intentionally broader than email triggers because customer own
     * edits are still valuable for audit history.
     */
    private resolveOrderChangeType(params: {
        isCustomer: boolean
        permissionCodes: string[]
        isCustomerRevisionSubmit: boolean
    }): OrderChangeLogChangeType {
        const {
            isCustomer,
            permissionCodes,
            isCustomerRevisionSubmit,
        } = params

        if (isCustomerRevisionSubmit) {
            return ORDER_CHANGE_LOG_CHANGE_TYPE.REVISION_SUBMITTED
        }

        if (!isCustomer) {
            return ORDER_CHANGE_LOG_CHANGE_TYPE.ADMIN_UPDATED
        }

        if (permissionCodes.includes(PERMISSION_CODE.ORDER.ORDER.UPDATE_PROJECT)) {
            return ORDER_CHANGE_LOG_CHANGE_TYPE.EXTERNAL_PROJECT_UPDATED
        }

        return ORDER_CHANGE_LOG_CHANGE_TYPE.CUSTOMER_UPDATED
    }

    /**
     * Map the current edit scenario into the optional PL-163 email event.
     * Only non-resubmission admin edits and external project-scoped edits
     * should send the new notification emails.
     */
    private resolveOrderEditEmailEvent(params: {
        isCustomer: boolean
        permissionCodes: string[]
        isStatusResubmission: boolean
    }) {
        const { isCustomer, permissionCodes, isStatusResubmission } = params

        if (isStatusResubmission) {
            return null
        }

        if (!isCustomer) {
            return ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_ADMIN
        }

        if (permissionCodes.includes(PERMISSION_CODE.ORDER.ORDER.UPDATE_PROJECT)) {
            return ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_PROJECT_EDITOR
        }

        return null
    }

    /**
     * Build a lookup map for new item snapshots and reject duplicate itemHash values.
     * itemHash is the domain identity for an order item: ProductMasterId + lengthMm.
     */
    private buildSnapshotMap(snapshots: OrderItemSnapshotForUpdate[]) {
        const snapshotMap = new Map<string, OrderItemSnapshotForUpdate>()

        for (const snapshot of snapshots) {
            if (snapshotMap.has(snapshot.itemHash)) {
                throw badRequest('OrderItemDuplicate')
            }
            snapshotMap.set(snapshot.itemHash, snapshot)
        }

        return snapshotMap
    }

    /**
     * Build a lookup map for current database rows by itemHash.
     */
    private buildExistingMap(existingItems: ExistingOrderItemRow[]) {
        return new Map(existingItems.map((item) => [item.itemHash, item]))
    }

    /**
     * Split incoming snapshots into retained, inserted, and deleted item groups.
     * This keeps OrderItemId stable for unchanged itemHash values.
     */
    private buildReconcilePlan(
        existingItems: ExistingOrderItemRow[],
        snapshots: OrderItemSnapshotForUpdate[]
    ): ReconcilePlan {
        const existingMap = this.buildExistingMap(existingItems)
        const snapshotMap = this.buildSnapshotMap(snapshots)

        const retained: ReconcilePlan['retained'] = []
        const inserts: OrderItemSnapshotForUpdate[] = []
        const deletes: ExistingOrderItemRow[] = []

        for (const snapshot of snapshots) {
            const existing = existingMap.get(snapshot.itemHash)
            if (existing) {
                retained.push({ existing, snapshot })
            } else {
                inserts.push(snapshot)
            }
        }

        for (const existing of existingItems) {
            if (!snapshotMap.has(existing.itemHash)) {
                deletes.push(existing)
            }
        }

        return { retained, inserts, deletes }
    }

    /**
     * Prevent edits that would invalidate replacement claims linked by OrderItemId.
     * Display-order-only changes stay allowed because they do not alter claim meaning.
     */
    private validateClaimGuard(plan: ReconcilePlan) {
        const removedClaimedItem = plan.deletes.find((item) => item.claimCount > 0)
        if (removedClaimedItem) {
            throw badRequest('OrderItemHasReplacementClaim')
        }

        const quantityChangedClaimedItem = plan.retained.find(({ existing, snapshot }) =>
            existing.claimCount > 0 && Number(existing.quantity) !== Number(snapshot.quantity)
        )
        if (quantityChangedClaimedItem) {
            throw badRequest('OrderItemHasReplacementClaim')
        }
    }

    /**
     * Load current order items for reconcile and lock them until this update transaction finishes.
     *
     * This is a read-for-write query: the result is used to decide which rows can be
     * updated, inserted, or deleted. `FOR UPDATE` prevents a concurrent edit from
     * changing the same order items while this transaction is reconciling them.
     *
     * Claim counts are loaded in a separate indexed query to keep the lock query simple
     * and avoid mixing `FOR UPDATE` with aggregate joins.
     */
    private async loadExistingOrderItems(orderId: number, transaction: Transaction) {
        const { sequelize } = DB_PRIMARY

        // Get current order items and lock them because reconcile may update/delete these rows.
        const existingItems = await sequelize.query<ExistingOrderItemRow>(
            `
                SELECT
                    oi.id,
                    oi.itemHash,
                    oi.ProductMasterId,
                    oi.category,
                    oi.snapProductCode,
                    oi.snapProductName,
                    oi.snapDisplaySpecification,
                    oi.lengthMm,
                    oi.quantity,
                    oi.qtyProductionPlanned,
                    oi.totalWeightKg,
                    oi.displayOrder,
                    0 AS claimCount
                FROM tb_order_item oi
                WHERE oi.OrderId = :orderId
                FOR UPDATE
            `,
            {
                type: QueryTypes.SELECT,
                replacements: { orderId },
                transaction,
            }
        )

        if (existingItems.length === 0) {
            return existingItems
        }

        // Check which current order items already have replacement claims.
        const claimRows = await sequelize.query<{ OrderItemId: string; claimCount: number }>(
            `
                SELECT
                    OrderItemId,
                    COUNT(id) AS claimCount
                FROM tb_order_replacement_claim_item
                WHERE OrderItemId IN (:orderItemIds)
                GROUP BY OrderItemId
            `,
            {
                type: QueryTypes.SELECT,
                replacements: {
                    orderItemIds: existingItems.map((item: ExistingOrderItemRow) => item.id),
                },
                transaction,
            }
        )

        const claimCountByItemId = new Map(
            claimRows.map((row: { OrderItemId: string; claimCount: number }) => [
                row.OrderItemId,
                Number(row.claimCount),
            ])
        )

        return existingItems.map((item: ExistingOrderItemRow) => ({
            ...item,
            claimCount: claimCountByItemId.get(item.id) ?? 0,
        }))
    }

    /**
     * Build insert rows for itemHash values that do not yet exist on the order.
     * Fulfillment fields are compatibility data because fulfillment is handled externally.
     */
    private buildOrderItemRows(orderId: number, snapshots: OrderItemSnapshotForUpdate[]) {
        return snapshots.map((snapshot) => ({
            id: uuidv7(),
            OrderId: orderId,
            ...snapshot,
            qtyOut: snapshot.quantity,
            qtyProductionPlanned: 0,
            fulfillmentStatus: ORDER.ORDER_ITEM_STATUS.FULFILLED,
        }))
    }

    /**
     * Move retained rows away from their final displayOrder values before bulk update.
     * MySQL checks unique keys row-by-row, so swaps like 1<->2 need temporary values.
     */
    private async moveDisplayOrdersToTemporaryValues(
        retained: ReconcilePlan['retained'],
        transaction: Transaction
    ) {
        if (retained.length === 0) {
            return
        }

        const { OrderItem, sequelize } = DB_PRIMARY
        await OrderItem.update(
            {
                displayOrder: sequelize.literal(`displayOrder + ${TEMP_DISPLAY_ORDER_OFFSET}`),
            },
            {
                where: {
                    id: retained.map(({ existing }) => existing.id),
                },
                transaction,
            }
        )
    }

    /**
     * Bulk update retained rows to their final snapshot and order values.
     * ItemId is intentionally excluded so confirmed item bindings are preserved.
     * qtyProductionPlanned is excluded because only the future planning writer owns commitments.
     * Historical BSO line references remain untouched; confirm uses current mappings.
     */
    private async bulkUpdateRetainedItems(
        retained: ReconcilePlan['retained'],
        transaction: Transaction
    ) {
        if (retained.length === 0) {
            return
        }

        const { sequelize } = DB_PRIMARY
        const replacements: Record<string, unknown> = {}
        const ids: string[] = []
        const fields = [
            'snapProductCode',
            'snapProductName',
            'snapDescription',
            'snapDisplaySpecification',
            'category',
            'snapWidthMm',
            'snapDryWeightPerM2',
            'lengthMm',
            'snapUnitOfMeasure',
            'snapUnitWeightKg',
            'quantity',
            'displayOrder',
            'totalWeightKg',
            'qtyOut',
            'fulfillmentStatus',
            'itemCode',
        ] as const
        const cases = fields.map((field) => {
            const clauses: string[] = []
            retained.forEach(({ existing, snapshot }, index) => {
                const idKey = `id_${index}`
                const valueKey = `${field}_${index}`
                replacements[idKey] = existing.id
                replacements[valueKey] =
                    field === 'qtyOut'
                        ? snapshot.quantity
                        : field === 'fulfillmentStatus'
                            ? ORDER.ORDER_ITEM_STATUS.FULFILLED
                            : snapshot[field]
                clauses.push(`WHEN :${idKey} THEN :${valueKey}`)
            })

            return `${field} = CASE id ${clauses.join(' ')} ELSE ${field} END`
        })

        retained.forEach(({ existing }) => {
            ids.push(existing.id)
        })

        replacements.ids = ids

        await sequelize.query(
            `
                UPDATE tb_order_item
                SET
                    ${cases.join(',\n                    ')}
                WHERE id IN (:ids)
            `,
            {
                replacements,
                transaction,
            }
        )
    }

    /**
     * Apply an authorized internal edit without refreshing saved technical data.
     * Compare locked fields against persisted rows, not current product/truck masters.
     * Header and audit writes share one transaction; item rows are never rewritten.
     */
    private async updateConfirmedOrder(
        order: OrderModel,
        dto: UpdateOrderDto,
        userId: string,
        actorRole: string
    ): Promise<UpdateOrderResult> {
        const { sequelize, OrderItem } = DB_PRIMARY
        const { result, changeLogId } = await sequelize.transaction(async (transaction: Transaction) => {
            // Step 1: Recheck lifecycle and project eligibility under the shared header lock.
            await order.reload({ transaction, lock: transaction.LOCK.UPDATE })
            if (order.status !== ORDER.STATUS.ORDER_CONFIRMED) {
                throw badRequest('OrderChangedDuringUpdate')
            }
            await assertNoProcessingBcSoStaging({ orderId: order.id, transaction })
            await validateProject(order.ProjectId, { requireBsoOrderable: true, transaction })

            // Step 2: Reject changes to locked headers and saved line identities or quantities.
            if (dto.fulfillmentMethod !== order.fulfillmentMethod ||
                (dto.TruckId ?? null) !== order.TruckId ||
                (dto.truckCount ?? null) !== order.truckCount ||
                (dto.customerPoBase !== undefined && dto.customerPoBase !== order.customerPoBase)) {
                throw badRequest('OrderConfirmedFieldsLocked')
            }

            const savedItems: Pick<OrderItemModel, 'ProductMasterId' | 'lengthMm' | 'quantity' | 'displayOrder'>[] = await OrderItem.findAll({
                where: { OrderId: order.id },
                attributes: ['ProductMasterId', 'lengthMm', 'quantity', 'displayOrder'],
                transaction,
                lock: transaction.LOCK.UPDATE,
            })
            // Schema validation guarantees unique display orders; array position is not identity.
            const itemsByDisplayOrder = new Map(savedItems.map(item => [item.displayOrder, item] as const))
            const itemsChanged = dto.items.length !== savedItems.length || dto.items.some(item => {
                const saved = itemsByDisplayOrder.get(item.displayOrder)
                return !saved || saved.ProductMasterId !== item.ProductMasterId ||
                    saved.lengthMm !== (item.lengthMm ?? null) || saved.quantity !== item.quantity
            })
            if (itemsChanged) {
                throw badRequest('OrderConfirmedFieldsLocked')
            }

            // Step 3: Validate changed dates without invalidating an unchanged historical schedule.
            const { deliveryStartDate, deliveryEndDate } = dto
            if (deliveryStartDate !== order.deliveryStartDate || deliveryEndDate !== order.deliveryEndDate) {
                await validateDeliveryDates(deliveryStartDate, deliveryEndDate, order.fulfillmentMethod)
            }

            // Step 4: Persist only allowed headers and date-consistent delivery metadata.
            const isDelivery = order.fulfillmentMethod === ORDER.FULFILLMENT_METHOD.DELIVERY
            const storedPeriod = isDelivery ? order.deliveryPeriod : null
            const changes = {
                deliveryStartDate,
                deliveryEndDate,
                deliveryPeriod: storedPeriod && matchesOrderDeliveryPeriod(deliveryStartDate, deliveryEndDate, storedPeriod)
                    ? storedPeriod
                    : null,
                ...(isDelivery && {
                    lorryCrane: dto.lorryCrane!,
                    shippingName: dto.shippingName!,
                    shippingCompany: dto.shippingCompany!,
                    shippingPhone: dto.shippingPhone || null,
                    shippingAddress: dto.shippingAddress!,
                    postalCode: dto.postalCode!,
                    shippingOtherDetails: dto.shippingOtherDetails || null,
                }),
            }
            const before = buildComparableOrderInformation(order)
            await order.update(changes, { transaction })
            // Both item sets are empty because this path preserves every saved item unchanged.
            const summary = buildOrderChangeLogSummary({
                before,
                after: buildComparableOrderInformation(order),
                beforeItems: [],
                afterItems: [],
            })
            // Step 5: Keep action/change auditing atomic with the permitted header edit.
            await createOrderStatusLogUseCase.execute({
                OrderId: order.id,
                fromStatus: order.status,
                toStatus: order.status,
                ActionByAccountId: userId,
                actorRole,
                note: getOrderActionNote(ORDER_ACTION_LOG.ADMIN_EDITED),
                transaction,
            })
            const log = this.hasMeaningfulOrderChangeSummary(summary)
                ? await createOrderChangeLogUseCase.execute({
                    OrderId: order.id,
                    ActionByAccountId: userId,
                    actorRole,
                    changeType: ORDER_CHANGE_LOG_CHANGE_TYPE.ADMIN_UPDATED,
                    summaryJson: summary,
                    transaction,
                })
                : null

            return { result: { id: order.id, orderCode: order.orderCode }, changeLogId: log?.id }
        })

        // Step 6: Dispatch email only after a meaningful change has committed.
        if (changeLogId) {
            this.sendEditEmail(ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_ADMIN, result.id, userId, changeLogId)
        }
        return result
    }

    /** Send a committed edit's change-log reference through the existing failure-isolated email flow. */
    private sendEditEmail(
        eventType: OrderEmailEventType,
        orderId: number,
        actorAccountId: string,
        orderChangeLogId: number
    ): void {
        fireAndForget(`Email:${eventType}`, async () => {
            await sendOrderEmailEventUseCase.execute({ eventType, orderId, actorAccountId, orderChangeLogId })
        })
    }

    /**
     * Update one order under RBAC, project, lifecycle, and BC staging guards.
     * Base edits reuse the stored suffix; omitted PO remains unchanged and legacy
     * references are readonly. Items are reconciled by identity to preserve claims.
     * Internal edits retain status. Permitted customer revisions reset approval.
     * Confirmed internal edits bypass master reconciliation; customer confirmed edits are rejected.
     * Current length rules apply only to new product/length identities, determined
     * from locked persisted items. Save never selects a BSO line or calls BC.
     */
    async execute(params: UpdateOrderParams): Promise<UpdateOrderResult> {
        const { roleId, userId, actorRole, customerId, activeProjectId, data } = params

        // Step 1: Validate the path and form DTO before any mutation.
        const { orderId } = validate(OrderIdSchema, { orderId: params.orderId })

        // Unregistered final PO/suffix inputs are stripped here rather than persisted.
        const dto = validateAllOrThrow<UpdateOrderDto>(UpdateOrderSchema, data)
        const isDelivery = dto.fulfillmentMethod === ORDER.FULFILLMENT_METHOD.DELIVERY

        // ========================================
        // PHASE 1: Validation (NO transaction)
        // ========================================

        // Step 2: Check order existence, processing state, and actor/project access.
        const order = await validateOrderExists(orderId)
        await assertNoProcessingBcSoStaging({ orderId })

        const permissionCodes = await permissionCheckHelper.getRolePermissionCodes(roleId)
        const isCustomer = isExternalAccount({ CustomerId: customerId })

        if (isCustomer) {
            if (!activeProjectId) {
                throw accessDenied('ProjectContextRequired')
            }

            // External edit permissions are project-scoped; ownership is checked separately below.
            if (order.ProjectId !== activeProjectId) {
                throw accessDenied('AccessDenied')
            }
        }

        const canEdit = canUserEditOrder(
            {
                status: order.status,
                CreatedByAccountId: order.CreatedByAccountId,
                isCustomerEditAllowed: order.isCustomerEditAllowed,
            },
            { userId, permissionCodes, isInternal: !isCustomer }
        )

        if (!canEdit) {
            throw isCustomer ? badRequest('OrderNotEditable') : accessDenied('AccessDenied')
        }

        if (order.status === ORDER.STATUS.ORDER_CONFIRMED) {
            // Choose the snapshot-preserving path before validating current product/truck eligibility.
            return this.updateConfirmedOrder(order, dto, userId, actorRole)
        }

        // Step 3: Validate the current project, products, and effective truck master.
        const productMasterIds = [...new Set(dto.items.map((item) => item.ProductMasterId))]

        // Category eligibility for SELF_COLLECTION stays centralized in the helper.
        const [project, productMap, truckSnapshot] = await Promise.all([
            // Use existing order's ProjectId (locked)
            validateProject(order.ProjectId, { requireBsoOrderable: true }),
            validateProductsWithAllowed(order.ProjectId, productMasterIds, dto.fulfillmentMethod),
            isDelivery ? validateTruck(dto.TruckId!) : Promise.resolve(null),
        ])

        // Step 4: Revalidate dates only when the requested window changes.
        const isScheduleChanged =
            dto.deliveryStartDate !== order.deliveryStartDate ||
            dto.deliveryEndDate !== order.deliveryEndDate

        // Re-check lead time/blackout only when the delivery or collection schedule changes.
        // This keeps existing orders editable even if today's settings would reject the old dates.
        if (isScheduleChanged) {
            await validateDeliveryDates(
                dto.deliveryStartDate,
                dto.deliveryEndDate,
                dto.fulfillmentMethod
            )
        }

        // Step 5: Require panel length before snapshots; range/step checks follow reconcile.
        for (const item of dto.items) {
            const product = productMap.get(item.ProductMasterId)!
            if (product.category === PRODUCT_MASTER.CATEGORY.PANEL) {
                if (!item.lengthMm) {
                    throw badRequest('PanelLengthRequired')
                }
            }
        }

        // Step 6: Build candidate item snapshots and validate aggregate truck capacity.
        const itemInputs: OrderItemInput[] = dto.items.map((item) => ({
            ProductMasterId: item.ProductMasterId,
            lengthMm: item.lengthMm,
            quantity: item.quantity,
            displayOrder: item.displayOrder,
        }))
        const { snapshots: candidateSnapshots, totalWeightKg } = buildOrderItemSnapshots(productMap, itemInputs)

        if (isDelivery && truckSnapshot) {
            validateTruckCapacity(
                totalWeightKg,
                truckSnapshot.truckMaxLoadTon,
                truckSnapshot.truckAboveToleranceTon,
                dto.truckCount!
            )
        }

        // Step 7: Determine whether this edit must reset customer approval.
        const isRejectedStatus =
            order.status === ORDER.STATUS.ORDER_REJECTED_BY_CUSTOMER ||
            order.status === ORDER.STATUS.ORDER_REJECTED_BY_ADMIN
        const isCustomerRevisionSubmit = isCustomer && dto.isRevisionSubmit && isRejectedStatus
        const shouldChangeStatus = isCustomerRevisionSubmit

        // ========================================
        // PHASE 2: Write (WITH transaction)
        // ========================================
        const { sequelize, Order, OrderItem } = DB_PRIMARY
        const orderChangeType = this.resolveOrderChangeType({
            isCustomer,
            permissionCodes,
            isCustomerRevisionSubmit,
        })

        let createdOrderChangeLogId: number | null = null

        const result = await sequelize.transaction(async (transaction: Transaction) => {
            // Step 8: Lock/reload the header and resolve PO edits from its saved suffix.
            const previousStatus = order.status
            const previousEditAllowed = order.isCustomerEditAllowed
            // Read the latest saved PO under the same lock used by confirmation/other edits.
            // Reject stale status/edit-window assumptions before applying lifecycle mutations.
            await order.reload({ transaction, lock: transaction.LOCK.UPDATE })
            if (order.status !== previousStatus || order.isCustomerEditAllowed !== previousEditAllowed) {
                throw badRequest('OrderChangedDuringUpdate')
            }
            await assertNoProcessingBcSoStaging({ orderId, transaction })
            const customerPoUpdate = resolveOrderCustomerPoUpdate(order, dto.customerPoBase)
            // Reconcile descriptive metadata from the locked header, never from edit input.
            const keepDeliveryMetadata = isDelivery &&
                order.fulfillmentMethod === ORDER.FULFILLMENT_METHOD.DELIVERY
            const storedDeliveryPeriod = keepDeliveryMetadata ? order.deliveryPeriod ?? null : null
            const deliveryPeriod = storedDeliveryPeriod && matchesOrderDeliveryPeriod(
                dto.deliveryStartDate,
                dto.deliveryEndDate,
                storedDeliveryPeriod
            ) ? storedDeliveryPeriod : null
            // The derived final PO drives both the staging-relevant diff and explicit DB fields.
            // Never merge server-owned PO fields from the raw request into this update.
            const existingItems = await this.loadExistingOrderItems(orderId, transaction)
            const snapshots = candidateSnapshots
            const reconcilePlan = this.buildReconcilePlan(existingItems, snapshots)
            // Identity changes become deletes/inserts; reject them before they can discard a commitment.
            if (reconcilePlan.deletes.some(item => item.qtyProductionPlanned > 0) ||
                reconcilePlan.retained.some(({ existing, snapshot }) => snapshot.quantity < existing.qtyProductionPlanned)) {
                throw badRequest('OrderProductionAllocationUpdateBlocked')
            }
            this.validateClaimGuard(reconcilePlan)
            // Reconcile, not a client flag, decides the legacy exemption. Quantity or
            // display-order edits retain the same product/length identity and still
            // pass the separate claim/staging guards; changed identities are inserts.
            validateOrderPanelLengths(productMap, reconcilePlan.inserts)

            // Step 9: Build comparable snapshots once for audit and BC relevance checks.
            const beforeOrderInformation = buildComparableOrderInformation({
                customerPoNumber: order.customerPoNumber,
                fulfillmentMethod: order.fulfillmentMethod,
                truckSize: order.truckSize,
                truckMaxLoadTon: order.truckMaxLoadTon,
                truckCount: order.truckCount,
                lorryCrane: order.lorryCrane,
                deliveryStartDate: order.deliveryStartDate,
                deliveryEndDate: order.deliveryEndDate,
                shippingName: order.shippingName,
                shippingCompany: order.shippingCompany,
                shippingPhone: order.shippingPhone,
                shippingAddress: order.shippingAddress,
                postalCode: order.postalCode,
                shippingOtherDetails: order.shippingOtherDetails,
            })
            const afterOrderInformation = buildComparableOrderInformation({
                customerPoNumber: customerPoUpdate.customerPoNumber,
                fulfillmentMethod: dto.fulfillmentMethod,
                truckSize: isDelivery ? truckSnapshot?.truckSize ?? null : null,
                truckMaxLoadTon: isDelivery ? truckSnapshot?.truckMaxLoadTon ?? null : null,
                truckCount: isDelivery ? dto.truckCount! : null,
                lorryCrane: isDelivery ? dto.lorryCrane! : null,
                deliveryStartDate: dto.deliveryStartDate,
                deliveryEndDate: dto.deliveryEndDate,
                shippingName: isDelivery ? dto.shippingName! : null,
                shippingCompany: isDelivery ? dto.shippingCompany! : null,
                shippingPhone: isDelivery ? (dto.shippingPhone || null) : null,
                shippingAddress: isDelivery ? dto.shippingAddress! : null,
                postalCode: isDelivery ? dto.postalCode! : null,
                shippingOtherDetails: isDelivery ? (dto.shippingOtherDetails || null) : null,
            })
            const beforeComparableItems = existingItems.map((item: ExistingOrderItemRow) =>
                buildComparableOrderChangeLogItem({
                    category: item.category,
                    ProductMasterId: item.ProductMasterId,
                    productCode: item.snapProductCode,
                    productName: item.snapProductName,
                    displaySpecification: item.snapDisplaySpecification,
                    lengthMm: item.lengthMm,
                    quantity: Number(item.quantity),
                    totalWeightKg: Number(item.totalWeightKg),
                })
            )
            const afterComparableItems = snapshots.map((snapshot: OrderItemSnapshotForUpdate) =>
                buildComparableOrderChangeLogItem({
                    category: snapshot.category,
                    ProductMasterId: snapshot.ProductMasterId,
                    productCode: snapshot.snapProductCode,
                    productName: snapshot.snapProductName,
                    displaySpecification: snapshot.snapDisplaySpecification,
                    lengthMm: snapshot.lengthMm,
                    quantity: Number(snapshot.quantity),
                    totalWeightKg: Number(snapshot.totalWeightKg),
                })
            )

            // Compute the structured diff before writing any header/item mutations.
            const orderChangeSummary = buildOrderChangeLogSummary({
                before: beforeOrderInformation,
                after: afterOrderInformation,
                beforeItems: beforeComparableItems,
                afterItems: afterComparableItems,
            })
            const hasStagingRelevantChange = hasBcStagingRelevantOrderChange(orderChangeSummary)

            // Step 10: Refuse staging-relevant edits with history; refresh only the BSO header.
            await assertBcStagingRelevantUpdateAllowed({
                orderId,
                hasStagingRelevantChange,
                transaction,
            })

            let projectBsoHeaderUpdate = {}
            if (hasStagingRelevantChange) {
                // Retained line snapshots are historical only; refresh the order header
                // from the trusted Project without binding any item to a candidate line.
                projectBsoHeaderUpdate = resolveOrderProjectBsoHeader(order.ProjectId, project)
            }

            // Step 11: Save the explicit header fields and any approval reset atomically.
            await Order.update(
                {
                    fulfillmentMethod: dto.fulfillmentMethod,
                    orderCreationMode: keepDeliveryMetadata ? order.orderCreationMode ?? null : null,
                    deliveryPeriod,
                    TruckId: isDelivery ? dto.TruckId! : null,
                    truckCount: isDelivery ? dto.truckCount! : null,
                    // Truck snapshot
                    truckSize: isDelivery ? truckSnapshot?.truckSize ?? null : null,
                    truckMaxLoadTon: isDelivery ? truckSnapshot?.truckMaxLoadTon ?? null : null,
                    truckBelowToleranceTon: isDelivery ? truckSnapshot?.truckBelowToleranceTon ?? null : null,
                    truckAboveToleranceTon: isDelivery ? truckSnapshot?.truckAboveToleranceTon ?? null : null,
                    // Delivery
                    lorryCrane: isDelivery ? dto.lorryCrane! : null,
                    totalWeightKg,
                    isFulfilled: true,
                    deliveryStartDate: dto.deliveryStartDate,
                    deliveryEndDate: dto.deliveryEndDate,
                    // Shipping
                    shippingName: isDelivery ? dto.shippingName! : null,
                    shippingCompany: isDelivery ? dto.shippingCompany! : null,
                    shippingPhone: isDelivery ? (dto.shippingPhone || null) : null,
                    shippingAddress: isDelivery ? dto.shippingAddress! : null,
                    postalCode: isDelivery ? dto.postalCode! : null,
                    shippingOtherDetails: isDelivery ? (dto.shippingOtherDetails || null) : null,
                    // Customer ref
                    ...customerPoUpdate,
                    // BC BSO snapshot is refreshed only when the edit affects SO staging.
                    ...projectBsoHeaderUpdate,
                    // Status (if revision submit)
                    ...(shouldChangeStatus && {
                        status: ORDER.STATUS.ORDER_CREATED,
                        rejectNote: null,
                    }),
                },
                { where: { id: orderId }, transaction }
            )

            // Step 12: Reconcile by itemHash so stable OrderItemId links
            // (replacement claims, reports, and item bindings) are preserved.
            await this.moveDisplayOrdersToTemporaryValues(reconcilePlan.retained, transaction)

            if (reconcilePlan.deletes.length > 0) {
                await OrderItem.destroy({
                    where: { id: reconcilePlan.deletes.map((item) => item.id) },
                    transaction,
                })
            }

            if (reconcilePlan.inserts.length > 0) {
                await OrderItem.bulkCreate(
                    this.buildOrderItemRows(orderId, reconcilePlan.inserts),
                    { transaction }
                )
            }

            await this.bulkUpdateRetainedItems(reconcilePlan.retained, transaction)

            // Step 13: Retain lifecycle/action audit events and a meaningful change-log diff.
            if (shouldChangeStatus) {
                await createOrderStatusLogUseCase.execute({
                    OrderId: orderId,
                    fromStatus: order.status,
                    toStatus: ORDER.STATUS.ORDER_CREATED,
                    ActionByAccountId: userId,
                    actorRole,
                    note: getOrderTransitionNote(ORDER_TRANSITION_NOTE.REVISION_SUBMITTED),
                    transaction,
                })
            } else if (!isCustomer) {
                // Admin edit is intentionally audit-only; approval status does not change.
                await createOrderStatusLogUseCase.execute({
                    OrderId: orderId,
                    fromStatus: order.status,
                    toStatus: order.status,
                    ActionByAccountId: userId,
                    actorRole,
                    note: getOrderActionNote(ORDER_ACTION_LOG.ADMIN_EDITED),
                    transaction,
                })
            }

            // Persist one immutable change-log row only when the diff is meaningful.
            if (this.hasMeaningfulOrderChangeSummary(orderChangeSummary)) {
                const createdChangeLog = await createOrderChangeLogUseCase.execute({
                    OrderId: orderId,
                    ActionByAccountId: userId,
                    actorRole,
                    changeType: orderChangeType,
                    summaryJson: orderChangeSummary,
                    transaction,
                })
                createdOrderChangeLogId = createdChangeLog.id
            }

            return {
                id: order.id,
                orderCode: order.orderCode,
            }
        })

        // Step 14: Dispatch the existing notification/email flows after commit.
        if (shouldChangeStatus) {
            await notifyOrderEventUseCase.execute({
                type: 'ORDER_REVISION_SUBMITTED',
                orderId: result.id,
                orderCode: result.orderCode,
                projectId: order.ProjectId,
            })

            // Notify customer approvers only when the update acts as a true resubmission
            // and resets the workflow back to customer approval.
            fireAndForget('Email:OrderUpdated', async () => {
                await sendOrderEmailEventUseCase.execute({
                    eventType: ORDER_EMAIL_EVENT.ORDER_UPDATED,
                    orderId: result.id,
                })
            })
        }

        const orderEditEmailEvent = this.resolveOrderEditEmailEvent({
            isCustomer,
            permissionCodes,
            isStatusResubmission: shouldChangeStatus,
        })

        // Keep edit-email routing separate from approval-resubmission notifications.
        if (orderEditEmailEvent && createdOrderChangeLogId) {
            this.sendEditEmail(orderEditEmailEvent, result.id, userId, createdOrderChangeLogId)
        }

        return result
    }
}

export const updateOrderUseCase = new UpdateOrderUseCase()
