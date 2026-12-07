import type { OrderWorkflowEmailData } from '../../../helpers/email/templates/order'
import {
    ORDER_EMAIL_EVENT,
    OrderEmailEventType,
    OrderEmailTemplateKey,
} from '../types'

type OrderEmailCopyConfig = Pick<
    OrderWorkflowEmailData,
    'titleTag' | 'preheader' | 'badgeText' | 'heading' | 'subtitle' | 'mainMessage' | 'buttonText'
>

type ResolvedOrderEmailTemplate = {
    templateKey: OrderEmailTemplateKey
    copy: OrderEmailCopyConfig
}

const OPEN_ORDER_BUTTON_TEXT = 'OPEN ORDER'

/**
 * Maps order email event types into template keys and copy blocks.
 *
 * Keeps all event-specific wording centralized so the sending use case
 * stays orchestration-only.
 */
export class OrderEmailTemplateResolver {
    /**
     * Resolve template metadata for a given order email event.
     *
     * @param eventType Order email event identifier.
     * @returns Template key and text/copy config for the event.
     */
    resolve(eventType: OrderEmailEventType): ResolvedOrderEmailTemplate {
        switch (eventType) {
            case ORDER_EMAIL_EVENT.ORDER_CREATED:
                return {
                    templateKey: 'orderCreatedCustomerApprover',
                    copy: {
                        titleTag: 'New Order Created',
                        preheader: 'A new order has been created and is awaiting approval.',
                        badgeText: 'New Order Created',
                        heading: 'New Order Created',
                        subtitle: 'A new order has been created and is awaiting approval.',
                        mainMessage: 'Please review and approve or reject the order.',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.ORDER_APPROVED_CREATOR:
                return {
                    templateKey: 'orderApprovedCreator',
                    copy: {
                        titleTag: 'Order Approved',
                        preheader: 'The order has been approved by the customer approver and is now pending admin confirmation.',
                        badgeText: 'Order Approved',
                        heading: 'Order Approved',
                        subtitle: 'The order has been approved by the customer approver and is now pending admin confirmation.',
                        mainMessage: 'This is for your information.',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.ORDER_APPROVED_ADMIN:
                return {
                    templateKey: 'orderApprovedAdmin',
                    copy: {
                        titleTag: 'Order Approved',
                        preheader: 'A new order has been created and approved by the customer. It is now ready for your review and acceptance.',
                        badgeText: 'Order Approved',
                        heading: 'Order Approved',
                        subtitle: 'A new order has been created and approved by the customer. It is now ready for your review and acceptance.',
                        mainMessage: 'Please login to the system to accept the order and onward processing to place order to factory.',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.ORDER_APPROVED_BY_ADMIN_CUSTOMER_COPY:
                return {
                    templateKey: 'orderApprovedByAdminCustomerCopy',
                    copy: {
                        titleTag: 'Order Approved by Admin',
                        preheader: 'Your order has been reviewed and approved by the admin. It is now being processed for the next stage.',
                        badgeText: 'Order Approved by Admin',
                        heading: 'Order Approved by Admin',
                        subtitle: 'Your order has been reviewed and approved by the admin. It is now being processed for the next stage.',
                        mainMessage: 'If you require any further assistance or order changes, please contact Joe Green directly.',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.ORDER_EDITING_ALLOWED_BY_ADMIN:
                return {
                    templateKey: 'orderEditingAllowedByAdmin',
                    copy: {
                        titleTag: 'Order Editing Allowed by Admin',
                        preheader: 'The admin has allowed this order to be edited after confirmation.',
                        badgeText: 'Order Editing Allowed by Admin',
                        heading: 'Order Editing Allowed by Admin',
                        subtitle: 'The admin has allowed this order to be edited after confirmation.',
                        mainMessage: 'Please review and update the order before resubmitting.',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.ORDER_UPDATED:
                return {
                    templateKey: 'orderUpdated',
                    copy: {
                        titleTag: 'Order Updated',
                        preheader: 'The order has been updated and is awaiting approval.',
                        badgeText: 'Order Updated',
                        heading: 'Order Updated',
                        subtitle: 'The order has been updated and is awaiting approval.',
                        mainMessage: 'Please review and approve or reject the order.',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_ADMIN:
                return {
                    templateKey: 'orderUpdatedByAdmin',
                    copy: {
                        titleTag: 'Order Updated by Admin',
                        preheader: 'The order has been updated by the admin. Please review the latest changes.',
                        badgeText: 'Order Updated by Admin',
                        heading: 'Order Updated by Admin',
                        subtitle: 'The order has been updated by the admin. Please review the latest changes.',
                        mainMessage: 'Please review the updated order details',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.ORDER_UPDATED_BY_PROJECT_EDITOR:
                return {
                    templateKey: 'orderUpdatedByProjectEditor',
                    copy: {
                        titleTag: 'Order Updated by Customer Approver',
                        preheader: 'The order has been updated by the customer approver. Please review the latest changes.',
                        badgeText: 'Order Updated by Customer Approver',
                        heading: 'Order Updated by Customer Approver',
                        subtitle: 'The order has been updated by the customer approver. Please review the latest changes.',
                        mainMessage: 'Please review the updated order details',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_CUSTOMER:
                return {
                    templateKey: 'orderRejectedByCustomer',
                    copy: {
                        titleTag: 'Order Rejected',
                        preheader: 'The order has been rejected by the customer approver.',
                        badgeText: 'Order Rejected',
                        heading: 'Order Rejected',
                        subtitle: 'The order has been rejected by the customer approver.',
                        mainMessage: 'Please review and update the order before resubmitting.',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.ORDER_REJECTED_BY_ADMIN:
                return {
                    templateKey: 'orderRejectedByAdmin',
                    copy: {
                        titleTag: 'Order Rejected by Admin',
                        preheader: 'The order has been reviewed and rejected by the admin.',
                        badgeText: 'Order Rejected by Admin',
                        heading: 'Order Rejected by Admin',
                        subtitle: 'The order has been reviewed and rejected by the admin.',
                        mainMessage: 'Please review and update the order before resubmitting.',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_UNDER_REVIEW:
                return {
                    templateKey: 'replacementClaimUnderReview',
                    copy: {
                        titleTag: 'Replacement Claim Under Review',
                        preheader: 'Your replacement claim is currently under review by the Joe Green team.',
                        badgeText: 'Replacement Claim Under Review',
                        heading: 'Replacement Claim Under Review',
                        subtitle: 'Your replacement claim is currently under review by the Joe Green team. Further verification may be required before the claim can be approved or rejected.',
                        mainMessage: 'Our team may conduct additional verification, including site inspection if necessary, to further assess the claim.',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_CREDIT_RETURN_REMINDER:
                return {
                    templateKey: 'replacementClaimCreditReturnReminder',
                    copy: {
                        titleTag: 'Replacement Claim Credit Return Reminder',
                        preheader: 'A replacement claim using credit return has been approved.',
                        badgeText: 'Replacement Claim Credit Return Reminder',
                        heading: 'Replacement Claim Credit Return Reminder',
                        subtitle: 'A replacement claim using credit return, as stated below, has been approved.',
                        mainMessage: 'Please proceed with the credit return process.',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            case ORDER_EMAIL_EVENT.REPLACEMENT_CLAIM_PHYSICAL_REPLACEMENT_REMINDER:
                return {
                    templateKey: 'replacementClaimPhysicalReplacementReminder',
                    copy: {
                        titleTag: 'Physical Replacement Preparation Reminder',
                        preheader: 'A replacement claim using physical replacement has been approved.',
                        badgeText: 'Physical Replacement Preparation Reminder',
                        heading: 'Physical Replacement Preparation Reminder',
                        subtitle: 'A replacement claim using physical replacement, as stated below, has been approved.',
                        mainMessage: 'Please proceed with the necessary preparation and arrangement for the replacement items.',
                        buttonText: OPEN_ORDER_BUTTON_TEXT,
                    },
                }
            default:
                // Exhaustive guard for future event additions.
                const exhaustiveCheck: never = eventType
                throw new Error(`Unsupported order email event type: ${exhaustiveCheck}`)
        }
    }
}

export const orderEmailTemplateResolver = new OrderEmailTemplateResolver()
