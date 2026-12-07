import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import config from '../../../../src/config/AllConfig'
import { mockRedisClient, mockRedisManagerFactory } from '../../../mocks/MockRedisCache'

vi.mock('../../../../src/helpers/redis/RedisManager', () => mockRedisManagerFactory)

import appRedis from '../../../../src/helpers/redis/AppRedis'

describe('AppRedis', () => {
    beforeEach(() => {
        mockRedisClient._reset()
        config.env.REDIS_KEY_PREFIX = 'jg-test'
    })

    afterEach(() => {
        config.env.REDIS_KEY_PREFIX = ''
    })

    it('stores and reads values through the configured Redis namespace', async () => {
        await appRedis.set('cache:profile:user-1', 'value', 'EX', 60)

        expect(await mockRedisClient.get('cache:profile:user-1')).toBeNull()
        expect(await mockRedisClient.get('jg-test:cache:profile:user-1')).toBe('value')
        expect(await appRedis.get('cache:profile:user-1')).toBe('value')
    })

    it('does not double-prefix keys that are already namespaced', async () => {
        await appRedis.set('jg-test:cache:already-prefixed', 'value')

        expect(await mockRedisClient.get('jg-test:cache:already-prefixed')).toBe('value')
        expect(await mockRedisClient.get('jg-test:jg-test:cache:already-prefixed')).toBeNull()
    })

    it('keeps SET members logical while namespacing the SET key', async () => {
        await appRedis.sadd('tag:role:list', 'cache:GET:/v1/role')

        expect(await mockRedisClient.smembers('tag:role:list')).toEqual([])
        expect(await mockRedisClient.smembers('jg-test:tag:role:list')).toEqual(['cache:GET:/v1/role'])
    })

    it('deletes only keys matching namespaced cleanup patterns', async () => {
        await mockRedisClient.set('jg-test:cache:a', '1')
        await mockRedisClient.set('jg-other:cache:a', '2')
        await mockRedisClient.set('cache:a', '3')

        const deleted = await appRedis.deleteByPatterns(['cache:*'])

        expect(deleted).toBe(1)
        expect(await mockRedisClient.get('jg-test:cache:a')).toBeNull()
        expect(await mockRedisClient.get('jg-other:cache:a')).toBe('2')
        expect(await mockRedisClient.get('cache:a')).toBe('3')
    })

    it('reports readiness from the shared Redis client', () => {
        expect(appRedis.isReady()).toBe(true)
    })

    it('claims a namespaced cooldown key only once while its TTL is active', async () => {
        await expect(appRedis.setIfAbsent('alert:cooldown', '1', 60)).resolves.toBe('OK')
        await expect(appRedis.setIfAbsent('alert:cooldown', '1', 60)).resolves.toBeNull()

        expect(await mockRedisClient.get('jg-test:alert:cooldown')).toBe('1')
    })

    it('atomically increments a namespaced fixed-window counter', async () => {
        await expect(appRedis.incrementWithExpiry('alert:rate', 60)).resolves.toBe(1)
        await expect(appRedis.incrementWithExpiry('alert:rate', 60)).resolves.toBe(2)

        expect(await mockRedisClient.get('jg-test:alert:rate')).toBe('2')
    })
})
