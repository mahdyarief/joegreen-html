import { describe, expect, it } from 'vitest'
import { orderEmailTemplateResolver } from '../../../../src/usecases/orderEmail/helpers/OrderEmailTemplateResolver'
import { ORDER_EMAIL_EVENT } from '../../../../src/usecases/orderEmail/types'

describe('OrderEmailTemplateResolver', () => {
    it.each([
        [
            ORDER_EMAIL_EVENT.ORDER_CREATED,
            'orderCreatedCustomerApprover',
            'New Order Created',
            'Please review and approve or reject the order.',
        ],
        [
            ORDER_EMAIL_EVENT.ORDER_APPROVED_CREATOR,
            'orderApprovedCreator',
            'Order Approved',
            'This is for your information.',
        ],
        [
            ORDER_EMAIL_EVENT.ORDER_APPROVED_ADMIN,
            'orderApprovedAdmin',
            'Order Approved',
            'Please login to the system to accept the order and onward processing to place order to factory.',
        ],
        [
            ORDER_EMAIL_EVENT.ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY,
            'orderApprovedByAdminCustomerCopy',
            'Order Approved by Admin',
            'If you require any further assistance or order changes, please contact Joe Green directly.',
        ],
        [
            ORDER_EMAIL_EVENT.ORDER_EDITING_ALLOWED_BY_ADMIN,
            'orderEditingAllowedByAdmin',
            'Order Editing Allowed by Admin',
            'Please review and update the order before resubmitting.',
        ],
        [
            ORDER_EMAIL_EVENT.ORDER_UPDATED,
            'orderUpdated',
            'Order Updated',
            'Please review and approve or reject the order.',
        ],
        [
            ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_ADMIN,
            'orderUpdatedByAdmin',
            'Order Updated by Admin',
            'Please review the updated order details',
        ],
        [
            ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_PROJECT_EDITOR,
            'orderUpdatedByProjectEditor',
            'Order Updated by Customer Approver',
            'Please review the updated order details',
        ],
        [
            ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_CUSTOMER,
            'orderRejectedByCustomer',
            'Order Rejected',
            'Please review and update the order before resubmitting.',
        ],
        [
            ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_ADMIN,
            'orderRejectedByAdmin',
            'Order Rejected by Admin',
            'Please review and update the order before resubmitting.',
        ],
        [
            ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_UNDER_REVIEW,
            'replacementClaimUnderReview',
            'Replacement Claim Under Review',
            'Our team may conduct additional verification, including site inspection if necessary, to further assess the claim.',
        ],
        [
            ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER,
            'replacementClaimCreditReturnReminder',
            'Replacement Claim Credit Return Reminder',
            'Please proceed with the credit return process.',
        ],
        [
            ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER,
            'replacementClaimPhysicalReplacementReminder',
            'Physical Replacement Preparation Reminder',
            'Please proceed with the necessary preparation and arrangement for the replacement items.',
        ],
    ])(
        'should resolve %s into the correct template and copy',
        (eventType, templateKey, heading, mainMessage) => {
            const result = orderEmailTemplateResolver.resolve(eventType)

            expect(result.templateKey).toBe(templateKey)
            expect(result.copy.heading).toBe(heading)
            expect(result.copy.mainMessage).toBe(mainMessage)
            expect(result.copy.buttonText).toBe('OPEN ORDER')
        }
    )
})
