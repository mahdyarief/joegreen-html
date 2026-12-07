/**
 * CreateNotificationsUseCase - Create notifications for multiple recipients
 */
import { normalizeUserIds } from './helpers/NotificationRecipientHelper'

interface CreateNotificationsParams {
    userIds: string[]
    title: string
    message: string
    type: string
    ref: string
    refId: string | number
    projectId?: string | null
}

interface CreateNotificationsResult {
    count: number
}

/**
 * CreateNotificationsUseCase - Bulk create notifications for target users.
 */
export class CreateNotificationsUseCase {
    /**
     * Steps:
     * 1) Normalize recipients.
     * 2) Build payload for each user.
     * 3) Bulk insert records.
     */
    async execute(params: CreateNotificationsParams): Promise<CreateNotificationsResult> {
        const { userIds, title, message, type, ref, refId, projectId } = params
        const { Notification } = DB_PRIMARY

        // Step 1: Normalize recipients
        const recipients = normalizeUserIds(userIds)
        if (recipients.length === 0) {
            return { count: 0 }
        }

        // Step 2: Build payload
        const payload = recipients.map((userId) => ({
            title,
            message,
            UserId: userId,
            ProjectId: projectId ?? null,
            type,
            ref,
            RefId: String(refId),
            isRead: false,
        }))

        // Step 3: Bulk insert
        await Notification.bulkCreate(payload)

        return { count: recipients.length }
    }
}

export const createNotificationsUseCase = new CreateNotificationsUseCase()
