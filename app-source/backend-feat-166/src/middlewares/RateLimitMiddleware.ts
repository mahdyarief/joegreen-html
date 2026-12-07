import { rateLimit, ipKeyGenerator } from 'express-rate-limit'
import RedisStore from 'rate-limit-redis'
import IORedis from 'ioredis'
import config from '../config/AllConfig'
import { langHelper } from '../helpers/LangHelper'
import { REDIS_KEY_FAMILY } from '../helpers/cache/CacheKeyRegistry'
import { namespaceRedisKey } from '../helpers/redis/RedisKeyNamespace'

/**
 * Dedicated Redis client for rate limiting.
 * Uses offline queue to avoid crashing during startup.
 */
const redisClient = new IORedis({
    host: config.env.REDIS_HOST,
    port: config.env.REDIS_PORT,
    password: config.env.REDIS_PASSWORD || undefined,
    enableOfflineQueue: true,
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
    retryStrategy: (times) => Math.min(1000 * 2 ** times, 10000),
})

/**
 * Type-safe wrapper for ioredis `call` method.
 * rate-limit-redis expects a `sendCommand(...args: string[])` function.
 */
const rawCall = (redisClient as any).call.bind(redisClient) as (...args: any[]) => any

/**
 * Factory for Redis-backed store (must be unique per limiter).
 *
 * The store prefix is namespaced here so MYSG and ID do not share API counters.
 */
const createRateLimitStore = (prefix: string) =>
    new RedisStore({
        // ioredis uses call() for string-based commands
        sendCommand: (...args: string[]) => rawCall(...args),
        prefix: namespaceRedisKey(prefix),
    })

/**
 * Normalize email from request body for key generation.
 * @param req - Express request
 * @returns normalized email or empty string
 */
const getEmailKey = (req: any) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : ''
    return email.trim().toLowerCase()
}

/**
 * Build limiter key using IP + email when available.
 * Falls back to IP only when email is missing.
 * @param req - Express request
 * @returns rate limit key string
 */
const keyByIpAndEmail = (req: any) => {
    const email = getEmailKey(req)
    if (!email) return ipKeyGenerator(req.ip, 56)
    return `${ipKeyGenerator(req.ip, 56)}|${email}`
}

/**
 * Shared rate limiter options (headers + store).
 */
const commonOptions = {
    standardHeaders: 'draft-8' as const,
    legacyHeaders: false,
    passOnStoreError: true,
    handler: (_req: any, res: any) => {
        res.status(429).json({
            message: langHelper.t('RateLimitExceeded'),
        })
    },
}

/**
 * Global limiter for all /v1 routes (per-IP).
 */
export const globalRateLimiter = rateLimit({
    windowMs: config.env.RATE_LIMIT_GLOBAL_WINDOW_MS || 15 * 60 * 1000,
    limit: config.env.RATE_LIMIT_GLOBAL_MAX || 1000,
    store: createRateLimitStore(`${REDIS_KEY_FAMILY.rateLimit}:global:`),
    ...commonOptions,
})

/**
 * Login limiter (per IP + email).
 */
export const loginRateLimiter = rateLimit({
    windowMs: config.env.RATE_LIMIT_LOGIN_WINDOW_MS || 5 * 60 * 1000,
    limit: config.env.RATE_LIMIT_LOGIN_MAX || 5,
    keyGenerator: keyByIpAndEmail,
    store: createRateLimitStore(`${REDIS_KEY_FAMILY.rateLimit}:login:`),
    ...commonOptions,
})

/**
 * Mobile login limiter (per IP + email).
 */
export const mobileLoginRateLimiter = rateLimit({
    windowMs: config.env.RATE_LIMIT_LOGIN_MOBILE_WINDOW_MS || 5 * 60 * 1000,
    limit: config.env.RATE_LIMIT_LOGIN_MOBILE_MAX || 5,
    keyGenerator: keyByIpAndEmail,
    store: createRateLimitStore(`${REDIS_KEY_FAMILY.rateLimit}:login-mobile:`),
    ...commonOptions,
})

/**
 * Forgot password limiter (per IP + email).
 */
export const forgotPasswordRateLimiter = rateLimit({
    windowMs: config.env.RATE_LIMIT_FORGOT_WINDOW_MS || 15 * 60 * 1000,
    limit: config.env.RATE_LIMIT_FORGOT_MAX || 3,
    keyGenerator: keyByIpAndEmail,
    store: createRateLimitStore(`${REDIS_KEY_FAMILY.rateLimit}:forgot:`),
    ...commonOptions,
})
