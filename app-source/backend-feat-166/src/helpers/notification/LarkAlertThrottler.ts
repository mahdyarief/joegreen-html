import crypto from 'node:crypto'

import logger from '../../telemetry/logger'
import { CACHE_KEYS } from '../cache/CacheKeyRegistry'
import appRedis from '../redis/AppRedis'

const inMemoryCooldowns = new Map<string, number>()
const inMemoryRateLimits = new Map<string, { count: number; expiresAt: number }>()

const MAX_IN_MEMORY_COOLDOWNS = 1000
const MAX_IN_MEMORY_RATE_LIMITS = 50
const REDIS_THROTTLE_TIMEOUT_MS = 1000

let hasLoggedRedisFallback = false

export type AlertCooldownParams = {
  fingerprint: string
  ttlSeconds: number
}

export type AlertRateLimitParams = {
  scope: string
  limit: number
  windowSeconds: number
}

/** Rejects invalid strings before they are used for alert coordination. */
function assertNonEmptyString(value: string, parameterName: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new TypeError(`${parameterName} must be a non-empty string`)
  }
}

/** Rejects invalid numeric values before they mutate throttle state. */
function assertPositiveSafeInteger(value: number, parameterName: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${parameterName} must be a positive safe integer`)
  }
}

/** Executes one alert coordination command only while Redis is ready and responsive. */
async function executeRedisThrottle<T>(operation: () => Promise<T>): Promise<T> {
  if (!appRedis.isReady()) throw new Error('Redis is not ready')

  let timeout: NodeJS.Timeout | undefined
  try {
    return await Promise.race([
      operation(),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error('Redis alert throttle command timed out')),
          REDIS_THROTTLE_TIMEOUT_MS
        )
      }),
    ])
  } finally {
    if (timeout) clearTimeout(timeout)
  }
}

/** Logs Redis fallback once without exposing connection details. */
function logRedisFallbackOnce(context: string, error: unknown): void {
  if (hasLoggedRedisFallback) return

  hasLoggedRedisFallback = true
  logger.warn('[LarkAlert] Redis unavailable; using bounded in-memory throttling', {
    context,
    failureType: error instanceof Error ? error.name : 'unknown_error',
  })
}

/** Hashes a fingerprint so raw error content never appears in Redis keys. */
function buildCooldownKey(fingerprint: string): string {
  const hash = crypto.createHash('sha256').update(fingerprint.trim().toLowerCase()).digest('hex')
  return CACHE_KEYS.alert.larkThrottle(hash)
}

/** Claims a bounded per-process cooldown while Redis is unavailable. */
function claimInMemoryCooldown(key: string, ttlSeconds: number): boolean {
  const now = Date.now()
  const currentExpiry = inMemoryCooldowns.get(key)

  if (currentExpiry && currentExpiry > now) return false
  if (currentExpiry) inMemoryCooldowns.delete(key)

  for (const [cooldownKey, expiresAt] of inMemoryCooldowns) {
    if (expiresAt <= now) inMemoryCooldowns.delete(cooldownKey)
  }

  while (inMemoryCooldowns.size >= MAX_IN_MEMORY_COOLDOWNS) {
    const oldestKey = inMemoryCooldowns.keys().next().value as string | undefined
    if (!oldestKey) break
    inMemoryCooldowns.delete(oldestKey)
  }

  inMemoryCooldowns.set(key, now + ttlSeconds * 1000)
  return true
}

/** Claims a bounded per-process fixed-window slot while Redis is unavailable. */
function claimInMemoryRateLimit(key: string, limit: number, windowSeconds: number): boolean {
  const now = Date.now()
  const current = inMemoryRateLimits.get(key)

  if (!current || current.expiresAt <= now) {
    if (current) inMemoryRateLimits.delete(key)

    while (inMemoryRateLimits.size >= MAX_IN_MEMORY_RATE_LIMITS) {
      const oldestKey = inMemoryRateLimits.keys().next().value as string | undefined
      if (!oldestKey) break
      inMemoryRateLimits.delete(oldestKey)
    }

    inMemoryRateLimits.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 })
    return true
  }

  current.count += 1
  return current.count <= limit
}

/** Claims the cross-instance cooldown for one stable issue fingerprint. */
export async function claimAlertCooldown(params: AlertCooldownParams): Promise<boolean> {
  assertNonEmptyString(params.fingerprint, 'fingerprint')
  assertPositiveSafeInteger(params.ttlSeconds, 'ttlSeconds')

  const key = buildCooldownKey(params.fingerprint)
  try {
    const result = await executeRedisThrottle(() => appRedis.setIfAbsent(key, '1', params.ttlSeconds))
    return result === 'OK'
  } catch (error) {
    logRedisFallbackOnce('BC.LarkAlert.ThrottleFallback', error)
    return claimInMemoryCooldown(key, params.ttlSeconds)
  }
}

/** Releases a cooldown after terminal delivery failure so a later event may retry. */
export async function releaseAlertCooldown(
  params: Pick<AlertCooldownParams, 'fingerprint'>
): Promise<void> {
  assertNonEmptyString(params.fingerprint, 'fingerprint')

  const key = buildCooldownKey(params.fingerprint)
  inMemoryCooldowns.delete(key)

  try {
    await executeRedisThrottle(() => appRedis.del(key))
  } catch (error) {
    logRedisFallbackOnce('BC.LarkAlert.ThrottleRelease', error)
  }
}

/** Claims one slot in the cross-instance fixed-window alert-storm limit. */
export async function claimAlertRateLimit(params: AlertRateLimitParams): Promise<boolean> {
  assertNonEmptyString(params.scope, 'scope')
  assertPositiveSafeInteger(params.limit, 'limit')
  assertPositiveSafeInteger(params.windowSeconds, 'windowSeconds')

  const key = CACHE_KEYS.alert.larkRateLimit(params.scope)
  try {
    const count = await executeRedisThrottle(() =>
      appRedis.incrementWithExpiry(key, params.windowSeconds)
    )
    return count <= params.limit
  } catch (error) {
    logRedisFallbackOnce('BC.LarkAlert.RateLimitFallback', error)
    return claimInMemoryRateLimit(key, params.limit, params.windowSeconds)
  }
}
