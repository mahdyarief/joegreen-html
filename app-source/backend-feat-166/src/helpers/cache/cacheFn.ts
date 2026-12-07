/**
 * cacheFn — Cache-aside wrapper for async functions (UseCase level).
 *
 * Wraps any `async (args) => result` function with transparent caching.
 * Unlike cacheResponse (middleware), cacheFn works at the UseCase/service layer
 * and requires explicit cache keys.
 *
 * @example
 *   // Inside a controller or service
 *   const result = await cacheFn(
 *     CACHE_KEYS.auth.profile(userId),
 *     () => getProfileUseCase.execute(userId),
 *     {
 *       ttl: CACHE_TTL.AUTH,
 *       tags: [tagDetail('account', userId)],
 *     }
 *   )
 *
 * @example
 *   // System setting by key (rarely changes)
 *   const setting = await cacheFn(
 *     `cache:setting:${key}`,
 *     () => getSettingByKeyUseCase.execute(key),
 *     { ttl: CACHE_TTL.LONG, tags: [tagList('system-setting')] }
 *   )
 */

import CacheManager from './CacheManager'
import logger from '../../telemetry/logger'

const LOG_CTX = 'Cache.Fn'

export interface CacheFnOptions {
    /** Time to live in seconds
     * @example { ttl: CACHE_TTL.MEDIUM }  // 5 min
     * @example { ttl: CACHE_TTL.LONG }    // 15 min — for rarely-changing data
     */
    ttl: number

    /** Tags for tag-based invalidation
     * @example { tags: [tagDetail('account', userId)] }      // invalidate on account update
     * @example { tags: [tagList('system-setting')] }          // invalidate on any setting change
     */
    tags?: string[]
}

/**
 * Execute `fn` with cache-aside semantics.
 *
 * 1. Check cache by `key` → return on HIT
 * 2. On MISS → execute `fn()`, store result, return
 *
 * Errors from `fn()` are NOT cached and will bubble up normally.
 * Cache failures are silently swallowed (graceful degradation).
 */
export async function cacheFn<T>(
    key: string,
    fn: () => Promise<T>,
    options: CacheFnOptions
): Promise<T> {
    const { ttl, tags } = options

    // 1. Try cache
    try {
        const cached = await CacheManager.get<T>(key)
        if (cached !== null) {
            logger.debug('cacheFn HIT', { context: `${LOG_CTX}.Hit`, key })
            return cached
        }
    } catch (err) {
        // Cache read failed — continue to execute fn
        logger.warn('cacheFn GET failed, executing fn', {
            context: `${LOG_CTX}.GetError`,
            key,
            error: (err as Error).message,
        })
    }

    // 2. Cache MISS — execute function
    const result = await fn()

    // 3. Store result (fire & forget)
    CacheManager.set(key, result, ttl, tags).catch((err) => {
        logger.warn('cacheFn SET failed', {
            context: `${LOG_CTX}.SetError`,
            key,
            error: (err as Error).message,
        })
    })

    return result
}

export default cacheFn
