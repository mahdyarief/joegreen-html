import { authTemplates, ForgotPasswordEmailData } from './auth'
import {
    orderTemplates,
    OrderWorkflowEmailData,
} from './order'

// Template definition shared by registry entries.
type EmailTemplateDefinition<T> = {
    subject: (data: T) => string
    templatePath: string
}

/**
 * Central registry for all email templates.
 * Add new templates by extending the data map and registry entries.
 */
export const EmailTemplates = {
    ...authTemplates,
    ...orderTemplates,
} as const

export type EmailTemplateKey = keyof typeof EmailTemplates

// Template key → data mapping (extend as you add new templates).
export type EmailTemplateDataMap = {
    forgotPassword: ForgotPasswordEmailData
    orderCreatedCustomerApprover: OrderWorkflowEmailData
    orderApprovedCreator: OrderWorkflowEmailData
    orderApprovedAdmin: OrderWorkflowEmailData
    orderApprovedByAdminCustomerCopy: OrderWorkflowEmailData
    orderEditingAllowedByAdmin: OrderWorkflowEmailData
    orderUpdated: OrderWorkflowEmailData
    orderUpdatedByAdmin: OrderWorkflowEmailData
    orderUpdatedByProjectEditor: OrderWorkflowEmailData
    orderRejectedByCustomer: OrderWorkflowEmailData
    orderRejectedByAdmin: OrderWorkflowEmailData
    replacementClaimUnderReview: OrderWorkflowEmailData
    replacementClaimCreditReturnReminder: OrderWorkflowEmailData
    replacementClaimPhysicalReplacementReminder: OrderWorkflowEmailData
}

/**
 * Lookup helper to keep template access consistent.
 * Usage:
 *   const template = getEmailTemplate('orderCreatedCustomerApprover')
 */
export const getEmailTemplate = <K extends EmailTemplateKey>(key: K) => {
    return EmailTemplates[key] as EmailTemplateDefinition<EmailTemplateDataMap[K]>
}
