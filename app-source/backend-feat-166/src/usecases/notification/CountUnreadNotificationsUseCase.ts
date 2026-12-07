/**
 * CountUnreadNotificationsUseCase - Count unread notifications for current user
 */
import { buildNotificationScope } from './helpers/NotificationScopeHelper'

interface CountUnreadNotificationsParams {
    userActive: {
        id: string
        RoleId?: string
        CustomerId?: string | null
        activeProjectId?: string
    }
}

interface CountUnreadNotificationsResult {
    count: number
}

/**
 * CountUnreadNotificationsUseCase - Count unread notifications for current user.
 */
export class CountUnreadNotificationsUseCase {
    /**
     * Steps:
     * 1) Build scope (user + project for customers).
     * 2) Count unread notifications.
     */
    async execute(params: CountUnreadNotificationsParams): Promise<CountUnreadNotificationsResult> {
        const { userActive } = params
        const { Notification } = DB_PRIMARY

        // Step 1: Build scope
        const where: any = {
            ...buildNotificationScope(userActive),
            isRead: false,
        }

        // Step 2: Count
        const count = await Notification.count({ where })

        return { count }
    }
}

export const countUnreadNotificationsUseCase = new CountUnreadNotificationsUseCase()
