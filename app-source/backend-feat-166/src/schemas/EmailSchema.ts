import { z } from '../helpers/ZodHelper'
export {
    PreviewOrderEmailTemplateSchema,
    type PreviewOrderEmailTemplateDto,
} from './OrderEmailSchema'

/**
 * Send Test Email Schema
 * Used for manual email testing endpoint (non-production).
 */
export const SendTestEmailSchema = z.object({
    to: z.union([z.email(), z.array(z.email()).min(1)]),
    subject: z.string().min(1).max(255).optional(),
    text: z.string().optional(),
    html: z.string().optional(),
    templateKey: z.enum([
        'orderCreatedCustomerApprover',
        'orderApprovedCreator',
        'orderApprovedAdmin',
        'orderApprovedByAdminCustomerCopy',
        'orderEditingAllowedByAdmin',
        'orderUpdated',
        'orderUpdatedByAdmin',
        'orderUpdatedByProjectEditor',
        'orderRejectedByCustomer',
        'orderRejectedByAdmin',
        'replacementClaimUnderReview',
        'replacementClaimCreditReturnReminder',
        'replacementClaimPhysicalReplacementReminder',
        'forgotPassword',
    ]).optional(),
    data: z.record(z.string(), z.any()).optional(),
}).refine((value) => {
    if (value.templateKey) return true
    return Boolean(value.text || value.html)
}, {
    message: 'ValidationFailed',
})

export type SendTestEmailDto = z.infer<typeof SendTestEmailSchema>
