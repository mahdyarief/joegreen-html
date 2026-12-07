/**
 * CacheResponseMiddleware — Express middleware factory for GET response caching.
 *
 * Placed AFTER auth/permission middleware, BEFORE asyncHandler.
 * On cache HIT the handler is never called — cached JSON is returned directly.
 * On cache MISS the handler executes normally and the response is stored.
 *
 * @example
 *   // Basic — cache with default TTL (60s), auto-skip search queries
 *   cacheResponse(CACHE_ENTITY.role)
 *
 * @example
 *   // Custom TTL + limit cached pages
 *   cacheResponse(CACHE_ENTITY.customer, { ttl: CACHE_TTL.MEDIUM, maxCachedPage: 5 })
 *
 * @example
 *   // Per-user cache (e.g. profile, dashboard)
 *   cacheResponse(CACHE_ENTITY.account, { ttl: CACHE_TTL.LONG, perUser: true })
 *
 * @example
 *   // Force cache search results (default: skipped)
 *   cacheResponse(CACHE_ENTITY.dropdown, { skipOnSearch: false })
 *
 * @example
 *   // Custom bypass condition
 *   cacheResponse(CACHE_ENTITY.order, { bypass: (req, _res) => req.query.realtime === '1' })
 *
 * @example
 *   // Full usage in router
 *   router.get('/role',
 *     AuthMiddleware,
 *     requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.READ),
 *     cacheResponse(CACHE_ENTITY.role, { ttl: CACHE_TTL.MEDIUM }),
 *     asyncHandler(controller.handleReadAll.bind(controller))
 *   )
 */

import type { Request, Response, NextFunction, RequestHandler } from 'express'
import CacheManager from '../helpers/cache/CacheManager'
import { CACHE_TTL } from '../helpers/cache/CacheKeyRegistry'
import logger from '../telemetry/logger'

const LOG_CTX = 'Cache.Response'

export interface CacheResponseOptions {
    /** Time to live in seconds (default: CACHE_TTL.SHORT = 60s)
     * @example { ttl: CACHE_TTL.MEDIUM }  // 5 min
     * @example { ttl: CACHE_TTL.LONG }    // 15 min
     */
    ttl?: number

    /** Include userId in cache key — each user gets its own cache (default: false)
     * @example { perUser: true }  // cache:GET:u:uuid-123:/v1/profile
     */
    perUser?: boolean

    /** Skip caching for pages beyond this number (default: unlimited)
     * @example { maxCachedPage: 5 }  // page 1-5 cached, page 6+ always fresh
     */
    maxCachedPage?: number

    /** Conditional bypass — return true to skip cache entirely
     * @example { bypass: (req, _res) => req.query.realtime === '1' }
     */
    bypass?: (req: Request, res: Response) => boolean

    /**
     * Auto-skip caching when `?search=` or `?q=` query params are present.
     * Free-text searches produce infinite key combinations with low hit rate.
     * (default: true)
     * @example { skipOnSearch: false }  // force cache even with search param
     */
    skipOnSearch?: boolean

    /** Extra tags — static array or dynamic resolver
     * @example { tags: ['tag:dropdown:list'] }
     * @example { tags: (req, res) => [tagDetail('role', res.locals.userActive?.RoleId)] }
     */
    tags?: string[] | ((req: Request, res: Response) => string[])

    /** Include `tag:{entity}:all` for cross-entity invalidation (default: false)
     * @example { includeAllTag: true }  // enables relatedTags to clear all cache for this entity
     */
    includeAllTag?: boolean
}

export function cacheResponse(
    entity: string,
    options: CacheResponseOptions = {}
): RequestHandler {
    const {
        ttl = CACHE_TTL.SHORT,
        perUser = false,
        maxCachedPage,
        bypass,
        skipOnSearch = true,
        tags: extraTags,
        includeAllTag = false,
    } = options

    return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        // Only cache GET requests
        if (req.method !== 'GET') {
            next()
            return
        }

        // Check bypass condition
        if (bypass && bypass(req, res)) {
            next()
            return
        }

        // Auto-skip free-text search queries (infinite combinations, low hit rate)
        if (skipOnSearch && (req.query.search || req.query.q)) {
            logger.info('Cache skipped', { context: `${LOG_CTX}.Skip`, key: req.url })
            next()
            return
        }

        // Check maxCachedPage
        if (maxCachedPage) {
            const page = parseInt(req.query.page as string, 10)
            if (!isNaN(page) && page > maxCachedPage) {
                next()
                return
            }
        }

        try {
            // Build cache key
            const cacheKey = CacheManager.buildCacheKey(req, perUser, res)

            // Check cache
            const cached = await CacheManager.get(cacheKey)
            if (cached !== null) {
                logger.debug('Cache HIT', { context: `${LOG_CTX}.Hit`, key: cacheKey })
                res.json(cached)
                return
            }

            // Cache MISS — intercept res.json to capture and store response
            const originalJson = res.json.bind(res)

            res.json = function cacheAndRespond(data: any): Response {
                // Only cache successful responses
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    const resolvedExtra = typeof extraTags === 'function'
                        ? extraTags(req, res)
                        : (extraTags || [])

                    const tags = [
                        ...CacheManager.buildTags(entity, req, includeAllTag),
                        ...resolvedExtra,
                    ]

                    // Fire & forget — don't block response
                    CacheManager.set(cacheKey, data, ttl, tags).catch((err) => {
                        logger.warn('Cache SET failed after miss', {
                            context: `${LOG_CTX}.SetError`,
                            key: cacheKey,
                            error: (err as Error).message,
                        })
                    })
                }

                return originalJson(data)
            }

            next()
        } catch (err) {
            // Cache failure should never block the request
            logger.warn('Cache middleware error, bypassing cache', {
                context: `${LOG_CTX}.Error`,
                error: (err as Error).message,
            })
            next()
        }
    }
}

export default cacheResponse
