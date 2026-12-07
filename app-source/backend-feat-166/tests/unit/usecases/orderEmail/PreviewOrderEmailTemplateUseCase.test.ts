import { describe, expect, it } from 'vitest'
import { previewOrderEmailTemplateUseCase } from '../../../../src/usecases/orderEmail/PreviewOrderEmailTemplateUseCase'
import { ORDER_EMAIL_EVENT } from '../../../../src/usecases/orderEmail/types'

describe('PreviewOrderEmailTemplateUseCase', () => {
    it.each([
        [ORDER_EMAIL_EVENT.ORDER_CREATED, 'New Order Created', 'New Order Created', 'Please review and approve or reject the order.', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.ORDER_APPROVED_CREATOR, 'Order Approved', 'Order Approved', 'This is for your information.', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.ORDER_APPROVED_ADMIN, 'Order Approved', 'Order Approved', 'Please login to the system to accept the order and onward processing to place order to factory.', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY, 'Order Approved by Admin', 'Order Approved by Admin', 'If you require any further assistance or order changes, please contact Joe Green directly.', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.ORDER_EDITING_ALLOWED_BY_ADMIN, 'Order Editing Allowed by Admin', 'Order Editing Allowed by Admin', 'Please review and update the order before resubmitting.', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.ORDER_UPDATED, 'Order Updated', 'Order Updated', 'Please review and approve or reject the order.', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_ADMIN, 'Order Updated by Admin', 'Order Updated by Admin', 'Please review the updated order details', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_PROJECT_EDITOR, 'Order Updated by Customer Approver', 'Order Updated by Customer Approver', 'Please review the updated order details', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_CUSTOMER, 'Order Rejected', 'Order Rejected', 'Please review and update the order before resubmitting.', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_ADMIN, 'Order Rejected by Admin', 'Order Rejected by Admin', 'Please review and update the order before resubmitting.', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_UNDER_REVIEW, 'Replacement Claim Under Review', 'Replacement Claim Under Review', 'Our team may conduct additional verification, including site inspection if necessary, to further assess the claim.', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER, 'Replacement Claim Credit Return Reminder', 'Replacement Claim Credit Return Reminder', 'Please proceed with the credit return process.', 'OPEN ORDER'],
        [ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER, 'Physical Replacement Preparation Reminder', 'Physical Replacement Preparation Reminder', 'Please proceed with the necessary preparation and arrangement for the replacement items.', 'OPEN ORDER'],
    ])(
        'should render preview HTML for %s',
        async (eventType, expectedSubject, expectedHeading, expectedMessage, expectedButtonText) => {
            const result = await previewOrderEmailTemplateUseCase.execute({ eventType })

            expect(result.subject).toBe(expectedSubject)
            expect(result.html).toContain(expectedHeading)
            expect(result.html).toContain(expectedMessage)
            expect(result.html).toContain(expectedButtonText)
            expect(result.payload.rows.length).toBeGreaterThanOrEqual(8)
        }
    )
})
