/**
 * CacheManager Unit Tests
 *
 * Tests core cache operations with mocked Redis (no real Redis needed).
 * Pure logic tests (key/tag generation) + mocked Redis operation tests.
 */
import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest'
import { mockRedisClient, mockRedisManagerFactory } from '../../mocks/MockRedisCache'
import config from '../../../src/config/AllConfig'

// Mock RedisManager BEFORE importing CacheManager
vi.mock('../../../src/helpers/redis/RedisManager', () => mockRedisManagerFactory)

import CacheManager from '../../../src/helpers/cache/CacheManager'
import { CACHE_KEYS, tagList, tagDetail } from '../../../src/helpers/cache/CacheKeyRegistry'

// ---------------------------------------------------------------------------
// CacheKeyRegistry — Pure logic (no Redis)
// ---------------------------------------------------------------------------

describe('CacheKeyRegistry', () => {
    describe('tagList', () => {
        it('should build list tag from entity', () => {
            expect(tagList('role')).toBe('tag:role:list')
            expect(tagList('product-master')).toBe('tag:product-master:list')
        })
    })

    describe('tagDetail', () => {
        it('should build detail tag from entity and id', () => {
            expect(tagDetail('role', 'uuid-123')).toBe('tag:role:detail:uuid-123')
            expect(tagDetail('order', 'abc-def')).toBe('tag:order:detail:abc-def')
        })
    })

    describe('CACHE_KEYS.project.summary', () => {
        it('should build a stable project summary cache key', () => {
            expect(CACHE_KEYS.project.summary('proj-123')).toBe('cache:project:summary:proj-123')
        })
    })
})

// ---------------------------------------------------------------------------
// CacheManager
// ---------------------------------------------------------------------------

describe('CacheManager', () => {
    beforeEach(() => {
        mockRedisClient._reset()
    })

    afterEach(() => {
        config.env.REDIS_KEY_PREFIX = ''
    })

    // -----------------------------------------------------------------------
    // Basic operations (mocked Redis)
    // -----------------------------------------------------------------------

    describe('get / set', () => {
        it('should return null on cache miss', async () => {
            const result = await CacheManager.get('cache:nonexistent')
            expect(result).toBeNull()
        })

        it('should store and retrieve a value', async () => {
            const key = 'cache:test:simple'
            const data = { name: 'Admin', type: 'INTERNAL' }

            await CacheManager.set(key, data, 60)
            const result = await CacheManager.get(key)

            expect(result).toEqual(data)
        })

        it('should store and retrieve arrays', async () => {
            const key = 'cache:test:array'
            const data = [{ id: 1 }, { id: 2 }, { id: 3 }]

            await CacheManager.set(key, data, 60)
            const result = await CacheManager.get(key)

            expect(result).toEqual(data)
        })

        it('should store and retrieve strings', async () => {
            const key = 'cache:test:string'

            await CacheManager.set(key, 'hello world', 60)
            const result = await CacheManager.get<string>(key)

            expect(result).toBe('hello world')
        })
    })

    describe('del', () => {
        it('should delete a key', async () => {
            const key = 'cache:test:to-delete'
            await CacheManager.set(key, 'value', 60)

            await CacheManager.del(key)

            const result = await CacheManager.get(key)
            expect(result).toBeNull()
        })

        it('should not throw when deleting nonexistent key', async () => {
            await expect(
                CacheManager.del('cache:nonexistent-del')
            ).resolves.not.toThrow()
        })
    })

    // -----------------------------------------------------------------------
    // Tag registration (mocked Redis)
    // -----------------------------------------------------------------------

    describe('set with tags', () => {
        it('should register cache key under tag SETs', async () => {
            const key = 'cache:test:tagged'
            const tag = 'tag:role:list'

            await CacheManager.set(key, { data: true }, 60, [tag])

            // Verify tag SET contains the key via mock
            const members = await mockRedisClient.smembers(tag)
            expect(members).toContain(key)
        })

        it('should register under multiple tags', async () => {
            const key = 'cache:test:multi-tag'
            const tags = ['tag:role:list', 'tag:role:detail:uuid-123']

            await CacheManager.set(key, { data: true }, 60, tags)

            for (const tag of tags) {
                const members = await mockRedisClient.smembers(tag)
                expect(members).toContain(key)
            }
        })

        it('should keep callers on logical keys while storing under the Redis namespace', async () => {
            config.env.REDIS_KEY_PREFIX = 'jg-test'

            const key = 'cache:test:namespaced'
            const tag = 'tag:role:list'

            await CacheManager.set(key, { data: true }, 60, [tag])

            expect(await mockRedisClient.get(key)).toBeNull()
            expect(await mockRedisClient.get(`jg-test:${key}`)).toBe(JSON.stringify({ data: true }))
            expect(await mockRedisClient.smembers(tag)).toEqual([])
            expect(await mockRedisClient.smembers(`jg-test:${tag}`)).toContain(key)
            expect(await CacheManager.get(key)).toEqual({ data: true })
        })
    })

    // -----------------------------------------------------------------------
    // Tag-based invalidation (mocked Redis)
    // -----------------------------------------------------------------------

    describe('invalidateByTags', () => {
        it('should delete all keys registered under a tag', async () => {
            const tag = 'tag:inv:list'

            await CacheManager.set('cache:inv:1', 'v1', 60, [tag])
            await CacheManager.set('cache:inv:2', 'v2', 60, [tag])
            await CacheManager.set('cache:inv:3', 'v3', 60, [tag])

            await CacheManager.invalidateByTags([tag])

            expect(await CacheManager.get('cache:inv:1')).toBeNull()
            expect(await CacheManager.get('cache:inv:2')).toBeNull()
            expect(await CacheManager.get('cache:inv:3')).toBeNull()
        })

        it('should invalidate multiple tags at once', async () => {
            const listTag = 'tag:multi:list'
            const detailTag = 'tag:multi:detail:uuid-x'

            await CacheManager.set('cache:multi:a', 'a', 60, [listTag])
            await CacheManager.set('cache:multi:b', 'b', 60, [detailTag])

            await CacheManager.invalidateByTags([listTag, detailTag])

            expect(await CacheManager.get('cache:multi:a')).toBeNull()
            expect(await CacheManager.get('cache:multi:b')).toBeNull()
        })

        it('should not throw when invalidating nonexistent tags', async () => {
            await expect(
                CacheManager.invalidateByTags(['tag:nope:list'])
            ).resolves.not.toThrow()
        })

        it('should only delete keys under the specified tag', async () => {
            const tag1 = 'tag:selective:list'
            const tag2 = 'tag:other:list'

            await CacheManager.set('cache:sel:1', 'v1', 60, [tag1])
            await CacheManager.set('cache:sel:2', 'v2', 60, [tag2])

            await CacheManager.invalidateByTags([tag1])

            expect(await CacheManager.get('cache:sel:1')).toBeNull()  // deleted
            expect(await CacheManager.get('cache:sel:2')).toBe('v2')  // untouched
        })

        it('should invalidate namespaced cache entries using logical tags', async () => {
            config.env.REDIS_KEY_PREFIX = 'jg-test'

            const tag = 'tag:ns:list'
            await CacheManager.set('cache:ns:1', 'v1', 60, [tag])
            await CacheManager.set('cache:ns:2', 'v2', 60, [tag])

            await CacheManager.invalidateByTags([tag])

            expect(await CacheManager.get('cache:ns:1')).toBeNull()
            expect(await CacheManager.get('cache:ns:2')).toBeNull()
            expect(await mockRedisClient.smembers(`jg-test:${tag}`)).toEqual([])
        })
    })

    // -----------------------------------------------------------------------
    // Key generation — Pure logic
    // -----------------------------------------------------------------------

    describe('buildCacheKey', () => {
        function mockRequest(overrides: Partial<{
            method: string
            path: string
            originalUrl: string
        }> = {}) {
            return {
                method: overrides.method ?? 'GET',
                path: overrides.path ?? '/v1/role',
                originalUrl: overrides.originalUrl ?? '/v1/role',
            } as any
        }

        function mockResponse(userId?: string) {
            return {
                locals: {
                    userActive: userId ? { id: userId } : undefined,
                },
            } as any
        }

        it('should generate key from method and path (no query = no hash)', () => {
            const req = mockRequest()
            const key = CacheManager.buildCacheKey(req)
            expect(key).toBe('cache:GET:/v1/role')
        })

        it('should build query cache key according to CACHE_HASH_QUERY config', () => {
            const req = mockRequest({
                originalUrl: '/v1/role?roleType=INTERNAL&page=2&search=admin',
                path: '/v1/role',
            })
            const key = CacheManager.buildCacheKey(req)
            if (config.env.CACHE_HASH_QUERY) {
                expect(key).toMatch(/^cache:GET:\/v1\/role:[a-f0-9]{8}$/)
                return
            }

            expect(key).toBe('cache:GET:/v1/role?page=2&roleType=INTERNAL&search=admin')
        })

        it('should produce same key regardless of query param order', () => {
            const req1 = mockRequest({ originalUrl: '/v1/role?page=2&roleType=INTERNAL', path: '/v1/role' })
            const req2 = mockRequest({ originalUrl: '/v1/role?roleType=INTERNAL&page=2', path: '/v1/role' })

            expect(CacheManager.buildCacheKey(req1)).toBe(CacheManager.buildCacheKey(req2))
        })

        it('should include userId when perUser is true', () => {
            const req = mockRequest({
                path: '/v1/profile',
                originalUrl: '/v1/profile',
            })
            const res = mockResponse('user-123')
            const key = CacheManager.buildCacheKey(req, true, res)
            expect(key).toContain('u:user-123')
        })

        it('should use "anon" when perUser is true but no userId', () => {
            const req = mockRequest({ path: '/v1/profile', originalUrl: '/v1/profile' })
            const key = CacheManager.buildCacheKey(req, true)
            expect(key).toContain('u:anon')
        })
    })

    // -----------------------------------------------------------------------
    // Tag generation — Pure logic
    // -----------------------------------------------------------------------

    describe('buildTags (separated strategy)', () => {
        it('should return only list tag for request without params', () => {
            const req = { params: {} } as any
            const tags = CacheManager.buildTags('role', req)
            expect(tags).toEqual(['tag:role:list'])
        })

        it('should return only detail tag for request with params (no list tag)', () => {
            const req = { params: { id: 'uuid-abc' } } as any
            const tags = CacheManager.buildTags('role', req)
            expect(tags).toEqual(['tag:role:detail:uuid-abc'])
            expect(tags).not.toContain('tag:role:list') // separated!
        })

        it('should include tagAll when includeAllTag is true (list)', () => {
            const req = { params: {} } as any
            const tags = CacheManager.buildTags('role', req, true)
            expect(tags).toEqual(['tag:role:list', 'tag:role:all'])
        })

        it('should include tagAll when includeAllTag is true (detail)', () => {
            const req = { params: { id: 'uuid-abc' } } as any
            const tags = CacheManager.buildTags('role', req, true)
            expect(tags).toEqual(['tag:role:detail:uuid-abc', 'tag:role:all'])
        })

        it('should handle multiple params (detail tags only)', () => {
            const req = { params: { projectId: 'proj-1', orderId: 'ord-2' } } as any
            const tags = CacheManager.buildTags('order', req)
            expect(tags).toContain('tag:order:detail:proj-1')
            expect(tags).toContain('tag:order:detail:ord-2')
            expect(tags).not.toContain('tag:order:list') // separated!
            expect(tags).not.toContain('tag:order:all')  // opt-in only
        })

        it('should handle entity with hyphens', () => {
            const req = { params: {} } as any
            const tags = CacheManager.buildTags('product-master', req)
            expect(tags).toEqual(['tag:product-master:list'])
        })
    })

    describe('buildInvalidationTags', () => {
        it('should return only list tag for POST without params', () => {
            const req = { params: {} } as any
            const tags = CacheManager.buildInvalidationTags('role', req)
            expect(tags).toEqual(['tag:role:list'])
        })

        it('should return list + detail tags for PATCH with params', () => {
            const req = { params: { id: 'uuid-xyz' } } as any
            const tags = CacheManager.buildInvalidationTags('role', req)
            expect(tags).toContain('tag:role:list')
            expect(tags).toContain('tag:role:detail:uuid-xyz')
        })
    })
})
