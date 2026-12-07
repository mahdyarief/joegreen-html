/**
 * LogoutUseCase - Invalidate user session and related caches
 */
import { authHelper } from '../../helpers/AuthHelper'
import { CACHE_ENTITY, CacheManager, tagDetail } from '../../helpers/cache'

export class LogoutUseCase {
    async execute(userId: string): Promise<void> {
        await Promise.all([
            // Invalidate user session from cache
            authHelper.invalidateUserSession(userId),

            // Clear user's permissions/me cache (all query variants)
            CacheManager.invalidateByTags([tagDetail(CACHE_ENTITY.auth, userId)]),
        ])
    }
}

export const logoutUseCase = new LogoutUseCase()
