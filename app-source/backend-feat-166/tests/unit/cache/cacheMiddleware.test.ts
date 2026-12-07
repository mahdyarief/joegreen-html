/**
 * cacheResponse & invalidateOnSuccess Middleware Unit Tests
 *
 * Mocked Redis — no real connection needed.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Request, Response, NextFunction } from 'express'
import { mockRedisClient, mockRedisManagerFactory } from '../../mocks/MockRedisCache'
import config from '../../../src/config/AllConfig'

// Mock RedisManager before importing middleware
vi.mock('../../../src/helpers/redis/RedisManager', () => mockRedisManagerFactory)

import { cacheResponse } from '../../../src/middlewares/CacheResponseMiddleware'
import { invalidateOnSuccess } from '../../../src/middlewares/InvalidateOnSuccessMiddleware'
import CacheManager from '../../../src/helpers/cache/CacheManager'

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

function createMockReq(overrides: Record<string, any> = {}): Request {
    return {
        method: 'GET',
        path: '/v1/role',
        originalUrl: '/v1/role',
        params: {},
        query: {},
        ...overrides,
    } as unknown as Request
}

function createMockRes(): Response & { _jsonData: any; _statusCode: number } {
    const res: any = {
        statusCode: 200,
        _jsonData: null,
        _statusCode: 200,
        json(data: any) {
            res._jsonData = data
            return res
        },
        status(code: number) {
            res.statusCode = code
            res._statusCode = code
            return res
        },
    }
    return res
}

// ---------------------------------------------------------------------------
// cacheResponse
// ---------------------------------------------------------------------------

describe('cacheResponse', () => {
    beforeEach(() => {
        mockRedisClient._reset()
        config.env.REDIS_KEY_PREFIX = ''
    })

    it('should skip non-GET requests', async () => {
        const middleware = cacheResponse('role')
        const req = createMockReq({ method: 'POST' })
        const res = createMockRes()
        const next = vi.fn()

        await middleware(req, res, next)

        expect(next).toHaveBeenCalled()
    })

    it('should call next() on cache MISS', async () => {
        const middleware = cacheResponse('role')
        const req = createMockReq()
        const res = createMockRes()
        const next = vi.fn()

        await middleware(req, res, next)

        expect(next).toHaveBeenCalled()
    })

    it('should return cached data on cache HIT', async () => {
        const middleware = cacheResponse('role')
        const req = createMockReq()
        const cachedData = { data: [{ id: 1, name: 'Admin' }] }

        // Pre-populate cache
        const cacheKey = CacheManager.buildCacheKey(req)
        await CacheManager.set(cacheKey, cachedData, 60)

        const res = createMockRes()
        const next = vi.fn()

        await middleware(req, res, next)

        expect(res._jsonData).toEqual(cachedData)
        expect(next).not.toHaveBeenCalled() // handler should NOT be called
    })

    it('should cache response on MISS when handler calls res.json', async () => {
        const middleware = cacheResponse('role')
        const req = createMockReq()
        const res = createMockRes()
        const next = vi.fn()

        await middleware(req, res, next)

        // Simulate handler calling res.json
        const responseData = { data: [{ id: 1 }] }
        res.json(responseData)

        // Verify it was cached
        const cacheKey = CacheManager.buildCacheKey(req)
        // Wait a tick for the async cache set
        await new Promise((r) => setTimeout(r, 10))

        const cached = await CacheManager.get(cacheKey)
        expect(cached).toEqual(responseData)
    })

    it('should register tags when caching', async () => {
        const middleware = cacheResponse('role')
        const req = createMockReq()
        const res = createMockRes()
        const next = vi.fn()

        await middleware(req, res, next)

        // Simulate handler response
        res.json({ data: [] })

        await new Promise((r) => setTimeout(r, 10))

        // Verify tag was registered
        const members = await mockRedisClient.smembers('tag:role:list')
        const cacheKey = CacheManager.buildCacheKey(req)
        expect(members).toContain(cacheKey)
    })

    it('should skip cache when bypass returns true', async () => {
        const middleware = cacheResponse('role', {
            bypass: () => true,
        })

        const req = createMockReq()
        const res = createMockRes()
        const next = vi.fn()

        // Pre-populate cache
        const cacheKey = CacheManager.buildCacheKey(req)
        await CacheManager.set(cacheKey, { cached: true }, 60)

        await middleware(req, res, next)

        expect(next).toHaveBeenCalled()
        expect(res._jsonData).toBeNull() // should NOT return cached data
    })

    it('should skip cache for pages beyond maxCachedPage', async () => {
        const middleware = cacheResponse('order', { maxCachedPage: 3 })

        const req = createMockReq({
            originalUrl: '/v1/orders?page=5',
            path: '/v1/orders',
            query: { page: '5' },
        })
        const res = createMockRes()
        const next = vi.fn()

        await middleware(req, res, next)

        expect(next).toHaveBeenCalled()
    })

    it('should cache pages within maxCachedPage', async () => {
        const middleware = cacheResponse('order', { maxCachedPage: 3 })

        const req = createMockReq({
            originalUrl: '/v1/orders?page=2',
            path: '/v1/orders',
            query: { page: '2' },
        })
        const res = createMockRes()
        const next = vi.fn()

        await middleware(req, res, next)

        // Should proceed normally (cache miss, but not skipped)
        expect(next).toHaveBeenCalled()
    })

    it('should not cache non-2xx responses', async () => {
        const middleware = cacheResponse('role')
        const req = createMockReq()
        const res = createMockRes()
        const next = vi.fn()

        await middleware(req, res, next)

        // Simulate error response
        res.statusCode = 404
        res.json({ message: 'Not found' })

        await new Promise((r) => setTimeout(r, 10))

        const cacheKey = CacheManager.buildCacheKey(req)
        const cached = await CacheManager.get(cacheKey)
        expect(cached).toBeNull()
    })

    // skipOnSearch tests

    it('should skip cache when search param has value (default skipOnSearch=true)', async () => {
        const middleware = cacheResponse('role')
        const req = createMockReq({
            originalUrl: '/v1/role?search=admin&page=1',
            query: { search: 'admin', page: '1' },
        })
        const res = createMockRes()
        const next = vi.fn()

        // Pre-populate cache
        const cacheKey = CacheManager.buildCacheKey(req)
        await CacheManager.set(cacheKey, { cached: true }, 60)

        await middleware(req, res, next)

        expect(next).toHaveBeenCalled()
        expect(res._jsonData).toBeNull() // should NOT return cached data
    })

    it('should NOT skip cache when search param is empty string', async () => {
        const middleware = cacheResponse('role')
        const req = createMockReq({
            originalUrl: '/v1/role?search=&page=1',
            query: { search: '', page: '1' },
        })
        const res = createMockRes()
        const next = vi.fn()

        // Pre-populate cache (key built without empty search)
        const cacheKey = CacheManager.buildCacheKey(req)
        await CacheManager.set(cacheKey, { cached: true }, 60)

        await middleware(req, res, next)

        // Empty search = falsy → cache should work
        expect(res._jsonData).toEqual({ cached: true })
        expect(next).not.toHaveBeenCalled()
    })

    it('should cache search results when skipOnSearch=false', async () => {
        const middleware = cacheResponse('role', { skipOnSearch: false })
        const req = createMockReq({
            originalUrl: '/v1/role?search=admin',
            query: { search: 'admin' },
        })
        const res = createMockRes()
        const next = vi.fn()

        // Pre-populate cache
        const cacheKey = CacheManager.buildCacheKey(req)
        await CacheManager.set(cacheKey, { cached: true }, 60)

        await middleware(req, res, next)

        // Should return cached data despite search param
        expect(res._jsonData).toEqual({ cached: true })
        expect(next).not.toHaveBeenCalled()
    })
})

// ---------------------------------------------------------------------------
// invalidateOnSuccess
// ---------------------------------------------------------------------------

describe('invalidateOnSuccess', () => {
    beforeEach(() => {
        mockRedisClient._reset()
        config.env.REDIS_KEY_PREFIX = ''
    })

    it('should skip GET requests', () => {
        const middleware = invalidateOnSuccess('role')
        const req = createMockReq({ method: 'GET' })
        const res = createMockRes()
        const next = vi.fn()

        middleware(req, res, next)

        expect(next).toHaveBeenCalled()
    })

    it('should invalidate tags on successful POST', async () => {
        const middleware = invalidateOnSuccess('role')

        // Pre-populate cache with role list
        const tag = 'tag:role:list'
        await CacheManager.set('cache:GET:/v1/role', { data: [] }, 60, [tag])

        const req = createMockReq({ method: 'POST', params: {} })
        const res = createMockRes()
        const next = vi.fn()

        middleware(req, res, next)

        // Simulate controller success
        res.statusCode = 201
        res.json({ data: { id: 'new-role' } })

        // Wait for async invalidation
        await new Promise((r) => setTimeout(r, 50))

        // Cache should be invalidated
        const cached = await CacheManager.get('cache:GET:/v1/role')
        expect(cached).toBeNull()
    })

    it('should invalidate list + detail tags on PATCH', async () => {
        const middleware = invalidateOnSuccess('role')

        // Pre-populate cache
        const listTag = 'tag:role:list'
        const detailTag = 'tag:role:detail:uuid-123'

        await CacheManager.set('cache:GET:/v1/role', { data: [] }, 60, [listTag])
        await CacheManager.set('cache:GET:/v1/role/uuid-123', { data: {} }, 60, [detailTag])

        const req = createMockReq({ method: 'PATCH', params: { id: 'uuid-123' } })
        const res = createMockRes()
        const next = vi.fn()

        middleware(req, res, next)

        // Simulate controller success
        res.json({ data: { id: 'uuid-123' } })

        await new Promise((r) => setTimeout(r, 50))

        // Both should be invalidated
        expect(await CacheManager.get('cache:GET:/v1/role')).toBeNull()
        expect(await CacheManager.get('cache:GET:/v1/role/uuid-123')).toBeNull()
    })

    it('should NOT invalidate on 4xx response', async () => {
        const middleware = invalidateOnSuccess('role')

        // Pre-populate cache
        await CacheManager.set('cache:GET:/v1/role', { data: [] }, 60, ['tag:role:list'])

        const req = createMockReq({ method: 'POST', params: {} })
        const res = createMockRes()
        const next = vi.fn()

        middleware(req, res, next)

        // Simulate validation error
        res.statusCode = 400
        res.json({ message: 'Validation failed' })

        await new Promise((r) => setTimeout(r, 50))

        // Cache should be UNTOUCHED
        const cached = await CacheManager.get('cache:GET:/v1/role')
        expect(cached).toEqual({ data: [] })
    })

    it('should invalidate related tags', async () => {
        const middleware = invalidateOnSuccess('account', {
            relatedTags: ['permission'],
        })

        // Pre-populate both caches
        await CacheManager.set('cache:GET:/v1/account', { data: [] }, 60, ['tag:account:list'])
        await CacheManager.set('cache:GET:/v1/permission', { data: [] }, 60, ['tag:permission:list'])

        const req = createMockReq({ method: 'POST', params: {} })
        const res = createMockRes()
        const next = vi.fn()

        middleware(req, res, next)

        res.statusCode = 201
        res.json({ data: { id: 'new' } })

        await new Promise((r) => setTimeout(r, 50))

        // Both should be invalidated
        expect(await CacheManager.get('cache:GET:/v1/account')).toBeNull()
        expect(await CacheManager.get('cache:GET:/v1/permission')).toBeNull()
    })

    it('should delete related keys', async () => {
        const middleware = invalidateOnSuccess('account', {
            relatedKeys: (req) => [`cache:profile:${req.params.id}`],
        })

        // Pre-populate profile cache
        await CacheManager.set('cache:profile:uuid-john', { name: 'John' }, 60)

        const req = createMockReq({ method: 'PATCH', params: { id: 'uuid-john' } })
        const res = createMockRes()
        const next = vi.fn()

        middleware(req, res, next)

        res.json({ data: { id: 'uuid-john' } })

        await new Promise((r) => setTimeout(r, 50))

        // Profile key should be deleted
        expect(await CacheManager.get('cache:profile:uuid-john')).toBeNull()
    })
})
