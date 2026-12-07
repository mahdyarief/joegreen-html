/**
 * ListNotificationsUseCase - List notifications for current user
 */
import { validate } from '../../helpers/ZodHelper'
import { ListNotificationsQuerySchema } from '../../schemas/NotificationSchema'
import { NotificationModel } from '../../models/NotificationModel'
import { buildNotificationScope } from './helpers/NotificationScopeHelper'

interface ListNotificationsParams {
    query: unknown
    userActive: {
        id: string
        RoleId?: string
        CustomerId?: string | null
        activeProjectId?: string
    }
}

interface ListNotificationsResult {
    count: number
    records: NotificationModel[]
    page: number
    pageSize: number
    pageNum: number
}

/**
 * ListNotificationsUseCase - List notifications for the current user with pagination.
 */
export class ListNotificationsUseCase {
    /**
     * Steps:
     * 1) Validate query params.
     * 2) Build scope (user + project for customers).
     * 3) Query with pagination and sort.
     */
    async execute(params: ListNotificationsParams): Promise<ListNotificationsResult> {
        const { query, userActive } = params
        // Step 1: Validate query params
        const dto = validate(ListNotificationsQuerySchema, query)

        const { Notification } = DB_PRIMARY

        // Step 2: Build scope
        const where: any = buildNotificationScope(userActive)

        if (dto.status) {
            where.isRead = dto.status === 'read'
        }

        // Step 3: Query with pagination
        const pageSize = dto.pageSize
        const offset = (dto.page - 1) * pageSize

        const [records, count] = await Promise.all([
            Notification.findAll({
                where,
                limit: pageSize,
                offset,
                order: [['createdAt', 'DESC']],
            }),
            Notification.count({ where }),
        ])

        const pageNum = Math.ceil(count / pageSize)

        return {
            count,
            records,
            page: dto.page,
            pageSize,
            pageNum,
        }
    }
}

export const listNotificationsUseCase = new ListNotificationsUseCase()
