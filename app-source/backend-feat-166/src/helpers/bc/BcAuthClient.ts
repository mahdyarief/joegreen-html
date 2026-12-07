import axios from 'axios'

import { getBcIntegrationConfig } from '../../config/BcIntegrationConfig'
import { BC_ERROR_SOURCE, toBcIntegrationError } from './BcIntegrationError'
import { BcTokenCache } from './BcTokenCache'

type BcTokenResponse = {
  access_token: string
  token_type?: string
  expires_in: number
}

/** Marks token-cache failures as Redis dependency errors without changing control flow. */
async function executeTokenCacheOperation<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    throw toBcIntegrationError(error, BC_ERROR_SOURCE.REDIS)
  }
}

// Refresh a few minutes before actual expiry to avoid edge-of-expiry failures.
function buildTokenTtlSeconds(expiresInSeconds: number, refreshBufferSeconds: number): number {
  return Math.max(expiresInSeconds - refreshBufferSeconds, 60)
}

/**
 * OAuth client for BC using Microsoft Entra client credentials.
 */
export class BcAuthClient {
  static async getAccessToken(forceRefresh = false): Promise<string> {
    const bcConfig = getBcIntegrationConfig()

    // Step 1: reuse shared Redis token unless caller explicitly refreshes.
    if (!forceRefresh) {
      const cachedToken = await executeTokenCacheOperation(() => BcTokenCache.get(bcConfig))
      if (cachedToken?.accessToken) return cachedToken.accessToken
    }

    try {
      // Step 2: request a new token. Never log this body because it contains a secret.
      const body = new URLSearchParams({
        client_id: bcConfig.clientId,
        client_secret: bcConfig.clientSecret,
        grant_type: 'client_credentials',
        scope: bcConfig.scope,
      })

      const response = await axios.post<BcTokenResponse>(bcConfig.oauthTokenUrl, body, {
        timeout: bcConfig.requestTimeoutMs,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      })

      // Step 3: cache token with safety-buffered TTL.
      const ttlSeconds = buildTokenTtlSeconds(
        Number(response.data.expires_in || 0),
        bcConfig.tokenRefreshBufferSeconds
      )

      await executeTokenCacheOperation(() =>
        BcTokenCache.set(
          bcConfig,
          {
            accessToken: response.data.access_token,
            tokenType: response.data.token_type || 'Bearer',
            expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
          },
          ttlSeconds
        )
      )

      return response.data.access_token
    } catch (error) {
      throw toBcIntegrationError(error, BC_ERROR_SOURCE.OAUTH)
    }
  }

  // Clear cache before retrying after a 401.
  static async clearAccessToken(): Promise<void> {
    const bcConfig = getBcIntegrationConfig()
    await executeTokenCacheOperation(() => BcTokenCache.del(bcConfig))
  }
}
