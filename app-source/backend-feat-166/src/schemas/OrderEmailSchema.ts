import { z } from '../helpers/ZodHelper'

/**
 * Shared order email event enum used by internal orderEmail module and
 * non-production preview endpoints.
 */
export const OrderEmailEventEnum = z.enum([
    'ORDER_CREATED',
    'ORDER_APPROVED_CREATOR',
    'ORDER_APPROVED_ADMIN',
    'ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY',
    'ORDER_EDITING_ALLOWED_BY_ADMIN',
    'ORDER_UPDATED',
    'ORDER_UPDATED_BY_ADMIN',
    'ORDER_UPDATED_BY_PROJECT_EDITOR',
    'ORDER_REJECTED_BY_CUSTOMER',
    'ORDER_REJECTED_BY_ADMIN',
    'REPLACEMENT_CLAIM_UNDER_REVIEW',
    'REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER',
    'REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER',
])

/**
 * Internal order email send schema.
 * Used by the orchestration use case before resolving recipients and payloads.
 */
export const SendOrderEmailEventSchema = z.object({
    eventType: OrderEmailEventEnum,
    orderId: z.coerce.number().int().positive(),
    actorAccountId: z.string().min(1).optional(),
    orderChangeLogId: z.coerce.number().int().positive().optional(),
    replacementClaimId: z.string().uuid().optional(),
}).superRefine((data, ctx) => {
    if (
        (
            data.eventType === 'REPLACEMENT_CLAIM_UNDER_REVIEW'
            || data.eventType === 'REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER'
            || data.eventType === 'REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER'
        )
        && !data.replacementClaimId
    ) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['replacementClaimId'],
            message: 'replacementClaimId is required for replacement claim email events',
        })
    }

    if (
        (
            data.eventType === 'ORDER_UPDATED_BY_ADMIN'
            || data.eventType === 'ORDER_UPDATED_BY_PROJECT_EDITOR'
        )
        && !data.orderChangeLogId
    ) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['orderChangeLogId'],
            message: 'orderChangeLogId is required for order edit email events',
        })
    }
})

export type SendOrderEmailEventDto = z.infer<typeof SendOrderEmailEventSchema>

/**
 * Preview schema for rendering order email HTML with dummy payload data.
 * Reused by both preview use case and email test controller.
 */
export const PreviewOrderEmailTemplateSchema = z.object({
    eventType: OrderEmailEventEnum,
})

export type PreviewOrderEmailTemplateDto = z.infer<typeof PreviewOrderEmailTemplateSchema>
