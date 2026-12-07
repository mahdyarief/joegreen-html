import { isExternalAccount } from '../../../helpers/AuthContextHelper'

interface UserActiveScope {
    id: string
    CustomerId?: string | null
    activeProjectId?: string
}

/**
 * Build base where-clause for notification queries.
 *
 * @param userActive - Current user context.
 * @returns Where-clause scoped by UserId and (for customer roles) ProjectId.
 */
export function buildNotificationScope(userActive: UserActiveScope) {
    const where: any = {
        UserId: userActive.id,
    }

    if (isExternalAccount(userActive)) {
        where.ProjectId = userActive.activeProjectId ?? null
    }

    return where
}
