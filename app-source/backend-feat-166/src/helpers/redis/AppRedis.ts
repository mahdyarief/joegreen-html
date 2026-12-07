import type { Redis } from 'ioredis'

import RedisManager from './RedisManager'
import { namespaceRedisKey, namespaceRedisPattern } from './RedisKeyNamespace'

type RedisSetValue = string | Buffer | number
type RedisExpiryMode = 'EX' | 'PX'

/**
 * Increments a fixed-window counter and assigns expiry on first use.
 * Lua keeps the increment and initial expiry atomic across backend replicas.
 */
const INCREMENT_WITH_EXPIRY_SCRIPT = `
local current = redis.call('INCR', KEYS[1])
if current == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return current
`

/**
 * Gateway for application-owned Redis keys.
 *
 * Keep infrastructure integrations such as BullMQ and health checks on
 * RedisManager directly; cache, token, and other app keys should enter Redis
 * through this gateway so deployment namespaces are applied consistently.
 */
class AppRedisGateway {
  /** Reports whether commands can be sent without waiting for reconnect. */
  isReady(): boolean {
    return this.client().status === 'ready'
  }

  /**
   * Read a string value from a namespaced application key.
   */
  async get(key: string): Promise<string | null> {
    return this.client().get(namespaceRedisKey(key))
  }

  /**
   * Store a value under a namespaced application key.
   */
  async set(key: string, value: RedisSetValue, mode?: RedisExpiryMode, ttl?: number): Promise<'OK' | null> {
    const redisKey = namespaceRedisKey(key)

    if (mode === 'EX' && ttl !== undefined) {
      return this.client().set(redisKey, value, 'EX', ttl)
    }

    if (mode === 'PX' && ttl !== undefined) {
      return this.client().set(redisKey, value, 'PX', ttl)
    }

    return this.client().set(redisKey, value)
  }

  /**
   * Atomically claims a TTL-bound key without overwriting an active claim.
   * Used for cross-instance alert cooldowns.
   */
  async setIfAbsent(key: string, value: RedisSetValue, ttlSeconds: number): Promise<'OK' | null> {
    return this.client().set(namespaceRedisKey(key), value, 'EX', ttlSeconds, 'NX')
  }

  /** Atomically increments a namespaced fixed-window counter. */
  async incrementWithExpiry(key: string, ttlSeconds: number): Promise<number> {
    const result = await this.client().eval(
      INCREMENT_WITH_EXPIRY_SCRIPT,
      1,
      namespaceRedisKey(key),
      ttlSeconds
    )
    return Number(result)
  }

  /**
   * Delete one or more application keys.
   */
  async del(...keys: string[]): Promise<number> {
    if (keys.length === 0) return 0
    return this.client().del(...keys.map(namespaceRedisKey))
  }

  /**
   * Add members to a namespaced Redis SET.
   *
   * Members are stored as provided. This lets cache tag sets store logical
   * cache keys while the SET key itself remains deployment-scoped.
   */
  async sadd(key: string, ...members: string[]): Promise<number> {
    return this.client().sadd(namespaceRedisKey(key), ...members)
  }

  /**
   * Read members from a namespaced Redis SET.
   */
  async smembers(key: string): Promise<string[]> {
    return this.client().smembers(namespaceRedisKey(key))
  }

  /**
   * Set TTL in seconds on a namespaced application key.
   */
  async expire(key: string, seconds: number): Promise<number> {
    return this.client().expire(namespaceRedisKey(key), seconds)
  }

  /**
   * Delete keys matching namespace-scoped patterns without blocking Redis.
   */
  async deleteByPatterns(patterns: string[], count = 500): Promise<number> {
    let deleted = 0
    const client = this.client()

    for (const pattern of patterns) {
      let cursor = '0'
      const redisPattern = namespaceRedisPattern(pattern)

      do {
        const [nextCursor, keys] = await client.scan(cursor, 'MATCH', redisPattern, 'COUNT', count)
        cursor = nextCursor

        if (keys.length > 0) {
          deleted += await client.del(...keys)
        }
      } while (cursor !== '0')
    }

    return deleted
  }

  /**
   * Create a namespaced pipeline for application-owned Redis keys.
   */
  pipeline(): AppRedisPipeline {
    return new AppRedisPipeline(this.client())
  }

  /**
   * Resolve the raw shared Redis connection only inside the gateway boundary.
   */
  private client(): Redis {
    return RedisManager.getClient()
  }
}

/**
 * Small namespaced pipeline facade used by cache operations that need batching.
 */
class AppRedisPipeline {
  private readonly pipeline: ReturnType<Redis['pipeline']>

  constructor(client: Redis) {
    this.pipeline = client.pipeline()
  }

  /**
   * Queue SET for a namespaced application key.
   */
  set(key: string, value: RedisSetValue, mode?: RedisExpiryMode, ttl?: number): this {
    const redisKey = namespaceRedisKey(key)

    if (mode === 'EX' && ttl !== undefined) {
      this.pipeline.set(redisKey, value, 'EX', ttl)
      return this
    }

    if (mode === 'PX' && ttl !== undefined) {
      this.pipeline.set(redisKey, value, 'PX', ttl)
      return this
    }

    this.pipeline.set(redisKey, value)
    return this
  }

  /**
   * Queue DEL for a namespaced application key.
   */
  del(key: string): this {
    this.pipeline.del(namespaceRedisKey(key))
    return this
  }

  /**
   * Queue SADD against a namespaced SET key.
   */
  sadd(key: string, member: string): this {
    this.pipeline.sadd(namespaceRedisKey(key), member)
    return this
  }

  /**
   * Queue SMEMBERS against a namespaced SET key.
   */
  smembers(key: string): this {
    this.pipeline.smembers(namespaceRedisKey(key))
    return this
  }

  /**
   * Queue EXPIRE against a namespaced application key.
   */
  expire(key: string, seconds: number): this {
    this.pipeline.expire(namespaceRedisKey(key), seconds)
    return this
  }

  /**
   * Execute queued Redis commands.
   */
  async exec(): Promise<[Error | null, unknown][] | null> {
    return this.pipeline.exec()
  }
}

export const appRedis = new AppRedisGateway()
export default appRedis
