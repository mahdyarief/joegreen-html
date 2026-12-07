/**
 * Order Replacement Claim Schemas
 */
import { z } from '../helpers/ZodHelper'
import { ORDER_REPLACEMENT_CLAIM } from '../constants/AppConstants'
import {
    listQueryFields,
    paginationFields,
    uuidField,
    optionalTrimmedQueryStringField,
} from './CommonSchema'

// ============================================
// PARAMS
// ============================================
export const ReplacementClaimIdSchema = z.object({
    replacementClaimId: uuidField,
})

export type ReplacementClaimIdDto = z.infer<typeof ReplacementClaimIdSchema>

export const ReplacementClaimItemSchema = z.object({
    OrderItemId: uuidField,
    claimQty: z.coerce.number().int().positive(),
    displayOrder: z.coerce.number().int().positive(),
    reasonCode: z.enum([
        ...Object.values(ORDER_REPLACEMENT_CLAIM.REASON_CODE.PANEL),
        ...Object.values(ORDER_REPLACEMENT_CLAIM.REASON_CODE.ACCESSORY),
    ]),
    photoUploadIds: z.array(uuidField).max(5)
        .refine((ids) => new Set(ids).size === ids.length, {
            message: 'UploadIdsMustBeUnique',
        })
        .optional(),
})

export type ReplacementClaimItemDto = z.infer<typeof ReplacementClaimItemSchema>

// ============================================
// CREATE REPLACEMENT CLAIM
// ============================================
export const CreateOrderReplacementClaimSchema = z.object({
    OrderId: z.coerce.number().int().positive(),
    type: z.enum([
        ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
        ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT,
    ]),
    items: z.array(ReplacementClaimItemSchema).min(1),
})

export type CreateOrderReplacementClaimDto = z.infer<typeof CreateOrderReplacementClaimSchema>

// ============================================
// LIST REPLACEMENT CLAIMS (GLOBAL)
// ============================================
export const ListOrderReplacementClaimsQuerySchema = listQueryFields.extend({
    type: z.enum([
        ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
        ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT,
    ]).optional(),
    status: z.enum([
        ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED,
        ORDER_REPLACEMENT_CLAIM.STATUS.UNDER_REVIEW,
        ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED,
        ORDER_REPLACEMENT_CLAIM.STATUS.REJECTED,
        ORDER_REPLACEMENT_CLAIM.STATUS.CANCELLED,
    ]).optional(),
    projectName: optionalTrimmedQueryStringField,
    companyName: optionalTrimmedQueryStringField,
    poNumber: optionalTrimmedQueryStringField,
    sortBy: z.enum(['createdAt', 'projectName', 'companyName']).default('createdAt'),
    sortOrder: z.enum(['ASC', 'DESC']).default('DESC'),
})

export type ListOrderReplacementClaimsQueryDto = z.infer<typeof ListOrderReplacementClaimsQuerySchema>

// ============================================
// LIST REPLACEMENT CLAIMS BY ORDER
// ============================================
export const ListOrderReplacementClaimsByOrderQuerySchema = paginationFields.extend({
    type: z.enum([
        ORDER_REPLACEMENT_CLAIM.TYPE.PHYSICAL_REPLACEMENT,
        ORDER_REPLACEMENT_CLAIM.TYPE.CREDIT,
    ]).optional(),
    status: z.enum([
        ORDER_REPLACEMENT_CLAIM.STATUS.SUBMITTED,
        ORDER_REPLACEMENT_CLAIM.STATUS.UNDER_REVIEW,
        ORDER_REPLACEMENT_CLAIM.STATUS.APPROVED,
        ORDER_REPLACEMENT_CLAIM.STATUS.REJECTED,
        ORDER_REPLACEMENT_CLAIM.STATUS.CANCELLED,
    ]).optional(),
    sortBy: z.enum(['createdAt']).default('createdAt'),
    sortOrder: z.enum(['ASC', 'DESC']).default('DESC'),
})

export type ListOrderReplacementClaimsByOrderQueryDto =
    z.infer<typeof ListOrderReplacementClaimsByOrderQuerySchema>

// ============================================
// ORDER PARAM
// ============================================
export const OrderIdParamSchema = z.object({
    orderId: z.coerce.number().int().positive(),
})

export type OrderIdParamDto = z.infer<typeof OrderIdParamSchema>

// ============================================
// APPROVAL
// ============================================
export const ReplacementClaimApprovalSchema = z.object({
    action: z.enum([
        ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.UNDER_REVIEW,
        ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE,
        ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.REJECT,
    ]),
    note: z.string().max(500).optional(),
    items: z.array(
        z.object({
            id: uuidField,
            approvedQty: z.coerce.number().int().min(0),
        })
    ).optional(),
}).superRefine((data: any, ctx: any) => {
    if (
        data.action === ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE
        && (!data.items || data.items.length === 0)
    ) {
        ctx.addIssue({
            code: 'custom',
            message: 'ApprovedQtyItemsRequired',
            path: ['items'],
        })
    }
    if (
        data.action === ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.APPROVE
        && data.items
        && data.items.length > 0
        && !data.items.some((item: any) => item.approvedQty > 0)
    ) {
        ctx.addIssue({
            code: 'custom',
            message: 'ApprovedQtyAllZero',
            path: ['items'],
        })
    }
    if (
        data.action === ORDER_REPLACEMENT_CLAIM.REVIEW_ACTION.REJECT
        && (!data.note || data.note.trim() === '')
    ) {
        ctx.addIssue({
            code: 'custom',
            message: 'RejectionReasonRequired',
            path: ['note'],
        })
    }
    if (data.items && new Set(data.items.map((item: any) => item.id)).size !== data.items.length) {
        ctx.addIssue({
            code: 'custom',
            message: 'ReplacementClaimApprovalItemIdsMustBeUnique',
            path: ['items'],
        })
    }
})

export type ReplacementClaimApprovalDto = z.infer<typeof ReplacementClaimApprovalSchema>
