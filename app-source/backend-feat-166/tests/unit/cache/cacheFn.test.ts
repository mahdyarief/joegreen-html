/**
 * cacheFn Unit Tests
 *
 * Mocked Redis — no real connection needed.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockRedisClient, mockRedisManagerFactory } from '../../mocks/MockRedisCache'
import config from '../../../src/config/AllConfig'

// Mock RedisManager before importing cacheFn
vi.mock('../../../src/helpers/redis/RedisManager', () => mockRedisManagerFactory)

import { cacheFn } from '../../../src/helpers/cache/cacheFn'
import CacheManager from '../../../src/helpers/cache/CacheManager'

describe('cacheFn', () => {
    beforeEach(() => {
        mockRedisClient._reset()
        config.env.REDIS_KEY_PREFIX = ''
    })

    it('should execute fn on cache MISS and return result', async () => {
        const fn = vi.fn().mockResolvedValue({ id: 1, name: 'Admin' })

        const result = await cacheFn('cache:test:miss', fn, { ttl: 60 })

        expect(result).toEqual({ id: 1, name: 'Admin' })
        expect(fn).toHaveBeenCalledOnce()
    })

    it('should return cached value on cache HIT without executing fn', async () => {
        const cachedData = { id: 1, name: 'Admin' }
        await CacheManager.set('cache:test:hit', cachedData, 60)

        const fn = vi.fn().mockResolvedValue({ id: 99, name: 'Should not be called' })

        const result = await cacheFn('cache:test:hit', fn, { ttl: 60 })

        expect(result).toEqual(cachedData)
        expect(fn).not.toHaveBeenCalled()
    })

    it('should cache the result after fn execution', async () => {
        const fn = vi.fn().mockResolvedValue({ data: 'fresh' })

        await cacheFn('cache:test:store', fn, { ttl: 60 })

        // Wait for async set
        await new Promise((r) => setTimeout(r, 10))

        const cached = await CacheManager.get('cache:test:store')
        expect(cached).toEqual({ data: 'fresh' })
    })

    it('should register tags when provided', async () => {
        const fn = vi.fn().mockResolvedValue({ data: 'tagged' })
        const tags = ['tag:role:list']

        await cacheFn('cache:test:tags', fn, { ttl: 60, tags })

        await new Promise((r) => setTimeout(r, 10))

        const members = await mockRedisClient.smembers('tag:role:list')
        expect(members).toContain('cache:test:tags')
    })

    it('should propagate fn errors (not cache them)', async () => {
        const fn = vi.fn().mockRejectedValue(new Error('DB connection failed'))

        await expect(
            cacheFn('cache:test:error', fn, { ttl: 60 })
        ).rejects.toThrow('DB connection failed')

        // Verify nothing was cached
        const cached = await CacheManager.get('cache:test:error')
        expect(cached).toBeNull()
    })

    it('should execute fn even if cache GET fails', async () => {
        // Temporarily break the get method
        const originalGet = mockRedisClient.get
        mockRedisClient.get = async () => { throw new Error('Redis down') }

        const fn = vi.fn().mockResolvedValue({ data: 'fallback' })

        const result = await cacheFn('cache:test:broken-get', fn, { ttl: 60 })

        expect(result).toEqual({ data: 'fallback' })
        expect(fn).toHaveBeenCalledOnce()

        // Restore
        mockRedisClient.get = originalGet
    })

    it('should work with different data types', async () => {
        // Array
        const fnArr = vi.fn().mockResolvedValue([1, 2, 3])
        const arr = await cacheFn('cache:test:arr', fnArr, { ttl: 60 })
        expect(arr).toEqual([1, 2, 3])

        // String
        const fnStr = vi.fn().mockResolvedValue('hello')
        const str = await cacheFn('cache:test:str', fnStr, { ttl: 60 })
        expect(str).toBe('hello')

        // Number
        const fnNum = vi.fn().mockResolvedValue(42)
        const num = await cacheFn('cache:test:num', fnNum, { ttl: 60 })
        expect(num).toBe(42)
    })
})
