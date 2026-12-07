import config from '../../config/AllConfig'

/**
 * Return the namespace configured for application-owned Redis keys.
 *
 * This is intentionally separate from BullMQ's `prefix` option because BullMQ
 * manages its own internal Redis keys through queue/flow/worker options.
 */
export function getRedisKeyPrefix(): string {
  return config.env.REDIS_KEY_PREFIX
}

/**
 * Prefix a non-BullMQ Redis key when a namespace is configured.
 *
 * The helper is idempotent so cache, token, and rate-limit boundaries can call
 * it safely without accidentally producing `jg-id:jg-id:*` keys.
 */
export function namespaceRedisKey(key: string): string {
  const prefix = getRedisKeyPrefix()
  if (!prefix || key.startsWith(`${prefix}:`)) return key
  return `${prefix}:${key}`
}

/**
 * Prefix a Redis SCAN/MATCH pattern for namespace-scoped cleanup.
 */
export function namespaceRedisPattern(pattern: string): string {
  const prefix = getRedisKeyPrefix()
  if (!prefix || pattern.startsWith(`${prefix}:`)) return pattern
  return `${prefix}:${pattern}`
}
