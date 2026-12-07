import { v7 as uuidv7 } from 'uuid'
import { Transaction } from 'sequelize'
import { validateAllOrThrow } from '../../helpers/ZodHelper'
import { badRequest } from '../../helpers/ErrorHelper'
import {
    CreateOrderReplacementClaimSchema,
    CreateOrderReplacementClaimDto,
} from '../../schemas/OrderReplacementClaimSchema'
import {
    ORDER,
    // ORDER_LOG_EVENT_TYPE, // PM update 18/05/2026: uncomment when replacement-claim timeline logs are re-enabled.
    ORDER_REPLACEMENT_CLAIM,
    PRODUCT_MASTER,
    OrderStatusType,
} from '../../constants/AppConstants'
import { isExternalAccount } from '../../helpers/AuthContextHelper'
import { confirmUploadBatchUseCase } from '../upload'
import { assertProjectBsoOrderableByProjectId } from '../order/helpers/OrderValidationHelper'
// import { createOrderStatusLogUseCase } from '../orderStatusLog' // PM update 18/05/2026: uncomment when replacement-claim timeline logs are re-enabled.
// import { ORDER_REPLACEMENT_CLAIM_LOG_NOTE } from '../orderStatusLog/helpers/OrderStatusLogHelper' // PM update 18/05/2026: uncomment when replacement-claim timeline logs are re-enabled.

/**
 * CreateOrderReplacementClaimUseCase
 *
 * Flow:
 * 1. Validate payload
 * 2. Validate order eligibility (exists, confirmed, and project-scoped for external account)
 * 3. Validate item ownership, claimQty bounds, and displayOrder uniqueness
 * 4. Confirm photo uploads (if any)
 * 5. Persist claim header/items/photos atomically
 * 6. Keep replacement-claim submitted order-log wiring commented until PM confirms rollout
 */
interface CreateOrderReplacementClaimParams {
    data: unknown
    CreatedByAccountId: string
    customerId?: string | null
    activeProjectId?: string
    actorRole?: string
}

interface CreateOrderReplacementClaimResult {
    id: string
    OrderId: number
    type: string
    status: string
    code: string | null
    totalItems: number
}

export class CreateOrderReplacementClaimUseCase {
    /**
     * Create replacement claim with optional photo uploads.
     *
     * @param params - Create claim input + actor/account context
     * @param params.data - Request payload (OrderId + items)
     * @param params.CreatedByAccountId - Actor account ID
     * @param params.customerId - Customer marker for external account check
     * @param params.activeProjectId - Active project scope for external account
     * @param params.actorRole - Actor role label for replacement-claim submitted order log when PM hold is lifted
     * @returns Created replacement claim summary
     */
    async execute(params: CreateOrderReplacementClaimParams): Promise<CreateOrderReplacementClaimResult> {
        const { data, CreatedByAccountId, customerId, activeProjectId, actorRole } = params
        // 1) Validate payload
        const dto = validateAllOrThrow<CreateOrderReplacementClaimDto>(CreateOrderReplacementClaimSchema, data)

        const {
            Order,
            OrderItem,
            OrderReplacementClaim,
            OrderReplacementClaimItem,
            OrderReplacementClaimItemPhoto,
            sequelize,
        } = DB_PRIMARY

        // 2) Validate order eligibility in one query
        const orderWhere: any = {
            id: dto.OrderId,
            status: ORDER.STATUS.ORDER_CONFIRMED,
        }
        if (isExternalAccount({ CustomerId: customerId }) && activeProjectId) {
            orderWhere.ProjectId = activeProjectId
        }
        const order = await Order.findOne({
            where: orderWhere,
            attributes: ['id', 'ProjectId', 'status'],
        })
        if (!order) {
            throw badRequest('OrderMustBeConfirmedForReplacementClaim')
        }

        await assertProjectBsoOrderableByProjectId(order.ProjectId)

        // 3) Validate item ownership, qty bound, reason category, and displayOrder uniqueness
        await this.validateClaimItems(OrderItem, dto, order.id)

        // 4) Build optional photo upload payload
        const photoUploadIds = this.collectUniquePhotoUploadIds(dto)

        // 5) Confirm uploads (if any) and persist all claim data atomically
        const result = photoUploadIds.length > 0
            ? await confirmUploadBatchUseCase.withTransaction(
                {
                    accountId: CreatedByAccountId,
                    expectedContext: 'order:replacement-claim-photo',
                    data: { uploadIds: photoUploadIds },
                },
                async (_prepared, transaction) =>
                    this.persistClaim({
                        transaction,
                        dto,
                        orderId: order.id,
                        orderStatus: order.status,
                        CreatedByAccountId,
                        actorRole,
                        OrderReplacementClaim,
                        OrderReplacementClaimItem,
                        OrderReplacementClaimItemPhoto,
                    })
            )
            : await sequelize.transaction(async (transaction: Transaction) =>
                this.persistClaim({
                    transaction,
                    dto,
                    orderId: order.id,
                    orderStatus: order.status,
                    CreatedByAccountId,
                    actorRole,
                    OrderReplacementClaim,
                    OrderReplacementClaimItem,
                    OrderReplacementClaimItemPhoto,
                })
            )

        return result
    }

    /**
     * Validate claim items:
     * - each OrderItem belongs to target order
     * - claimQty does not exceed ordered quantity
     * - reasonCode matches the stored OrderItem category
     * - displayOrder is unique per claim request
     *
     * @param OrderItem - OrderItem model
     * @param dto - Validated claim create DTO
     * @param orderId - Target order ID
     */
    private async validateClaimItems(OrderItem: any, dto: CreateOrderReplacementClaimDto, orderId: number) {
        const orderItemIds = [...new Set(dto.items.map((item) => item.OrderItemId))]
        const orderItems = await OrderItem.findAll({
            where: {
                id: orderItemIds,
                OrderId: orderId,
            },
            attributes: ['id', 'quantity', 'category'],
        })
        const itemById = new Map<string, { quantity: number; category: string }>(
            orderItems.map((item: any) => [
                item.id,
                { quantity: Number(item.quantity), category: item.category },
            ])
        )
        const reasonCodesByCategory: Record<string, Set<string>> = {
            [PRODUCT_MASTER.CATEGORY.PANEL]: new Set(Object.values(ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL)),
            [PRODUCT_MASTER.CATEGORY.ACCESSORY]: new Set(Object.values(ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY)),
        }
        const displayOrders = new Set<number>()

        for (const item of dto.items) {
            const orderItem = itemById.get(item.OrderItemId)
            if (!orderItem) {
                throw badRequest('OrderItemNotBelongToOrder')
            }
            if (item.claimQty > orderItem.quantity) {
                throw badRequest('ClaimQtyExceedsOrderedQty')
            }
            if (!reasonCodesByCategory[orderItem.category]?.has(item.reasonCode)) {
                throw badRequest('ReplacementClaimReasonCodeCategoryMismatch')
            }
            if (displayOrders.has(item.displayOrder)) {
                throw badRequest('ReplacementClaimDisplayOrderMustBeUnique')
            }
            displayOrders.add(item.displayOrder)
        }
    }

    /**
     * Collect and validate unique photo upload IDs across all items.
     *
     * @param dto - Validated claim create DTO
     * @returns Flattened unique upload IDs
     */
    private collectUniquePhotoUploadIds(dto: CreateOrderReplacementClaimDto): string[] {
        const photoUploadIds = dto.items.flatMap((item) => item.photoUploadIds || [])
        if (new Set(photoUploadIds).size !== photoUploadIds.length) {
            throw badRequest('UploadIdsMustBeUnique')
        }
        return photoUploadIds
    }

    /**
     * Persist replacement claim header, claim items, and optional photo mappings.
     *
     * @param params - Persist dependencies and runtime data
     * @param params.transaction - Active transaction
     * @param params.dto - Validated claim create DTO
     * @param params.orderId - Target order ID
     * @param params.orderStatus - Current order status for timeline log when PM hold is lifted
     * @param params.CreatedByAccountId - Actor account ID
     * @param params.actorRole - Actor role label for replacement-claim submitted order log when PM hold is lifted
     * @param params.OrderReplacementClaim - Claim model
     * @param params.OrderReplacementClaimItem - Claim item model
     * @param params.OrderReplacementClaimItemPhoto - Claim item photo model
     * @returns Created replacement claim summary
     */
    private async persistClaim(params: {
        transaction: Transaction
        dto: CreateOrderReplacementClaimDto
        orderId: number
        orderStatus: OrderStatusType
        CreatedByAccountId: string
        actorRole?: string
        OrderReplacementClaim: any
        OrderReplacementClaimItem: any
        OrderReplacementClaimItemPhoto: any
    }): Promise<CreateOrderReplacementClaimResult> {
        const {
            transaction,
            dto,
            orderId,
            orderStatus,
            CreatedByAccountId,
            actorRole,
            OrderReplacementClaim,
            OrderReplacementClaimItem,
            OrderReplacementClaimItemPhoto,
        } = params

        const claim = await OrderReplacementClaim.create(
            {
                id: uuidv7(),
                OrderId: orderId,
                type: dto.type,
                status: ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED,
                CreatedByAccountId,
            },
            { transaction }
        )

        const claimItems = dto.items.map((item) => ({
            id: uuidv7(),
            OrderReplacementClaimId: claim.id,
            OrderItemId: item.OrderItemId,
            claimQty: item.claimQty,
            approvedQty: 0,
            displayOrder: item.displayOrder,
            reasonCode: item.reasonCode,
            reason: null,
        }))
        await OrderReplacementClaimItem.bulkCreate(claimItems, { transaction })

        const photoRows = dto.items.flatMap((item, index) =>
            (item.photoUploadIds || []).map((uploadId) => ({
                id: uuidv7(),
                OrderReplacementClaimItemId: claimItems[index].id,
                UploadId: uploadId,
            }))
        )
        if (photoRows.length > 0) {
            await OrderReplacementClaimItemPhoto.bulkCreate(photoRows, { transaction })
        }

        // PM update 18/05/2026:
        // Replacement claim timeline logs are temporarily disabled.
        // Keep event constants/DB columns/API contract available, but do not
        // persist claim events to tb_order_status_log until PM confirms rollout.
        //
        // await createOrderStatusLogUseCase.execute({
        //     OrderId: orderId,
        //     fromStatus: orderStatus,
        //     toStatus: orderStatus,
        //     ActionByAccountId: CreatedByAccountId,
        //     actorRole: actorRole || 'Customer',
        //     note: ORDER_REPLACEMENT_CLAIM_LOG_NOTE.SUBMITTED,
        //     eventType: ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_SUBMITTED,
        //     OrderReplacementClaimId: claim.id,
        //     transaction,
        // })

        return {
            id: claim.id,
            OrderId: claim.OrderId,
            type: claim.type,
            status: claim.status,
            code: claim.code,
            totalItems: claimItems.length,
        }
    }
}

export const createOrderReplacementClaimUseCase = new CreateOrderReplacementClaimUseCase()
