import type { OrderWorkflowEmailData } from '../../helpers/email/templates/order'

export const ORDER_EMAIL_EVENT = {
    ORDER_CREATED: 'ORDER_CREATED',
    ORDER_APPROVED_CREATOR: 'ORDER_APPROVED_CREATOR',
    ORDER_APPROVED_ADMIN: 'ORDER_APPROVED_ADMIN',
    ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY: 'ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY',
    ORDER_EDITING_ALLOWED_BY_ADMIN: 'ORDER_EDITING_ALLOWED_BY_ADMIN',
    ORDER_UPDATED: 'ORDER_UPDATED',
    ORDER_UPDATED_BY_ADMIN: 'ORDER_UPDATED_BY_ADMIN',
    ORDER_UPDATED_BY_PROJECT_EDITOR: 'ORDER_UPDATED_BY_PROJECT_EDITOR',
    ORDER_REJECTED_BY_CUSTOMER: 'ORDER_REJECTED_BY_CUSTOMER',
    ORDER_REJECTED_BY_ADMIN: 'ORDER_REJECTED_BY_ADMIN',
    REPLACEMENT_CLAIM_UNDER_REVIEW: 'REPLACEMENT_CLAIM_UNDER_REVIEW',
    REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER: 'REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER',
    REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER: 'REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER',
} as const

export type OrderEmailEventType =
    typeof ORDER_EMAIL_EVENT[keyof typeof ORDER_EMAIL_EVENT]

export type OrderEmailRecipient = {
    id: string
    email: string
    fullName: string
}

export type OrderEmailContext = {
    orderId: number
    orderCode: string
    projectId: string
    customerPo: string | null
    rejectNote: string | null
    companyName: string
    projectName: string
    projectCode: string
    orderDate: string
    truckCapacity: string
    totalWeight: string
    deliveryDatePlan: string
    customerCreatorId: string
    customerCreatorName: string
    customerCreatorEmail: string | null
}

export type OrderEmailTemplateKey =
    | 'orderCreatedCustomerApprover'
    | 'orderApprovedCreator'
    | 'orderApprovedAdmin'
    | 'orderApprovedByAdminCustomerCopy'
    | 'orderEditingAllowedByAdmin'
    | 'orderUpdated'
    | 'orderUpdatedByAdmin'
    | 'orderUpdatedByProjectEditor'
    | 'orderRejectedByCustomer'
    | 'orderRejectedByAdmin'
    | 'replacementClaimUnderReview'
    | 'replacementClaimCreditReturnReminder'
    | 'replacementClaimPhysicalReplacementReminder'

export type OrderEmailSendResult = {
    eventType: OrderEmailEventType
    orderId: number
    recipientCount: number
    templateKey: OrderEmailTemplateKey
    skipped: boolean
}

export type OrderEmailPreviewResult = {
    eventType: OrderEmailEventType
    templateKey: OrderEmailTemplateKey
    subject: string
    html: string
    payload: OrderWorkflowEmailData
}
