import { BcIntegrationConfig } from '../../config/BcIntegrationConfig'
import { CACHE_KEYS } from '../cache'
import appRedis from '../redis/AppRedis'

export type BcCachedToken = {
  accessToken: string
  tokenType: string
  expiresAt: string
}

// Token key is shared across backend instances, but separated from worker by appRole.
export function buildBcTokenCacheKey(config: BcIntegrationConfig): string {
  return CACHE_KEYS.bc.oauthToken(
    config.appRole,
    config.tenantId,
    config.clientId,
    config.environment
  )
}

/**
 * Redis-backed BC OAuth token cache.
 * The auth client controls TTL buffering before storing the token.
 */
export class BcTokenCache {
  /**
   * Read the cached OAuth token from the deployment namespace.
   *
   * Corrupt cache values are deleted so the next call can refresh cleanly.
   */
  static async get(config: BcIntegrationConfig): Promise<BcCachedToken | null> {
    const raw = await appRedis.get(buildBcTokenCacheKey(config))
    if (!raw) return null

    try {
      const token = JSON.parse(raw) as BcCachedToken
      return token.accessToken ? token : null
    } catch {
      await this.del(config)
      return null
    }
  }

  /**
   * Store token with Redis EX TTL under the namespaced BC token key.
   */
  static async set(config: BcIntegrationConfig, token: BcCachedToken, ttlSeconds: number): Promise<void> {
    await appRedis.set(buildBcTokenCacheKey(config), JSON.stringify(token), 'EX', ttlSeconds)
  }

  /**
   * Clear cached token, usually before retrying after a 401.
   */
  static async del(config: BcIntegrationConfig): Promise<void> {
    await appRedis.del(buildBcTokenCacheKey(config))
  }
}
