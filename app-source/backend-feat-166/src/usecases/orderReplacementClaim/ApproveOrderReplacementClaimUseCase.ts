import { Op, Transaction } from 'sequelize'
import { validate } from '../../helpers/ZodHelper'
import { badRequest, entityNotFound } from '../../helpers/ErrorHelper'
import {
    ReplacementClaimIdSchema,
    ReplacementClaimApprovalSchema,
    ReplacementClaimApprovalDto,
} from '../../schemas/OrderReplacementClaimSchema'
import {
    ORDER_LOG_EVENT_TYPE,
    ORDER_REPLACEMENT_CLAIM,
    OrderLogEventType,
    OrderReplacementClaimStatusType,
} from '../../constants/AppConstants'
import { fireAndForget } from '../../helpers/SafeExecute'
import { OrderReplacementClaimModel } from '../../models/OrderReplacementClaimModel'
import { ORDER_EMAIL_EVENT, sendOrderEmailEventUseCase } from '../orderEmail'
// import { createOrderStatusLogUseCase } from '../orderStatusLog' // PM update 18/05/2026: uncomment when replacement-claim timeline logs are re-enabled.
import { ORDER_REPLACEMENT_CLAIM_LOG_NOTE } from '../orderStatusLog/helpers/OrderStatusLogHelper'

/**
 * ApproveOrderReplacementClaimUseCase
 *
 * Flow:
 * 1. Validate path/body payload.
 * 2. Validate claim transition and approve payload (outside transaction).
 * 3. Apply under-review, approve, or reject transition atomically in transaction.
 * 4. Replacement-claim order timeline event wiring is kept but temporarily disabled.
 * 5. Send replacement-claim emails asynchronously after successful transitions.
 */
interface ApproveOrderReplacementClaimParams {
    replacementClaimId: unknown
    ReviewedByAccountId: string
    data: unknown
    actorRole?: string
}

interface ApproveOrderReplacementClaimResult {
    id: string
    status: string
    code: string | null
}

type ApprovalItem = {
    id: string
    approvedQty: number
}

const REVIEWABLE_CLAIM_STATUSES: OrderReplacementClaimStatusType[] = [
    ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED,
    ORDER_REPLACEMENT_CLAIM.STATUS.UNDER_REVIEW,
]

const APPROVED_REMINDER_EVENT_BY_CLAIM_TYPE = {
    [ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT]: ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER,
    [ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT]: ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER,
} as const

export class ApproveOrderReplacementClaimUseCase {
    /**
     * Validate claim existence/state and (for approve action) validate payload
     * against replacement-claim items.
     *
     * @param id - Replacement claim UUID.
     * @param action - Review action from ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.
     * @param approvalItems - Requested approved quantities keyed by claim item ID.
     * @throws 404 entityNotFound when claim does not exist.
     * @throws 400 badRequest when claim already reviewed or payload is invalid.
     */
    private async validateAndGetClaim(
        id: string,
        action: ReplacementClaimApprovalDto['action'],
        approvalItems: ApprovalItem[]
    ): Promise<OrderReplacementClaimModel> {
        const { OrderReplacementClaim, OrderReplacementClaimItem, Order } = DB_PRIMARY
        const claim = await OrderReplacementClaim.findByPk(id, {
            include: [
                {
                    model: Order,
                    as: 'Order',
                    attributes: ['id', 'orderCode', 'status'],
                },
            ],
        })
        if (!claim) {
            throw entityNotFound('OrderReplacementClaim')
        }
        if (
            action === ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW
            && claim.status !== ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED
        ) {
            throw badRequest('ReplacementClaimAlreadyReviewed')
        }
        if (
            action !== ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW
            && !REVIEWABLE_CLAIM_STATUSES.includes(claim.status as OrderReplacementClaimStatusType)
        ) {
            throw badRequest('ReplacementClaimAlreadyReviewed')
        }
        if (action !== ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE) {
            return claim
        }


        // Validate approve payload against all claim items
        const claimItems = await OrderReplacementClaimItem.findAll({
            where: { OrderReplacementClaimId: id },
            attributes: ['id', 'claimQty'],
        })
        if (claimItems.length === 0) {
            throw badRequest('OrderReplacementClaimItemsMissing')
        }

        const claimItemById = new Map<string, { claimQty: number }>(
            claimItems.map((item: { id: string; claimQty: number | string }) => [
                item.id,
                { claimQty: Number(item.claimQty) },
            ])
        )
        if (approvalItems.length !== claimItems.length) {
            throw badRequest('ApprovedQtyItemsMismatch')
        }
        let hasPositiveApprovedQty = false
        for (const approvalItem of approvalItems) {
            const claimItem = claimItemById.get(approvalItem.id)
            if (!claimItem) {
                throw badRequest('ApprovedQtyItemsMismatch')
            }
            if (approvalItem.approvedQty > claimItem.claimQty) {
                throw badRequest('ApprovedQtyExceedsClaimQty')
            }
            if (approvalItem.approvedQty > 0) {
                hasPositiveApprovedQty = true
            }
        }
        if (!hasPositiveApprovedQty) {
            throw badRequest('ApprovedQtyAllZero')
        }

        return claim
    }

    /**
     * Apply reject transition to replacement claim.
     *
     * @param claim - Replacement claim instance.
     * @param ReviewedByAccountId - Reviewer account ID.
     * @param note - Optional reject note from request payload.
     * @param reviewedAt - Review timestamp.
     * @param actorRole - Actor role label retained for disabled timeline-log wiring.
     * @param transaction - Active transaction.
     */
    private async rejectClaim(
        claim: OrderReplacementClaimModel,
        ReviewedByAccountId: string,
        note: string | undefined,
        reviewedAt: Date,
        actorRole: string | undefined,
        transaction: Transaction
    ): Promise<ApproveOrderReplacementClaimResult> {
        const { OrderReplacementClaim, OrderReplacementClaimItem } = DB_PRIMARY
        const [affectedRows] = await OrderReplacementClaim.update(
            {
                status: ORDER_REPLACEMENT_CLAIM.STATUS.REJECTED,
                ReviewedByAccountId,
                reviewedAt,
                rejectReason: note?.trim() || null,
            },
            {
                where: {
                    id: claim.id,
                    status: { [Op.in]: REVIEWABLE_CLAIM_STATUSES },
                },
                transaction,
            }
        )
        if (affectedRows !== 1) {
            throw badRequest('ReplacementClaimAlreadyReviewed')
        }

        await OrderReplacementClaimItem.update(
            { approvedQty: 0 },
            {
                where: { OrderReplacementClaimId: claim.id },
                transaction,
            }
        )

        await this.createReplacementClaimOrderLog({
            claim,
            ActionByAccountId: ReviewedByAccountId,
            actorRole,
            eventType: ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_REJECTED,
            note: ORDER_REPLACEMENT_CLAIM_LOG_NOTE.REJECTED,
            transaction,
        })

        return {
            id: claim.id,
            status: ORDER_REPLACEMENT_CLAIM.STATUS.REJECTED,
            code: claim.code,
        }
    }

    /**
     * Apply approve transition and generate per-order sequence code.
     *
     * @param claim - Replacement claim instance.
     * @param ReviewedByAccountId - Reviewer account ID.
     * @param reviewedAt - Review timestamp.
     * @param approvalItems - Approved qty payload for all replacement-claim items.
     * @param actorRole - Actor role label retained for disabled timeline-log wiring.
     * @param transaction - Active transaction.
     */
    private async approveClaim(
        claim: OrderReplacementClaimModel,
        ReviewedByAccountId: string,
        reviewedAt: Date,
        approvalItems: ApprovalItem[],
        actorRole: string | undefined,
        transaction: Transaction
    ): Promise<ApproveOrderReplacementClaimResult> {
        const { OrderReplacementClaim } = DB_PRIMARY
        await this.bulkUpdateApprovedQty(
            claim.id,
            approvalItems,
            transaction
        )

        const lastApproved = await OrderReplacementClaim.findOne({
            where: {
                OrderId: claim.OrderId,
                status: ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED,
            },
            attributes: ['approvalSequence'],
            order: [['approvalSequence', 'DESC']],
            transaction,
            lock: transaction.LOCK.UPDATE,
        })

        const nextSequence = (lastApproved?.approvalSequence || 0) + 1
        const orderCode = claim.Order?.orderCode
        const generatedCode = `${ORDER_REPLACEMENT_CLAIM.CODE_PREFIX}-${orderCode}-${nextSequence}`

        const [affectedRows] = await OrderReplacementClaim.update(
            {
                status: ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED,
                ReviewedByAccountId,
                reviewedAt,
                rejectReason: null,
                approvalSequence: nextSequence,
                code: generatedCode,
            },
            {
                where: {
                    id: claim.id,
                    status: { [Op.in]: REVIEWABLE_CLAIM_STATUSES },
                },
                transaction,
            }
        )
        if (affectedRows !== 1) {
            throw badRequest('ReplacementClaimAlreadyReviewed')
        }

        await this.createReplacementClaimOrderLog({
            claim,
            ActionByAccountId: ReviewedByAccountId,
            actorRole,
            eventType: ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_APPROVED,
            note: ORDER_REPLACEMENT_CLAIM_LOG_NOTE.APPROVED,
            transaction,
        })

        return {
            id: claim.id,
            status: ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED,
            code: generatedCode,
        }
    }

    /**
     * Move a submitted claim into field-review state without final approval metadata.
     *
     * @param claim - Replacement claim instance.
     * @param ReviewedByAccountId - Account ID that marks claim as under review.
     * @param actorRole - Actor role label retained for disabled timeline-log wiring.
     * @param transaction - Active transaction.
     * @returns Claim id, UNDER_REVIEW status, and nullable existing code.
     */
    private async markUnderReview(
        claim: OrderReplacementClaimModel,
        ReviewedByAccountId: string,
        actorRole: string | undefined,
        transaction: Transaction
    ): Promise<ApproveOrderReplacementClaimResult> {
        const { OrderReplacementClaim } = DB_PRIMARY
        const [affectedRows] = await OrderReplacementClaim.update(
            {
                status: ORDER_REPLACEMENT_CLAIM.STATUS.UNDER_REVIEW,
                rejectReason: null,
            },
            {
                where: {
                    id: claim.id,
                    status: ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED,
                },
                transaction,
            }
        )
        if (affectedRows !== 1) {
            throw badRequest('ReplacementClaimAlreadyReviewed')
        }

        await this.createReplacementClaimOrderLog({
            claim,
            ActionByAccountId: ReviewedByAccountId,
            actorRole,
            eventType: ORDER_LOG_EVENT_TYPE.REPLACEMENT_CLAIM_UNDER_REVIEW,
            note: ORDER_REPLACEMENT_CLAIM_LOG_NOTE.UNDER_REVIEW,
            transaction,
        })

        return {
            id: claim.id,
            status: ORDER_REPLACEMENT_CLAIM.STATUS.UNDER_REVIEW,
            code: claim.code,
        }
    }

    /**
     * Keep order timeline event wiring for replacement-claim review actions.
     *
     * Replacement-claim events keep fromStatus/toStatus as the current order status,
     * while eventType/statusLabel identify the claim-specific timeline meaning.
     *
     * @param params - Timeline event parameters and active transaction, retained for future rollout.
     */
    private async createReplacementClaimOrderLog(params: {
        claim: OrderReplacementClaimModel
        ActionByAccountId: string
        actorRole?: string
        eventType: OrderLogEventType
        note: string
        transaction: Transaction
    }) {
        // PM update 18/05/2026:
        // Replacement claim timeline logs are temporarily disabled.
        // Keep event constants/DB columns/API contract available, but do not
        // persist claim events to tb_order_status_log until PM confirms rollout.
        //
        // const { claim, ActionByAccountId, actorRole, eventType, note, transaction } = params
        // const orderStatus = claim.Order?.status
        // if (!orderStatus) {
        //     throw entityNotFound('Order')
        // }
        //
        // await createOrderStatusLogUseCase.execute({
        //     OrderId: claim.OrderId,
        //     fromStatus: orderStatus,
        //     toStatus: orderStatus,
        //     ActionByAccountId,
        //     actorRole: actorRole || 'Admin',
        //     note,
        //     eventType,
        //     OrderReplacementClaimId: claim.id,
        //     transaction,
        // })
        void params
    }

    /**
     * Update approved qty for multiple replacement-claim items in one SQL statement.
     *
     * Uses `CASE WHEN` to avoid N update queries and constrains scope by claim ID.
     *
     * @param claimId - Replacement claim ID whose items are being updated.
     * @param approvalItems - Approved quantity per replacement-claim item.
     * @param transaction - Active transaction.
     */
    private async bulkUpdateApprovedQty(
        claimId: string,
        approvalItems: ApprovalItem[],
        transaction: Transaction
    ) {
        const { OrderReplacementClaimItem } = DB_PRIMARY
        const ids = approvalItems.map((item) => item.id)
        const now = new Date()
        const caseClauses: string[] = []
        const replacements: Record<string, unknown> = {
            now,
            claimId,
            ids,
        }

        approvalItems.forEach((item, index) => {
            const idKey = `id_${index}`
            const qtyKey = `qty_${index}`
            caseClauses.push(`WHEN :${idKey} THEN :${qtyKey}`)
            replacements[idKey] = item.id
            replacements[qtyKey] = item.approvedQty
        })

        const tableName = OrderReplacementClaimItem.getTableName()
        await DB_PRIMARY.sequelize.query(
            `
                UPDATE ${tableName}
                SET
                    approvedQty = CASE id
                        ${caseClauses.join('\n                        ')}
                        ELSE approvedQty
                    END,
                    updatedAt = :now
                WHERE OrderReplacementClaimId = :claimId AND id IN (:ids)
            `,
            {
                replacements,
                transaction,
            }
        )
    }

    /**
     * Mark under review, approve, or reject a replacement claim.
     *
     * Under-review and approved-reminder emails are sent asynchronously after
     * the transaction succeeds.
     *
     * @param params - Execution parameters including claim id, reviewer id, actor role, and action payload.
     * @returns Claim id, latest status, and generated code (nullable).
     */
    async execute(params: ApproveOrderReplacementClaimParams): Promise<ApproveOrderReplacementClaimResult> {
        const { replacementClaimId, ReviewedByAccountId, data, actorRole } = params

        // 1) Validate path/body
        const { replacementClaimId: id } = validate(ReplacementClaimIdSchema, { replacementClaimId })
        const dto = validate<ReplacementClaimApprovalDto>(ReplacementClaimApprovalSchema, data)

        const { sequelize } = DB_PRIMARY

        // 2) Validate claim + approve payload outside transaction
        const claim = await this.validateAndGetClaim(
            id,
            dto.action,
            dto.items || []
        )

        const result = await sequelize.transaction(async (transaction: Transaction) => {
            const reviewedAt = new Date()

            // 3a) Under-review transition
            if (dto.action === ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW) {
                return this.markUnderReview(
                    claim,
                    ReviewedByAccountId,
                    actorRole,
                    transaction
                )
            }

            // 3b) Reject transition
            if (dto.action === ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.REJECT) {
                return this.rejectClaim(
                    claim,
                    ReviewedByAccountId,
                    dto.note,
                    reviewedAt,
                    actorRole,
                    transaction
                )
            }

            // 3c) Approve transition with per-order running sequence
            return this.approveClaim(
                claim,
                ReviewedByAccountId,
                reviewedAt,
                dto.items || [],
                actorRole,
                transaction
            )
        })

        if (dto.action === ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW) {
            fireAndForget('Email:ReplacementClaimUnderReview', async () => {
                await sendOrderEmailEventUseCase.execute({
                    eventType: ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_UNDER_REVIEW,
                    orderId: claim.OrderId,
                    replacementClaimId: claim.id,
                })
            })
        }

        if (dto.action === ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE) {
            const eventType = APPROVED_REMINDER_EVENT_BY_CLAIM_TYPE[
                claim.type as keyof typeof APPROVED_REMINDER_EVENT_BY_CLAIM_TYPE
            ]

            if (eventType) {
                fireAndForget('Email:ReplacementClaimApprovedReminder', async () => {
                    await sendOrderEmailEventUseCase.execute({
                        eventType,
                        orderId: claim.OrderId,
                        replacementClaimId: claim.id,
                    })
                })
            }
        }

        return result
    }
}

export const approveOrderReplacementClaimUseCase = new ApproveOrderReplacementClaimUseCase()
