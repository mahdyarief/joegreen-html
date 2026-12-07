import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const redis = vi.hoisted(() => ({
    isReady: vi.fn(),
    setIfAbsent: vi.fn(),
    incrementWithExpiry: vi.fn(),
    del: vi.fn(),
}))

vi.mock('../../../../src/helpers/redis/AppRedis', () => ({ default: redis }))
vi.mock('../../../../src/telemetry/logger', () => ({
    default: { warn: vi.fn(), info: vi.fn(), error: vi.fn() },
}))

import {
    claimAlertCooldown,
    claimAlertRateLimit,
    releaseAlertCooldown,
} from '../../../../src/helpers/notification/LarkAlertThrottler'

describe('LarkAlertThrottler', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.useRealTimers()
        redis.isReady.mockReturnValue(true)
        redis.setIfAbsent.mockResolvedValue('OK')
        redis.incrementWithExpiry.mockResolvedValue(1)
        redis.del.mockResolvedValue(1)
    })

    afterEach(() => vi.useRealTimers())

    it('uses atomic Redis cooldown and fixed-window operations when ready', async () => {
        await expect(claimAlertCooldown({ fingerprint: 'redis-claim', ttlSeconds: 60 }))
            .resolves.toBe(true)
        await expect(claimAlertRateLimit({ scope: 'backend:test', limit: 2, windowSeconds: 60 }))
            .resolves.toBe(true)

        expect(redis.setIfAbsent).toHaveBeenCalledWith(
            expect.stringMatching(/^alert:lark:[a-f0-9]{64}$/),
            '1',
            60
        )
        expect(redis.incrementWithExpiry).toHaveBeenCalledWith(
            expect.any(String),
            60
        )
    })

    it('suppresses a duplicate when the Redis cooldown key already exists', async () => {
        redis.setIfAbsent.mockResolvedValueOnce(null)

        await expect(claimAlertCooldown({
            fingerprint: 'existing-redis-cooldown',
            ttlSeconds: 60,
        })).resolves.toBe(false)
    })

    it('rejects a Redis fixed-window count above the configured storm limit', async () => {
        redis.incrementWithExpiry.mockResolvedValueOnce(3)

        await expect(claimAlertRateLimit({
            scope: 'backend:redis-rate',
            limit: 2,
            windowSeconds: 60,
        })).resolves.toBe(false)
    })

    it('falls back immediately to bounded local cooldown when Redis is not ready', async () => {
        redis.isReady.mockReturnValue(false)
        const params = { fingerprint: 'local-duplicate', ttlSeconds: 60 }

        await expect(claimAlertCooldown(params)).resolves.toBe(true)
        await expect(claimAlertCooldown(params)).resolves.toBe(false)
        expect(redis.setIfAbsent).not.toHaveBeenCalled()
    })

    it('falls back when a ready Redis command exceeds the bounded timeout', async () => {
        vi.useFakeTimers()
        redis.setIfAbsent.mockImplementationOnce(() => new Promise(() => undefined))

        const claim = claimAlertCooldown({ fingerprint: 'redis-timeout', ttlSeconds: 60 })
        await vi.advanceTimersByTimeAsync(1000)

        await expect(claim).resolves.toBe(true)
    })

    it('allows a local cooldown again after its TTL expires', async () => {
        vi.useFakeTimers()
        redis.isReady.mockReturnValue(false)
        const params = { fingerprint: 'expiring-local-cooldown', ttlSeconds: 60 }

        await expect(claimAlertCooldown(params)).resolves.toBe(true)
        await expect(claimAlertCooldown(params)).resolves.toBe(false)
        await vi.advanceTimersByTimeAsync(60_000)
        await expect(claimAlertCooldown(params)).resolves.toBe(true)
    })

    it('enforces and expires the local fixed-window storm limit', async () => {
        vi.useFakeTimers()
        redis.isReady.mockReturnValue(false)
        const params = { scope: 'backend:local-rate', limit: 2, windowSeconds: 60 }

        await expect(claimAlertRateLimit(params)).resolves.toBe(true)
        await expect(claimAlertRateLimit(params)).resolves.toBe(true)
        await expect(claimAlertRateLimit(params)).resolves.toBe(false)
        await vi.advanceTimersByTimeAsync(60_000)
        await expect(claimAlertRateLimit(params)).resolves.toBe(true)
    })

    it('releases both local and Redis cooldown state', async () => {
        redis.isReady.mockReturnValue(false)
        const params = { fingerprint: 'release-local', ttlSeconds: 60 }
        await claimAlertCooldown(params)
        await releaseAlertCooldown(params)
        await expect(claimAlertCooldown(params)).resolves.toBe(true)

        redis.isReady.mockReturnValue(true)
        await releaseAlertCooldown({ fingerprint: 'release-redis' })
        expect(redis.del).toHaveBeenCalledWith(
            expect.stringMatching(/^alert:lark:[a-f0-9]{64}$/)
        )
    })

    it('evicts the oldest cooldown after reaching the local hard bound', async () => {
        redis.isReady.mockReturnValue(false)
        const first = { fingerprint: 'capacity-first', ttlSeconds: 60 }
        await claimAlertCooldown(first)

        for (let index = 0; index < 1000; index += 1) {
            await claimAlertCooldown({ fingerprint: `capacity-${index}`, ttlSeconds: 60 })
        }

        await expect(claimAlertCooldown(first)).resolves.toBe(true)
    })

    it('evicts the oldest rate-limit scope after reaching the local hard bound', async () => {
        redis.isReady.mockReturnValue(false)
        const first = { scope: 'backend:capacity-first', limit: 1, windowSeconds: 60 }
        await claimAlertRateLimit(first)

        for (let index = 0; index < 50; index += 1) {
            await claimAlertRateLimit({
                scope: `backend:capacity-${index}`,
                limit: 1,
                windowSeconds: 60,
            })
        }

        await expect(claimAlertRateLimit(first)).resolves.toBe(true)
    })

    it('rejects invalid parameters before accessing Redis', async () => {
        await expect(claimAlertCooldown({ fingerprint: '', ttlSeconds: 60 }))
            .rejects.toThrow('fingerprint must be a non-empty string')
        await expect(claimAlertRateLimit({ scope: 'backend:test', limit: 0, windowSeconds: 60 }))
            .rejects.toThrow('limit must be a positive safe integer')

        expect(redis.setIfAbsent).not.toHaveBeenCalled()
        expect(redis.incrementWithExpiry).not.toHaveBeenCalled()
    })
})
