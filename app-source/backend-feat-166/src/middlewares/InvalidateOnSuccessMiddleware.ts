/**
 * InvalidateOnSuccessMiddleware — Express middleware factory for CUD cache invalidation.
 *
 * Placed AFTER auth/permission middleware, BEFORE asyncHandler.
 * Intercepts res.json and invalidates cache tags only on 2xx responses.
 *
 * @example
 *   // Basic — auto-invalidate entity tags
 *   invalidateOnSuccess(CACHE_ENTITY.role)
 *
 * @example
 *   // With related entity tags (also clears dropdown cache)
 *   invalidateOnSuccess(CACHE_ENTITY.customer, { relatedTags: ['dropdown'] })
 *
 * @example
 *   // With dynamic related keys
 *   invalidateOnSuccess(CACHE_ENTITY.account, {
 *     relatedKeys: (req, _res) => [CACHE_KEYS.auth.profile(req.params.id)],
 *   })
 *
 * @example
 *   // Full usage in router
 *   router.post('/role',
 *     AuthMiddleware,
 *     requirePermission(PERMISSION_CODE.MASTER_DATA.ROLE.CREATE),
 *     invalidateOnSuccess(CACHE_ENTITY.role),
 *     asyncHandler(controller.handleCreate.bind(controller))
 *   )
 *
 * @example
 *   // Complex — related tags + keys
 *   router.patch('/account/:id',
 *     AuthMiddleware,
 *     requirePermission(PERMISSION_CODE.MASTER_DATA.ACCOUNT.UPDATE),
 *     invalidateOnSuccess(CACHE_ENTITY.account, {
 *       relatedTags: ['permission', 'dropdown'],
 *       relatedKeys: (req, _res) => [CACHE_KEYS.auth.profile(req.params.id)],
 *     }),
 *     asyncHandler(controller.handleUpdate.bind(controller))
 *   )
 */

import type { Request, Response, NextFunction, RequestHandler } from 'express'
import CacheManager from '../helpers/cache/CacheManager'
import logger from '../telemetry/logger'

const LOG_CTX = 'Cache.Invalidate'

type TagsResolver = string[] | ((req: Request, res: Response) => string[] | Promise<string[]>)
type KeysResolver = string[] | ((req: Request, res: Response) => string[] | Promise<string[]>)

export interface InvalidateOptions {
    /** Additional entity tags to invalidate (e.g. related entities)
     * @example { relatedTags: ['permission'] }           // also clears permission list cache
     * @example { relatedTags: ['dropdown', 'project'] }  // clears multiple related caches
     */
    relatedTags?: TagsResolver

    /** Specific cache keys to delete (e.g. profile keys)
     * @example { relatedKeys: (req, _res) => [CACHE_KEYS.auth.profile(req.params.id)] }
     * @example { relatedKeys: ['cache:setting:delivery.leadTimeDays'] }
     */
    relatedKeys?: KeysResolver
}

export function invalidateOnSuccess(
    entity: string,
    options: InvalidateOptions = {}
): RequestHandler {
    return (req: Request, res: Response, next: NextFunction): void => {
        // Only invalidate on write operations
        if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
            next()
            return
        }

        // Intercept res.json to run invalidation after controller succeeds
        const originalJson = res.json.bind(res)

        res.json = function invalidateAndRespond(data: any): Response {
            // Only invalidate on success (2xx)
            if (res.statusCode >= 200 && res.statusCode < 300) {
                // Fire & forget — don't block response
                runInvalidation(entity, req, res, options).catch((err) => {
                    logger.warn('Cache invalidation failed', {
                        context: `${LOG_CTX}.Error`,
                        entity,
                        error: (err as Error).message,
                    })
                })
            }

            return originalJson(data)
        }

        next()
    }
}

/**
 * Collect all tags and keys to invalidate, then execute.
 */
async function runInvalidation(
    entity: string,
    req: Request,
    res: Response,
    options: InvalidateOptions
): Promise<void> {
    // 1. Auto tags from entity + route pattern
    const autoTags = CacheManager.buildInvalidationTags(entity, req)

    // 2. Resolve related tags
    let relatedTagNames: string[] = []
    if (options.relatedTags) {
        const resolved = typeof options.relatedTags === 'function'
            ? await options.relatedTags(req, res)
            : options.relatedTags

        // Convert entity names to list tags
        relatedTagNames = resolved.map((t) =>
            t.startsWith('tag:') ? t : `tag:${t}:list`
        )
    }

    // 3. Combine tags and resolve keys
    const allTags = [...autoTags, ...relatedTagNames]

    let keysToDelete: string[] = []
    if (options.relatedKeys) {
        keysToDelete = typeof options.relatedKeys === 'function'
            ? await options.relatedKeys(req, res)
            : options.relatedKeys
    }

    // 4. Execute tag invalidation + key deletion in parallel
    const operations: Promise<void>[] = []

    if (allTags.length > 0) {
        operations.push(CacheManager.invalidateByTags(allTags))
    }

    for (const key of keysToDelete) {
        operations.push(CacheManager.del(key))
    }

    if (operations.length > 0) {
        await Promise.all(operations)
    }

    logger.debug('Cache invalidated on success', {
        context: `${LOG_CTX}.Success`,
        entity,
        method: req.method,
        tags: allTags,
    })
}

export default invalidateOnSuccess
