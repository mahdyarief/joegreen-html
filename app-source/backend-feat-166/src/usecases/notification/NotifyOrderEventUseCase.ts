/**
 * NotifyOrderEventUseCase - Wrapper for order notification flow
 */
import { createNotificationsUseCase } from './CreateNotificationsUseCase'
import {
    resolveActiveUserIdsByPermission,
    resolveActiveProjectUserIdsByPermission,
    resolveCreatorUserId,
} from './helpers/NotificationRecipientHelper'
import {
    buildNotificationTemplate,
    NotificationTemplateType,
    truncateNotificationMessage,
} from './helpers/NotificationTemplateHelper'
import { PERMISSION_CODE } from '../../constants/permissions'

interface NotifyOrderEventParams {
    type: NotificationTemplateType
    orderId: number | string
    orderCode: string
    projectId?: string | null
    creatorUserId?: string
    note?: string
}

interface NotifyOrderEventResult {
    count: number
}

const MAX_NOTIFICATION_MESSAGE_LENGTH = 400

/**
 * NotifyOrderEventUseCase - Resolve recipients, build template, and create notifications for order events.
 */
export class NotifyOrderEventUseCase {
    /**
     * Steps:
     * 1) Resolve recipients based on event type.
     * 2) Build localized title/message.
     * 3) Create notifications (bulk).
     */
    async execute(params: NotifyOrderEventParams): Promise<NotifyOrderEventResult> {
        const { type, orderId, orderCode, projectId, creatorUserId, note } = params

        // Step 1: Resolve recipients
        let userIds: string[] = []

        switch (type) {
            case 'ORDER_CREATED':
            case 'ORDER_REVISION_SUBMITTED':
                if (projectId) {
                    userIds = await resolveActiveProjectUserIdsByPermission(
                        projectId,
                        PERMISSION_CODE.ORDER.ORDER.APPROVE_CUSTOMER
                    )
                }
                break
            case 'ORDER_SENT':
                userIds = await resolveActiveUserIdsByPermission(
                    PERMISSION_CODE.ORDER.ORDER.APPROVE_ADMIN
                )
                break
            case 'ORDER_REJECTED_BY_CUSTOMER':
            case 'ORDER_REJECTED_BY_ADMIN':
                userIds = resolveCreatorUserId(creatorUserId || '')
                break
            default:
                userIds = []
        }

        // Step 2: Build template
        const { title, message } = buildNotificationTemplate(type, {
            orderCode,
            note,
        })
        const finalMessage = truncateNotificationMessage(message, MAX_NOTIFICATION_MESSAGE_LENGTH)

        // Step 3: Create notifications
        const result = await createNotificationsUseCase.execute({
            userIds,
            projectId: projectId ?? null,
            type,
            ref: 'order',
            refId: orderId,
            title,
            message: finalMessage,
        })

        return result
    }
}

export const notifyOrderEventUseCase = new NotifyOrderEventUseCase()
