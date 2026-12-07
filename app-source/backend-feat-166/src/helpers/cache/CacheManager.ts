/**
 * CacheManager — Core cache engine with tag-based invalidation.
 *
 * Uses AppRedis so application cache keys stay inside the deployment namespace.
 * All public methods are SAFE: they catch errors internally and log them
 * so that a Redis failure never crashes the request (graceful degradation).
 */

import { createHash } from 'node:crypto'
import type { Request, Response } from 'express'
import logger from '../../telemetry/logger'
import config from '../../config/AllConfig'
import { REDIS_KEY_FAMILY, tagList, tagDetail, tagAll } from './CacheKeyRegistry'
import appRedis from '../redis/AppRedis'

const LOG_CTX = 'Cache.Manager'

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

const CacheManager = {
    // -----------------------------------------------------------------------
    // Basic operations
    // -----------------------------------------------------------------------

    /**
     * Retrieve a cached value by key.
     * Returns `null` on miss or failure.
     *
     * @param key - Cache key to look up
     * @example await CacheManager.get<RoleResult>('cache:GET:/v1/role?page=1')
     */
    async get<T = unknown>(key: string): Promise<T | null> {
        try {
            const raw = await appRedis.get(key)
            if (!raw) return null
            return JSON.parse(raw) as T
        } catch (err) {
            logger.warn('Cache GET failed', { context: `${LOG_CTX}.Get`, key, error: (err as Error).message })
            return null
        }
    },

    /**
     * Store a value under `key` with a TTL (seconds).
     * Optionally register the key under one or more tag SETs for bulk invalidation.
     *
     * @param key   - Cache key
     * @param value - Data to cache (will be JSON.stringify'd)
     * @param ttl   - Time to live in seconds
     * @param tags  - Tag SETs to register this key under (for invalidateByTags)
     * @example await CacheManager.set('cache:GET:/v1/role', data, 300, ['tag:role:list'])
     */
    async set(key: string, value: unknown, ttl: number, tags?: string[]): Promise<void> {
        try {
            const serialized = JSON.stringify(value)

            // Use a namespaced pipeline so cache data and tag SETs update together.
            if (tags && tags.length > 0) {
                const pipeline = appRedis.pipeline()
                pipeline.set(key, serialized, 'EX', ttl)

                for (const tag of tags) {
                    // Store logical cache keys as members; appRedis namespaces
                    // keys again when they are deleted during invalidation.
                    pipeline.sadd(tag, key)
                    // Tag SET TTL = 2x data TTL (safety margin).
                    pipeline.expire(tag, ttl * 2)
                }

                await pipeline.exec()
            } else {
                await appRedis.set(key, serialized, 'EX', ttl)
            }
        } catch (err) {
            logger.warn('Cache SET failed', { context: `${LOG_CTX}.Set`, key, error: (err as Error).message })
        }
    },

    /**
     * Delete a single cache key.
     *
     * @param key - Cache key to delete
     * @example await CacheManager.del('cache:setting:delivery.leadTimeDays')
     */
    async del(key: string): Promise<void> {
        try {
            await appRedis.del(key)
        } catch (err) {
            logger.warn('Cache DEL failed', { context: `${LOG_CTX}.Del`, key, error: (err as Error).message })
        }
    },

    // -----------------------------------------------------------------------
    // Tag-based invalidation
    // -----------------------------------------------------------------------

    /**
     * Delete **all** cache keys registered under the given tags,
     * then delete the tag SETs themselves.
     *
     * Uses a pipeline for efficiency: one round-trip to fetch members,
     * one round-trip to delete everything.
     *
     * @param tags - Array of tag SET names to invalidate
     * @example await CacheManager.invalidateByTags(['tag:role:list', 'tag:role:detail:uuid-123'])
     */
    async invalidateByTags(tags: string[]): Promise<void> {
        if (tags.length === 0) return

        try {
            // Step 1: collect all cache keys from every tag SET
            const pipeline = appRedis.pipeline()
            for (const tag of tags) {
                pipeline.smembers(tag)
            }

            const results = await pipeline.exec()
            if (!results) return

            const keysToDelete = new Set<string>()

            for (const [err, members] of results) {
                if (err) continue
                if (Array.isArray(members)) {
                    for (const key of members) {
                        keysToDelete.add(key as string)
                    }
                }
            }

            // Also delete the tag SETs themselves
            for (const tag of tags) {
                keysToDelete.add(tag)
            }

            if (keysToDelete.size === 0) return

            // Step 2: batch delete all collected keys + tag SETs
            const delPipeline = appRedis.pipeline()
            for (const key of keysToDelete) {
                delPipeline.del(key)
            }
            await delPipeline.exec()

            logger.debug('Cache invalidated', {
                context: `${LOG_CTX}.InvalidateByTags`,
                tags,
                deletedKeys: keysToDelete.size,
            })
        } catch (err) {
            logger.warn('Cache invalidation failed', {
                context: `${LOG_CTX}.InvalidateByTags`,
                tags,
                error: (err as Error).message,
            })
        }
    },

    // -----------------------------------------------------------------------
    // Key & tag generators  (used by middleware)
    // -----------------------------------------------------------------------

    /**
     * Build a deterministic cache key from an Express request.
     *
     * Path stays readable, query params are sorted and hashed (MD5-8) for
     * compact keys and order-independent matching.
     *
     * Format:
     * - No query:  `cache:GET:/v1/role`
     * - With query: `cache:GET:/v1/role:a1b2c3d4`
     * - Per-user:   `cache:GET:u:{userId}:/v1/role:a1b2c3d4`
     *
     * @param req     - Express request object
     * @param perUser - Include userId in key (default: false)
     * @param res     - Express response object (required when perUser=true)
     * @returns Deterministic cache key string
     *
     * @example buildCacheKey(req)              // cache:GET:/v1/role
     * @example buildCacheKey(req)              // cache:GET:/v1/role:3f2a8b1c
     * @example buildCacheKey(req, true, res)   // cache:GET:u:user-1:/v1/role:3f2a8b1c
     */
    buildCacheKey(req: Request, perUser = false, res?: Response): string {
        const method = req.method
        const pathname = req.path // e.g. /v1/role

        // Sort query params for deterministic key
        const url = new URL(req.originalUrl, 'http://localhost')
        url.searchParams.sort()
        const sortedQuery = url.searchParams.toString()

        // Hash query params or keep readable based on config
        const queryPart = sortedQuery
            ? config.env.CACHE_HASH_QUERY
                ? `:${createHash('md5').update(sortedQuery).digest('hex').slice(0, 8)}`
                : `?${sortedQuery}`
            : ''

        if (perUser) {
            const userId = res?.locals?.userActive?.id ?? 'anon'
            return `${REDIS_KEY_FAMILY.cache}:${method}:u:${userId}:${pathname}${queryPart}`
        }

        return `${REDIS_KEY_FAMILY.cache}:${method}:${pathname}${queryPart}`
    },

    /**
     * Build tags for caching a GET response (separated strategy).
     *
     * - List request (no params) → `tag:{entity}:list`
     * - Detail request (has params) → `tag:{entity}:detail:{paramValue}`
     * - If `includeAllTag` is true → also includes `tag:{entity}:all`
     *
     * @param entity - Entity name from CACHE_ENTITY (e.g. 'role', 'account')
     * @param req    - Express request (reads req.params to decide list vs detail)
     * @param includeAllTag - If true, includes `tag:{entity}:all` for cross-entity invalidation (default: false)
     * @returns Array of tag strings
     *
     * @example buildTags('role', req)             // no params → ['tag:role:list']
     * @example buildTags('role', req)             // params {id:'uuid-123'} → ['tag:role:detail:uuid-123']
     * @example buildTags('role', req, true)       // no params → ['tag:role:list', 'tag:role:all']
     * @example buildTags('role', req, true)       // params {id:'uuid-123'} → ['tag:role:detail:uuid-123', 'tag:role:all']
     */
    buildTags(entity: string, req: Request, includeAllTag = false): string[] {
        const paramValues = Object.values(req.params || {}).filter(Boolean)
        const tags: string[] = []

        if (paramValues.length > 0) {
            // Detail request → detail tags
            tags.push(...paramValues.map((value) => tagDetail(entity, value)))
        } else {
            // List request → list tag
            tags.push(tagList(entity))
        }

        if (includeAllTag) {
            tags.push(tagAll(entity))
        }

        return tags
    },

    /**
     * Build tags to invalidate on CUD operations.
     *
     * Always includes list tag (list view changes on any CUD).
     * If path params exist, also includes detail tag for that specific resource.
     *
     * @param entity - Entity name from CACHE_ENTITY (e.g. 'role', 'account')
     * @param req    - Express request (reads req.params for detail tags)
     * @returns Array of tag strings → always includes list, optionally detail
     *
     * @example buildInvalidationTags('role', req) // no params → ['tag:role:list']
     * @example buildInvalidationTags('role', req) // params {id:'uuid-123'} → ['tag:role:list', 'tag:role:detail:uuid-123']
     */
    buildInvalidationTags(entity: string, req: Request): string[] {
        const tags: string[] = [tagList(entity)]

        const paramValues = Object.values(req.params || {})
        for (const value of paramValues) {
            if (value) {
                tags.push(tagDetail(entity, value))
            }
        }

        return tags
    },
}

export default CacheManager
