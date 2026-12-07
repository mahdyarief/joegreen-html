export type OrderEmailSummaryRow = {
    label: string
    value: string
}

export type ReplacementClaimEmailItemRow = {
    itemName: string
    productCode: string
    quantity: string
    claimReason: string
    approvedQuantity?: string
}

export type OrderEmailWhatChangedRow = {
    label: string
    before: string
    after: string
}

export type OrderEmailWhatChangedData = {
    orderInformationChanges: OrderEmailWhatChangedRow[]
    panelItemsMessage?: string
    accessoryItemsMessage?: string
}

export type OrderWorkflowEmailData = {
    assetBaseUrl?: string
    titleTag: string
    preheader: string
    badgeText: string
    heading: string
    subtitle: string
    rows: OrderEmailSummaryRow[]
    mainMessage: string
    buttonText: string
    buttonUrl: string
    whatChanged?: OrderEmailWhatChangedData
    replacementClaimItems?: ReplacementClaimEmailItemRow[]
}

// Basic template definition shape for registry.
type EmailTemplateDefinition<T> = {
    subject: (data: T) => string
    templatePath: string
}

/**
 * Templates related to order domain.
 * Usage:
 *   emailService.sendTemplate('orderCreatedCustomerApprover', { to, data })
 */
export const orderTemplates: {
    orderCreatedCustomerApprover: EmailTemplateDefinition<OrderWorkflowEmailData>
    orderApprovedCreator: EmailTemplateDefinition<OrderWorkflowEmailData>
    orderApprovedAdmin: EmailTemplateDefinition<OrderWorkflowEmailData>
    orderApprovedByAdminCustomerCopy: EmailTemplateDefinition<OrderWorkflowEmailData>
    orderEditingAllowedByAdmin: EmailTemplateDefinition<OrderWorkflowEmailData>
    orderUpdated: EmailTemplateDefinition<OrderWorkflowEmailData>
    orderUpdatedByAdmin: EmailTemplateDefinition<OrderWorkflowEmailData>
    orderUpdatedByProjectEditor: EmailTemplateDefinition<OrderWorkflowEmailData>
    orderRejectedByCustomer: EmailTemplateDefinition<OrderWorkflowEmailData>
    orderRejectedByAdmin: EmailTemplateDefinition<OrderWorkflowEmailData>
    replacementClaimUnderReview: EmailTemplateDefinition<OrderWorkflowEmailData>
    replacementClaimCreditReturnReminder: EmailTemplateDefinition<OrderWorkflowEmailData>
    replacementClaimPhysicalReplacementReminder: EmailTemplateDefinition<OrderWorkflowEmailData>
} = {
    orderCreatedCustomerApprover: {
        subject: () => 'New Order Created',
        templatePath: 'views/emails/order/order-created-customer-approver.ejs',
    },
    orderApprovedCreator: {
        subject: () => 'Order Approved',
        templatePath: 'views/emails/order/order-approved-creator.ejs',
    },
    orderApprovedAdmin: {
        subject: () => 'Order Approved',
        templatePath: 'views/emails/order/order-approved-admin.ejs',
    },
    orderApprovedByAdminCustomerCopy: {
        subject: () => 'Order Approved by Admin',
        templatePath: 'views/emails/order/order-approved-by-admin-customer-copy.ejs',
    },
    orderEditingAllowedByAdmin: {
        subject: () => 'Order Editing Allowed by Admin',
        templatePath: 'views/emails/order/order-editing-allowed-by-admin.ejs',
    },
    orderUpdated: {
        subject: () => 'Order Updated',
        templatePath: 'views/emails/order/order-updated.ejs',
    },
    orderUpdatedByAdmin: {
        subject: () => 'Order Updated by Admin',
        templatePath: 'views/emails/order/order-updated-by-admin.ejs',
    },
    orderUpdatedByProjectEditor: {
        subject: () => 'Order Updated by Customer Approver',
        templatePath: 'views/emails/order/order-updated-by-project-editor.ejs',
    },
    orderRejectedByCustomer: {
        subject: () => 'Order Rejected',
        templatePath: 'views/emails/order/order-rejected-by-customer.ejs',
    },
    orderRejectedByAdmin: {
        subject: () => 'Order Rejected by Admin',
        templatePath: 'views/emails/order/order-rejected-by-admin.ejs',
    },
    replacementClaimUnderReview: {
        subject: () => 'Replacement Claim Under Review',
        templatePath: 'views/emails/order/replacement-claim-under-review.ejs',
    },
    replacementClaimCreditReturnReminder: {
        subject: () => 'Replacement Claim Credit Return Reminder',
        templatePath: 'views/emails/order/replacement-claim-credit-return-reminder.ejs',
    },
    replacementClaimPhysicalReplacementReminder: {
        subject: () => 'Physical Replacement Preparation Reminder',
        templatePath: 'views/emails/order/replacement-claim-physical-replacement-reminder.ejs',
    },
}
