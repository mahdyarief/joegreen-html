import { ACCOUNT, AccountType } from '../constants/AppConstants'

interface CustomerScopedLike {
    CustomerId?: string | null
}

interface ProjectContextLike {
    activeProjectId?: string | null
    projects?: Array<{ id: string }>
}

/**
 * Determine whether an account is external/customer scoped.
 * Source of truth: CustomerId presence.
 */
export const isExternalAccount = (data: CustomerScopedLike): boolean => !!data.CustomerId

/**
 * Determine whether an account is internal (non-customer scoped).
 */
export const isInternalAccount = (data: CustomerScopedLike): boolean => !isExternalAccount(data)

/**
 * Resolve account audience/type from auth context.
 */
export const resolveAccountType = (data: CustomerScopedLike): AccountType =>
    isExternalAccount(data) ? ACCOUNT.TYPE.EXTERNAL : ACCOUNT.TYPE.INTERNAL

/**
 * Check whether user already selected active project context.
 */
export const hasActiveProjectContext = (data: ProjectContextLike): boolean => !!data.activeProjectId

/**
 * Check whether active project is still within assigned project list.
 */
export const isActiveProjectAssigned = (data: ProjectContextLike): boolean => {
    if (!data.activeProjectId) return false
    const projectIds = (data.projects || []).map((p) => p.id)
    return projectIds.includes(data.activeProjectId)
}

