/**
 * MarkNotificationsReadUseCase - Mark notifications as read
 */
import { validate } from '../../helpers/ZodHelper'
import { MarkNotificationsReadSchema } from '../../schemas/NotificationSchema'
import { buildNotificationScope } from './helpers/NotificationScopeHelper'

interface MarkNotificationsReadParams {
    data: unknown
    userActive: {
        id: string
        RoleId?: string
        CustomerId?: string | null
        activeProjectId?: string
    }
}

/**
 * MarkNotificationsReadUseCase - Mark one or all notifications as read.
 */
export class MarkNotificationsReadUseCase {
    /**
     * Steps:
     * 1) Validate input.
     * 2) Build scope (user + project for customers).
     * 3) Update read status (single or all).
     */
    async execute(params: MarkNotificationsReadParams): Promise<void> {
        const { data, userActive } = params
        // Step 1: Validate input
        const dto = validate(MarkNotificationsReadSchema, data)

        const { Notification } = DB_PRIMARY

        // Step 2: Build scope
        const baseWhere: any = buildNotificationScope(userActive)

        // Step 3: Update read status
        if (dto.id === 'all') {
            await Notification.update(
                { isRead: true },
                { where: { ...baseWhere, isRead: false } }
            )
            return
        }

        await Notification.update(
            { isRead: true },
            { where: { ...baseWhere, id: dto.id } }
        )
    }
}

export const markNotificationsReadUseCase = new MarkNotificationsReadUseCase()
