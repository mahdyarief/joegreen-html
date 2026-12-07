import IORedis, { Redis } from 'ioredis'

import config from '../../config/AllConfig'
import logger from '../../telemetry/logger'

/**
 * Singleton raw Redis client for backend infrastructure integrations.
 *
 * Use this client for BullMQ, health checks, and approved library adapters.
 * Application-owned keys must go through AppRedis so deployment namespaces are
 * applied consistently across MYSG/ID shared Redis deployments.
 */
class RedisManager {
  private static client: Redis | null = null

  /**
   * Build the underlying ioredis client with backend-friendly defaults.
   */
  private static buildClient(): Redis {
    const client = new IORedis({
      host: config.env.REDIS_HOST,
      port: config.env.REDIS_PORT,
      password: config.env.REDIS_PASSWORD || undefined,
      // Fail fast for producer/cache usage so requests don't hang.
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
      lazyConnect: false,
      retryStrategy: (times) => Math.min(1000 * 2 ** times, 10000),
    })

    client.on('connect', () => {
      logger.info('Redis connected', { context: 'Redis.Manager.Connect' })
    })

    client.on('reconnecting', (delay: number) => {
      logger.warn('Redis reconnecting', {
        context: 'Redis.Manager.Reconnecting',
        delay,
      })
    })

    client.on('error', (err) => {
      logger.error('Redis error', {
        context: 'Redis.Manager.Error',
        error: err?.message || err,
      })
    })

    client.on('close', () => {
      logger.info('Redis connection closed', {
        context: 'Redis.Manager.Close',
      })
    })

    return client
  }

  /**
   * Get the shared raw Redis client instance.
   */
  public static getClient(): Redis {
    if (!this.client) {
      this.client = this.buildClient()
    }
    return this.client
  }

  /**
   * Gracefully close the Redis connection.
   */
  public static async quit(): Promise<void> {
    if (!this.client) return
    try {
      await this.client.quit()
    } catch (error) {
      logger.warn('Redis quit failed, disconnecting', {
        context: 'Redis.Manager.Quit',
        error: error instanceof Error ? error.message : error,
      })
      this.client.disconnect()
    } finally {
      this.client = null
    }
  }
}

export default RedisManager
