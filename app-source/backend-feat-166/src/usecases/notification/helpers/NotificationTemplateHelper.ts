import { langHelper } from '../../../helpers/LangHelper'

export type NotificationTemplateType =
    | 'ORDER_CREATED'
    | 'ORDER_SENT'
    | 'ORDER_REJECTED_BY_CUSTOMER'
    | 'ORDER_REJECTED_BY_ADMIN'
    | 'ORDER_REVISION_SUBMITTED'

interface NotificationTemplateParams {
    orderCode: string
    note?: string
}

const templateMap: Record<NotificationTemplateType, { titleKey: string; messageKey: string }> = {
    ORDER_CREATED: {
        titleKey: 'NotificationOrderCreatedTitle',
        messageKey: 'NotificationOrderCreatedMessage',
    },
    ORDER_SENT: {
        titleKey: 'NotificationOrderSentTitle',
        messageKey: 'NotificationOrderSentMessage',
    },
    ORDER_REJECTED_BY_CUSTOMER: {
        titleKey: 'NotificationOrderRejectedByCustomerTitle',
        messageKey: 'NotificationOrderRejectedByCustomerMessage',
    },
    ORDER_REJECTED_BY_ADMIN: {
        titleKey: 'NotificationOrderRejectedByAdminTitle',
        messageKey: 'NotificationOrderRejectedByAdminMessage',
    },
    ORDER_REVISION_SUBMITTED: {
        titleKey: 'NotificationOrderRevisionSubmittedTitle',
        messageKey: 'NotificationOrderRevisionSubmittedMessage',
    },
}

/**
 * Build localized title/message for a notification type.
 *
 * @param type - Notification template type.
 * @param params - Template params (orderCode, optional note).
 * @returns Localized title and message.
 */
export function buildNotificationTemplate(
    type: NotificationTemplateType,
    params: NotificationTemplateParams
) {
    const template = templateMap[type]
    const title = langHelper.t(template.titleKey)
    let message = langHelper.t(template.messageKey, { orderCode: params.orderCode })

    if (params.note) {
        message = `${message} ${langHelper.t('NotificationRejectionNotePrefix', { note: params.note })}`
    }

    return { title, message }
}

/**
 * Truncate a notification message to fit DB column limits.
 *
 * @param message - Original message.
 * @param maxLength - Maximum allowed length.
 * @returns Truncated message with ellipsis if needed.
 */
export function truncateNotificationMessage(message: string, maxLength: number): string {
    if (message.length <= maxLength) return message
    return `${message.slice(0, maxLength - 3)}...`
}
